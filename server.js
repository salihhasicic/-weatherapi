const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

loadEnv();

const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, `http://${req.headers.host}`);

    if (requestUrl.pathname === "/api/weather") {
      await handleWeather(requestUrl, req, res);
      return;
    }

    if (requestUrl.pathname === "/api/geocode") {
      await handleGeocode(requestUrl, req, res);
      return;
    }

    await serveStaticFile(requestUrl.pathname, res);
  } catch (error) {
    sendJson(res, 500, {
      error: "Unexpected server error.",
      details: error.message
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Weather platform running at http://${HOST}:${PORT}`);
});

async function handleWeather(requestUrl, req, res) {
  const apiKey = getApiKeyFromRequest(req);

  if (!apiKey) {
    sendJson(res, 400, {
      error: "Missing OpenWeather API key. Enter your own key in the app first."
    });
    return;
  }

  const lat = requestUrl.searchParams.get("lat");
  const lon = requestUrl.searchParams.get("lon");
  const units = normalizeUnits(requestUrl.searchParams.get("units"));

  if (!lat || !lon) {
    sendJson(res, 400, {
      error: "Both lat and lon query parameters are required."
    });
    return;
  }

  const upstream = new URL("https://api.openweathermap.org/data/2.5/weather");
  upstream.searchParams.set("lat", lat);
  upstream.searchParams.set("lon", lon);
  upstream.searchParams.set("appid", apiKey);
  upstream.searchParams.set("units", units);

  const { response, data } = await fetchJson(upstream);

  if (!response.ok) {
    sendJson(res, response.status, {
      error: data.message || "Unable to fetch weather data."
    });
    return;
  }

  sendJson(res, 200, data);
}

async function handleGeocode(requestUrl, req, res) {
  const apiKey = getApiKeyFromRequest(req);

  if (!apiKey) {
    sendJson(res, 400, {
      error: "Missing OpenWeather API key. Enter your own key in the app first."
    });
    return;
  }

  const query = requestUrl.searchParams.get("q");

  if (!query) {
    sendJson(res, 400, {
      error: "The q query parameter is required."
    });
    return;
  }

  const upstream = new URL("https://api.openweathermap.org/geo/1.0/direct");
  upstream.searchParams.set("q", query);
  upstream.searchParams.set("limit", "5");
  upstream.searchParams.set("appid", apiKey);

  const { response, data } = await fetchJson(upstream);

  if (!response.ok) {
    sendJson(res, response.status, {
      error: data.message || "Unable to look up that location."
    });
    return;
  }

  sendJson(res, 200, data);
}

async function serveStaticFile(requestPath, res) {
  const normalizedPath = requestPath === "/" ? "/index.html" : requestPath;
  const relativePath = normalizedPath.replace(/^\/+/, "");
  const filePath = path.resolve(PUBLIC_DIR, relativePath);

  if (filePath !== PUBLIC_DIR && !filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  try {
    const data = await fs.promises.readFile(filePath);
    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extension] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  } catch (error) {
    if (error.code === "ENOENT") {
      sendText(res, 404, "Not found");
      return;
    }

    throw error;
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, message) {
  res.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(message);
}

function normalizeUnits(units) {
  if (units === "imperial") {
    return "imperial";
  }

  return "metric";
}

function getApiKeyFromRequest(req) {
  const headerValue = req.headers["x-openweather-key"];

  if (Array.isArray(headerValue)) {
    return headerValue[0]?.trim() || "";
  }

  return typeof headerValue === "string" ? headerValue.trim() : "";
}

async function fetchJson(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12000)
  });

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

function loadEnv() {
  const envPath = path.join(__dirname, ".env");

  if (!fs.existsSync(envPath)) {
    return;
  }

  const contents = fs.readFileSync(envPath, "utf8");

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, "");

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}
