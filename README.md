# Skyline Weather

A lightweight weather platform built with JavaScript and the OpenWeather API.

## What it does

- Search for a city and get live current weather
- Use your browser location for instant local weather
- Switch between Celsius and Fahrenheit
- Let every visitor use their own OpenWeather API key
- Runs as a static site on Netlify without custom backend routes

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

## Deploy on Netlify

Netlify can publish this project as a static site. The included [netlify.toml](/Users/salihhasicic/-weatherapi/netlify.toml:1) already points the publish directory to `public`.

After deploy, each visitor enters their own OpenWeather API key in the browser. The frontend then calls OpenWeather directly:

- `https://api.openweathermap.org/geo/1.0/direct`
- `https://api.openweathermap.org/data/2.5/weather`

## Local server

`server.js` is only for local static hosting with `npm start`. Netlify does not use it.
