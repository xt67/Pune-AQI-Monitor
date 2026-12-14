<h1 align="center">Pune Air Quality Sentinel</h1>
<p align="center"><strong>Open-Meteo · Streamlit · FastAPI · Python 3.11</strong></p>
<p align="center"><a href="https://xt67-pune-air-watch.streamlit.app/"><b>Check Pune’s outlook ↗</b></a></p>

![Pune hourly outlook for Shivajinagar](https://github.com/user-attachments/assets/b3ec0d6b-3803-4451-9cbb-fc25c5c742e8)

Choose a Pune location to compare hourly air quality, fine particles and weather over the next 12–72 hours. The dashboard checks for updates every 15 minutes while open.

**How to read the numbers** · [Open-Meteo](https://open-meteo.com/) provides regional estimates on the US AQI scale. Nearby locations may share a grid cell. For local station readings, consult CPCB.

## A quick tour of the forecast

Start with **Shivajinagar** and a 24-hour window. Find the hour with the highest estimated AQI, then check what happens to fine particles and wind around that time. Switch locations while keeping the same time window for a fair comparison.

| Dashboard field | What it means |
| --- | --- |
| US AQI | A dimensionless air quality index using the US scale. |
| PM₂.₅ and PM₁₀ | Estimated particle concentrations in micrograms per cubic metre. |
| Hourly outlook | A forecast that includes the current hour. |
| Retrieval time | When the dashboard last received a response from the provider. |

**Data gaps** · Missing provider values stay unavailable. Check the retrieval time and network connection if figures look stale.

## Run locally

```sh
python -m pip install -r requirements.txt
python -m streamlit run app/streamlit_app.py
```

Use **Python 3.11** and an internet connection for forecast data.

[Detailed setup and technical notes](https://github.com/xt67/Pune-AQI-Monitor/blob/3ab0a05da47badfb367c237551d1563bcadae3c3/README.md)

