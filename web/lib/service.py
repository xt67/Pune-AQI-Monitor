from concurrent.futures import ThreadPoolExecutor
import json
from math import isfinite
import time
from urllib.parse import urlencode
from urllib.request import urlopen

from lib.air import BREAKS, rows
from lib.model import forecast

PLACES = {
    'shivajinagar': ('Shivajinagar', 18.5308, 73.8475),
    'karve-road': ('Karve Road', 18.5018, 73.8167),
    'hadapsar': ('Hadapsar', 18.5089, 73.9260),
    'kothrud': ('Kothrud', 18.5074, 73.8077),
    'hinjewadi': ('Hinjewadi', 18.5912, 73.7390),
    'pimpri': ('Pimpri-Chinchwad', 18.6298, 73.7997),
    'katraj': ('Katraj', 18.4575, 73.8678),
    'viman-nagar': ('Viman Nagar', 18.5679, 73.9143),
    'aundh': ('Aundh', 18.5590, 73.8076),
    'mundhwa': ('Mundhwa', 18.5330, 73.9320),
    'chikhali': ('Chikhali', 18.6714, 73.8152),
    'wagholi': ('Wagholi', 18.5805, 73.9787),
    'chakan': ('Chakan', 18.7605, 73.8635),
    'talegaon': ('Talegaon Dabhade', 18.735, 73.675),
    'lonavala': ('Lonavala', 18.7546, 73.4062),
    'saswad': ('Saswad', 18.343, 74.031),
    'baramati': ('Baramati', 18.1517, 74.5777),
    'daund': ('Daund', 18.463, 74.583)
}
AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality'
WEATHER = 'https://api.open-meteo.com/v1/forecast'
WX = ('temperature_2m', 'relative_humidity_2m', 'wind_speed_10m',
      'precipitation_probability', 'weather_code', 'is_day')


def get_json(url, params):
    with urlopen(url+'?'+urlencode(params, safe=','), timeout=10) as r:
        return json.load(r)


def air_data(keys, bulk=False):
    return get_json(AIR, {
        'latitude': ','.join(str(PLACES[k][1]) for k in keys),
        'longitude': ','.join(str(PLACES[k][2]) for k in keys),
        'hourly': ','.join(('us_aqi', *BREAKS)), 'domains': 'cams_global',
        'timeformat': 'unixtime', 'past_days': 2 if bulk else 28,
        'forecast_days': 1 if bulk else 5
    })


def weather(key):
    _, lat, lon = PLACES[key]
    try:
        data = get_json(WEATHER, dict(latitude=lat, longitude=lon, hourly=','.join(WX),
                                      timeformat='unixtime', past_days=2, forecast_days=5))
        h = data['hourly']
        return {stamp: {name: h[name][i] for name in WX if h[name][i] is not None
                        and isfinite(h[name][i])} for i, stamp in enumerate(h['time'])}
    except (OSError, TypeError, ValueError, KeyError, IndexError):
        return {}


def report(key, now=None):
    now = int(time.time()) if now is None else now
    hour = now//3600*3600
    response = dict(retrieved=now, hour=hour, places=PLACES)
    if key == 'all':
        batch = air_data(PLACES, True)
        if len(batch) != len(PLACES):
            raise ValueError('Incomplete location batch')
        response['regions'] = {
            k: next((r for r in rows(d['hourly']) if r['time'] == hour), None)
            for k, d in zip(PLACES, batch)}
        return response
    with ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(weather, key)
        data = rows(air_data([key])['hourly'])
        wx = future.result()
    i = next((i for i, r in enumerate(data) if r['time'] == hour), None)
    if i is None or all(data[i][k] is None for k in ('us', 'india')):
        raise ValueError('Current hour unavailable')
    response['location'] = key
    response['models'] = {k: forecast(data[:i+1], k) for k in ('india', 'us')}
    response['series'] = [r | wx.get(r['time'], {}) for r in data[max(i-24, 0):i+73]]
    return response
