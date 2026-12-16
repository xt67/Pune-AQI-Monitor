from http.server import BaseHTTPRequestHandler
import json
import time
from urllib.parse import parse_qs, urlsplit
from lib.service import PLACES, report


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        key = parse_qs(urlsplit(self.path).query).get('place', ['shivajinagar'])[0]
        if key != 'all' and key not in PLACES:
            self.reply(400, {'error': 'Unknown location'})
            return
        try:
            payload = report(key)
        except (OSError, ValueError, IndexError, TypeError, KeyError) as err:
            print('Provider unavailable:', type(err).__name__, str(err)[:120])
            self.reply(503, {'error': 'The air quality feed is unavailable. Please retry shortly.'})
            return
        ttl = min(900 if key != 'all' else 1800, max(1, payload['hour']+3600-int(time.time())))
        self.reply(200, payload, ttl)

    def reply(self, status, payload, ttl=0):
        body = json.dumps(payload, allow_nan=False, separators=(',', ':')).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'public, max-age=0, must-revalidate' if ttl else 'no-store')
        if ttl:
            self.send_header('Vercel-CDN-Cache-Control', f'public, s-maxage={ttl}')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
