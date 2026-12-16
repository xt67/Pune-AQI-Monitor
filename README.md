# Pune Air

**[Open Pune Air on Vercel ↗](https://pune-aqi-monitor.vercel.app)** · [District map](https://pune-aqi-monitor.vercel.app/#locations) · [Production source](web/) · [Forecast model](web/lib/model.py)

Compare regional air quality and weather across **18 locations in Pune district**. The production dashboard runs on Vercel with a Python API and a responsive browser interface. It uses the free, keyless Open-Meteo endpoints for non-commercial use.

[![Pune Air dashboard with the Shivajinagar AQI trend, weather and pollutant estimates](docs/screenshots/pune-air.png)](https://pune-aqi-monitor.vercel.app)

- **Overview** shows Indian or US AQI, six pollutant trends and the current weather. Open the chart title to switch to particles, temperature, humidity, rain chance or wind. Select a 12–72 hour outlook and use the arrow keys or touch the chart for hourly values.
- **Locations** compares Pune, Pimpri-Chinchwad, Chikhali, Chakan, Lonavala, Baramati and other areas. Select a marker or list entry to open its forecast.
- **Hourly data** exports up to 97 timestamps to CSV, covering the previous 24 hours, the current hour and up to 72 future hours. Times are IST.

## What the numbers mean

[Open-Meteo air quality](https://open-meteo.com/en/docs/air-quality-api) draws on the [Copernicus Atmosphere Monitoring Service](https://atmosphere.copernicus.eu/) global model. The grid is roughly 45 km wide. Neighbouring locations may share values. Use [CPCB](https://airquality.cpcb.gov.in/AQI_India/) for official station readings. Weather comes from [Open-Meteo](https://open-meteo.com/en/docs). The map uses Leaflet and © OpenStreetMap contributors.

The India estimate interpolates [CPCB breakpoints](https://airquality.cpcb.gov.in/ccr_docs/About_AQI.pdf) for PM₂.₅, PM₁₀, NO₂ and SO₂ over 24 hours, plus O₃ and CO over eight hours. It requires complete averaging windows, at least three pollutants and a particle species. It uses the highest sub-index. CO is converted to mg/m³. Lead and ammonia are excluded. The open-ended severe category is encoded as 401 and labelled 401+. US AQI comes from Open-Meteo. The displayed pollutant concentrations use the same averaging windows on both views.

## Forecast and evaluation

The Python function trains 24 direct ridge regressions per scale on up to 28 days of archived estimates, predicting the change one to 24 hours ahead. Features include current AQI, recent changes, deviation from the daily mean and cyclic local time. The purple line shows ML predictions. The dashed green line shows the provider forecast. Only the provider extends beyond 24 hours.

The six-hour backtest freezes weights before the holdout and compares up to 72 hourly predictions with a persistence baseline. Both scores are mean absolute error in AQI points. Labels are archived CAMS estimates. The test measures agreement with that series and cannot establish street-level accuracy. A missing hourly input can suppress ML output. The earlier ARIMA, LSTM and ST-GNN experiments remain in the repository for research.

## Run and test

Use Python 3.11 or later. The Vercel app needs only the standard library.

```sh
cd web
python -m unittest -v
python dev.py
```

Open http://localhost:8080. The offline tests cover breakpoints, missing data, units, time alignment and forecast leakage. Live operation requires internet access.

For Vercel, import this repository with **web** as the root directory, framework **Other** and production branch **master**. The public folder contains the UI and the Python function serves `/api/air?place=shivajinagar` or `/api/air?place=all`. No secrets are required. Requests are restricted to known locations. Responses are cached at the edge for up to 15 minutes, or 30 minutes for district comparisons, ending at the hour. Open tabs check every 15 minutes. The provider's global model generally updates twice daily. [Open-Meteo terms and limits](https://open-meteo.com/en/pricing) apply.

## Repository layout

Vercel deploys only [web/](web/) from `master`. The [browser dashboard](web/public/), [Python endpoint](web/api/air.py) and [forecast code](web/lib/) are all in this directory. The root `requirements.txt`, `app/api/`, `src/` and `tests/` support separate local research and FastAPI experiments.
