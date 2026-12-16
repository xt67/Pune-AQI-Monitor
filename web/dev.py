"""Run from web/ with python dev.py, then open http://localhost:8080."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from api.air import handler


class Local(SimpleHTTPRequestHandler):
    reply = handler.reply

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory='public', **kwargs)

    def do_GET(self):
        if urlsplit(self.path).path == '/api/air':
            handler.do_GET(self)
        else:
            super().do_GET()


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 8080), Local).serve_forever()
