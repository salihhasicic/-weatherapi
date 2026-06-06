# Skyline Weather

A lightweight weather platform built with JavaScript and the OpenWeather API.

## What it does

- Search for a city and get live current weather
- Use your browser location for instant local weather
- Switch between Celsius and Fahrenheit
- Let every visitor use their own OpenWeather API key

## Run it locally

1. Create a `.env` file if you want to override the default host or port:

```env
PORT=3000
HOST=127.0.0.1
```

2. Start the app:

```bash
npm start
```

3. Open `http://127.0.0.1:3000`
4. Paste your own OpenWeather API key into the form in the browser and save it

## API endpoints in this project

- `GET /api/geocode?q=city`
- `GET /api/weather?lat=47.3769&lon=8.5417&units=metric`

Both endpoints expect the browser to send the visitor's key in the `x-openweather-key` header.

The weather endpoint forwards the request to the OpenWeather route you shared:

`https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={API key}`
