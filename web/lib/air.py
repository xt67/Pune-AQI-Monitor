"""Indian AQI approximation using six CAMS species. See CPCB About_AQI.pdf."""
from math import isfinite
from statistics import fmean

# Highest concentration in each closed category. CO is in mg/m³.
BREAKS = {
    'pm2_5': (30, 60, 90, 120, 250),
    'pm10': (50, 100, 250, 350, 430),
    'nitrogen_dioxide': (40, 80, 180, 280, 400),
    'ozone': (50, 100, 168, 208, 748),
    'sulphur_dioxide': (40, 80, 380, 800, 1600),
    'carbon_monoxide': (1, 2, 10, 17, 34)
}
LIMITS = (50, 100, 200, 300, 400)


def subindex(key, value):
    step = .1 if key == 'carbon_monoxide' else 1
    value = int(value / step + .50000001) * step
    lo = start = 0
    for hi, stop in zip(BREAKS[key], LIMITS):
        if value <= hi:
            return int(start + (value-lo) * (stop-start)/(hi-lo) + .5)
        lo, start = hi + step, stop + 1
    # No universal upper concentration endpoint in the published table.
    # Use the lower bound of the open-ended category, displayed as 401+.
    return 401


def clean(v):
    return v if type(v) in (int, float) and isfinite(v) and v >= 0 else None


def rows(hourly):
    times = hourly['time']
    if not times or any(b-a != 3600 for a, b in zip(times, times[1:])):
        raise ValueError('Non-hourly provider series')
    series = {}
    for key in (*BREAKS, 'us_aqi'):
        values = hourly.get(key, [None]*len(times))
        if len(values) != len(times):
            raise ValueError('Truncated data')
        series[key] = [clean(v) for v in values]
    result = []
    for i, stamp in enumerate(times):
        row = {'time': stamp, 'us': series['us_aqi'][i]}
        indices = {}
        for key in BREAKS:
            span = 8 if key in ('ozone', 'carbon_monoxide') else 24
            window = series[key][max(0, i+1-span):i+1]
            values = [v for v in window if v is not None]
            row[key] = None
            if len(values) == span:
                avg = fmean(values) / (1000 if key == 'carbon_monoxide' else 1)
                row[key] = round(avg, 3 if key == 'carbon_monoxide' else 1)
                indices[key] = subindex(key, avg)
        valid = len(indices) >= 3 and ('pm2_5' in indices or 'pm10' in indices)
        row['india'] = max(indices.values()) if valid else None
        row['driver'] = max(indices, key=indices.get) if valid else None
        result.append(row)
    return result
