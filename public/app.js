const API_KEY_STORAGE_KEY = "openweather-api-key";

const state = {
  apiKey: loadStoredApiKey(),
  units: "metric"
};

const apiKeyForm = document.getElementById("api-key-form");
const apiKeyInput = document.getElementById("api-key-input");
const apiKeyStatusEl = document.getElementById("api-key-status");
const clearKeyButton = document.getElementById("clear-key-button");
const form = document.getElementById("search-form");
const input = document.getElementById("location-input");
const geoButton = document.getElementById("geo-button");
const statusEl = document.getElementById("status");
const suggestionsEl = document.getElementById("suggestions");
const dashboardEl = document.getElementById("weather-dashboard");
const unitsSelect = document.getElementById("units-select");
const weatherControls = [input, form.querySelector('button[type="submit"]'), geoButton, unitsSelect];

apiKeyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const nextKey = apiKeyInput.value.trim();

  if (!nextKey) {
    setStatus("Enter your OpenWeather API key first.");
    return;
  }

  state.apiKey = nextKey;
  persistApiKey(nextKey);
  syncApiKeyUi();
  setStatus("API key saved. You can search for a city now.");
});

clearKeyButton.addEventListener("click", () => {
  state.apiKey = "";
  clearStoredApiKey();
  apiKeyInput.value = "";
  hideSuggestions();
  dashboardEl.hidden = true;
  syncApiKeyUi();
  setStatus("API key removed. Add a new key to continue.");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!ensureApiKey()) {
    return;
  }

  const query = input.value.trim();

  if (!query) {
    setStatus("Enter a city name first.");
    return;
  }

  await searchByCity(query);
});

geoButton.addEventListener("click", async () => {
  if (!ensureApiKey()) {
    return;
  }

  if (!navigator.geolocation) {
    setStatus("Geolocation is not supported in this browser.");
    return;
  }

  setStatus("Getting your location...");
  hideSuggestions();

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      await fetchWeather(latitude, longitude, "Your current location");
    },
    (error) => {
      setStatus(mapGeolocationError(error));
    },
    {
      enableHighAccuracy: true,
      timeout: 10000
    }
  );
});

unitsSelect.addEventListener("change", async (event) => {
  state.units = event.target.value;

  if (!ensureApiKey()) {
    return;
  }

  const activeLocation = dashboardEl.dataset.locationLabel;
  const activeLat = dashboardEl.dataset.lat;
  const activeLon = dashboardEl.dataset.lon;

  if (activeLat && activeLon) {
    await fetchWeather(activeLat, activeLon, activeLocation);
  }
});

syncApiKeyUi();

async function searchByCity(query) {
  setStatus(`Searching for "${query}"...`);
  hideSuggestions();

  try {
    const requestUrl = new URL("https://api.openweathermap.org/geo/1.0/direct");
    requestUrl.searchParams.set("q", query);
    requestUrl.searchParams.set("limit", "5");
    requestUrl.searchParams.set("appid", state.apiKey);

    const { response, data } = await fetchJson(requestUrl);
    const results = Array.isArray(data) ? data : [];

    if (!response.ok) {
      throw new Error(data.message || "Location lookup failed.");
    }

    if (!results.length) {
      setStatus("No matching cities found. Try a broader search.");
      return;
    }

    if (results.length === 1) {
      const match = results[0];
      await fetchWeather(match.lat, match.lon, formatLocation(match));
      return;
    }

    renderSuggestions(results);
    setStatus("Choose the right match from the list below.");
  } catch (error) {
    setStatus(error.message);
  }
}

async function fetchWeather(lat, lon, locationLabel) {
  setStatus(`Loading weather for ${locationLabel}...`);

  try {
    const requestUrl = new URL("https://api.openweathermap.org/data/2.5/weather");
    requestUrl.searchParams.set("lat", String(lat));
    requestUrl.searchParams.set("lon", String(lon));
    requestUrl.searchParams.set("units", state.units);
    requestUrl.searchParams.set("appid", state.apiKey);

    const { response, data: weather } = await fetchJson(requestUrl);

    if (!response.ok) {
      throw new Error(weather.message || "Weather request failed.");
    }

    renderWeather(weather, locationLabel);
    hideSuggestions();
    setStatus(`Showing live weather for ${locationLabel}.`);
  } catch (error) {
    setStatus(error.message);
  }
}

function renderSuggestions(results) {
  suggestionsEl.hidden = false;
  suggestionsEl.replaceChildren(
    ...results.map((location) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "suggestion-button";
      button.textContent = formatLocation(location);
      button.addEventListener("click", async () => {
        await fetchWeather(location.lat, location.lon, formatLocation(location));
      });
      return button;
    })
  );
}

function renderWeather(data, locationLabel) {
  const weather = data.weather[0];
  const unitSymbol = state.units === "metric" ? "°C" : "°F";
  const windUnit = state.units === "metric" ? "m/s" : "mph";
  const visibilityValue =
    state.units === "metric"
      ? `${(data.visibility / 1000).toFixed(1)} km`
      : `${(data.visibility / 1609.34).toFixed(1)} mi`;

  dashboardEl.hidden = false;
  dashboardEl.dataset.lat = String(data.coord.lat);
  dashboardEl.dataset.lon = String(data.coord.lon);
  dashboardEl.dataset.locationLabel = locationLabel;

  setText("location-name", locationLabel);
  setText("weather-summary", capitalize(weather.description));
  setText("temperature-value", Math.round(data.main.temp));
  setText("temperature-unit", unitSymbol);
  setText("feels-like", `${Math.round(data.main.feels_like)}${unitSymbol}`);
  setText("updated-at", formatClock(data.dt, data.timezone));
  setText("humidity-value", `${data.main.humidity}%`);
  setText("wind-value", `${roundToSingleDecimal(data.wind.speed)} ${windUnit}`);
  setText("pressure-value", `${data.main.pressure} hPa`);
  setText("visibility-value", visibilityValue);
  setText("sunrise-value", formatClock(data.sys.sunrise, data.timezone));
  setText("sunset-value", formatClock(data.sys.sunset, data.timezone));
  setText("weather-icon", iconForCondition(weather.main));
}

function syncApiKeyUi() {
  const keySaved = Boolean(state.apiKey);

  setWeatherControlsDisabled(!keySaved);
  clearKeyButton.disabled = !keySaved;
  apiKeyStatusEl.textContent = keySaved
    ? "API key saved in this browser."
    : "No API key saved yet.";

  if (!apiKeyInput.value && keySaved) {
    apiKeyInput.value = state.apiKey;
  }

  if (!keySaved) {
    statusEl.textContent = "Enter your OpenWeather API key to get started.";
  } else if (!dashboardEl.dataset.lat) {
    statusEl.textContent = "API key saved. Enter a city to get started.";
  }
}

function setWeatherControlsDisabled(disabled) {
  for (const control of weatherControls) {
    control.disabled = disabled;
  }
}

function ensureApiKey() {
  if (state.apiKey) {
    return true;
  }

  setStatus("Enter and save your OpenWeather API key first.");
  apiKeyInput.focus();
  return false;
}

async function fetchJson(url) {
  const response = await fetch(url);

  let data;

  try {
    data = await response.json();
  } catch (error) {
    data = {
      message: "OpenWeather returned an unexpected response."
    };
  }

  return { response, data };
}

function persistApiKey(value) {
  try {
    window.localStorage.setItem(API_KEY_STORAGE_KEY, value);
  } catch (error) {
    setStatus("The API key could not be stored in this browser, but it will work for now.");
  }
}

function clearStoredApiKey() {
  try {
    window.localStorage.removeItem(API_KEY_STORAGE_KEY);
  } catch (error) {
    // Ignore storage cleanup failures and continue with the in-memory reset.
  }
}

function loadStoredApiKey() {
  try {
    return window.localStorage.getItem(API_KEY_STORAGE_KEY)?.trim() || "";
  } catch (error) {
    return "";
  }
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function setStatus(message) {
  statusEl.textContent = message;
}

function hideSuggestions() {
  suggestionsEl.hidden = true;
  suggestionsEl.replaceChildren();
}

function formatLocation(location) {
  return [location.name, location.state, location.country].filter(Boolean).join(", ");
}

function formatClock(unixSeconds, timezoneOffsetSeconds) {
  const localDate = new Date((unixSeconds + timezoneOffsetSeconds) * 1000);

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC"
  }).format(localDate);
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function roundToSingleDecimal(value) {
  return Math.round(value * 10) / 10;
}

function mapGeolocationError(error) {
  if (error.code === error.PERMISSION_DENIED) {
    return "Location access was blocked. Please allow it or search by city.";
  }

  if (error.code === error.POSITION_UNAVAILABLE) {
    return "Your location could not be determined right now.";
  }

  if (error.code === error.TIMEOUT) {
    return "Location request timed out. Please try again.";
  }

  return "Unable to get your location.";
}

function iconForCondition(condition) {
  const icons = {
    Clear: "SUN",
    Clouds: "CLOUD",
    Rain: "RAIN",
    Drizzle: "DRIZZLE",
    Thunderstorm: "STORM",
    Snow: "SNOW",
    Mist: "FOG",
    Smoke: "FOG",
    Haze: "HAZE",
    Dust: "DUST",
    Fog: "FOG",
    Sand: "SAND",
    Ash: "ASH",
    Squall: "WIND",
    Tornado: "TORNADO"
  };

  return icons[condition] || "SKY";
}
