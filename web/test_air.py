"""Offline regression tests for the Vercel function and time series."""
import math
import unittest
from unittest.mock import patch

from lib.air import BREAKS, rows, subindex
from lib.model import forecast
from lib.service import report


def fixture(length=720):
    data = {k: [15.0]*length for k in BREAKS}
    data.update(time=[3600*i for i in range(length)], us_aqi=[44]*length,
                pm2_5=[45]*length, carbon_monoxide=[500]*length)
    return data


class IndexTests(unittest.TestCase):
    def test_published_breakpoints(self):
        for amount, expected in [(0,0), (30,50), (31,51), (45,75), (60,100),
                                 (61,101), (90,200), (120,300), (250,400), (270,401)]:
            self.assertEqual(subindex('pm2_5', amount), expected)
        self.assertEqual(subindex('carbon_monoxide', 1.1), 51)

    def test_rolling_and_units(self):
        data = fixture(25)
        data['ozone'][:17] = [100]*17
        result = rows(data)
        self.assertIsNone(result[22]['india'])
        self.assertEqual(result[-1]['india'], 75)
        self.assertEqual(result[-1]['driver'], 'pm2_5')
        self.assertEqual(result[-1]['carbon_monoxide'], .5)
        self.assertEqual(result[-1]['ozone'], 15)

    def test_missing_data(self):
        data = fixture(24)
        data['pm2_5'][0] = None
        data['pm10'][12] = math.nan
        self.assertIsNone(rows(data)[-1]['india'])
        data['time'][20] += 60
        with self.assertRaises(ValueError):
            rows(data)

    def test_minimum_coverage(self):
        data = fixture(24)
        for key in ('ozone', 'nitrogen_dioxide', 'sulphur_dioxide', 'carbon_monoxide'):
            data.pop(key)
        self.assertIsNone(rows(data)[-1]['india'])


class ModelTests(unittest.TestCase):
    def test_history_and_accuracy(self):
        data = rows(fixture())
        self.assertIsNone(forecast(data[:25], 'us'))
        for i, row in enumerate(data):
            row['us'] = 100+15*math.sin(math.tau*i/24)
        result = forecast(data, 'us')
        self.assertEqual(len(result['values']), 24)
        score = result['evaluation']
        self.assertEqual(score['count'], 72)
        self.assertLess(score['mae'], score['baseline'])
        data[-1]['us'] = None
        self.assertIsNone(forecast(data, 'us'))

    @patch('lib.service.weather', return_value={})
    @patch('lib.service.air_data')
    def test_future_inputs_ignored(self, air, wx):
        data = fixture()
        air.return_value = {'hourly':data}
        first = report('pimpri', 640*3600+300)
        data['us_aqi'][641:] = [250]*79
        data['pm2_5'][641:] = [135]*79
        second = report('pimpri', 640*3600+300)
        self.assertEqual(first['models'], second['models'])
        self.assertNotEqual(first['series'], second['series'])
        self.assertEqual(len(first['series']), 97)
        self.assertNotIn('temperature_2m', first['series'][24])


if __name__ == '__main__':
    unittest.main()
