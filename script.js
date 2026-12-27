let currentUnit = "C";
let weatherData = null;

const currentWeatherEl = document.getElementById("current-weather");
const forecastRowEl = document.getElementById("forecast-row");
const unitToggleBtn = document.getElementById("unit-toggle");
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchErrorEl = document.getElementById("search-error");
const searchBtn = searchForm.querySelector('button[type="submit"]');

function toFahrenheit(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

function formatTemp(tempC) {
  if (currentUnit === "F") {
    return `${toFahrenheit(tempC)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

// Updated for Open-Meteo WMO weather_code numbers
function getWeatherEmoji(code) {
  if (code === 0) return "☀️"; // Clear sky
  if (code >= 1 && code <= 3) return "⛅"; // Mainly clear / partly cloudy / overcast
  if (code === 45 || code === 48) return "🌫️"; // Fog
  if (code >= 51 && code <= 57) return "🌦️"; // Drizzle
  if (code >= 61 && code <= 67) return "🌧️"; // Rain
  if (code >= 71 && code <= 77) return "❄️"; // Snow
  if (code >= 80 && code <= 82) return "🌧️"; // Rain showers
  if (code >= 95 && code <= 99) return "⛈️"; // Thunderstorm
  return "🌤️";
}

function getConditionText(code) {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 65) return "Rain";
  if (code >= 66 && code <= 67) return "Freezing rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 95 && code <= 99) return "Thunderstorm";
  return "Cloudy";
}

function getConditionCategory(code) {
  if (code === 0 || code === 1) return "sunny";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return "rain";
  }
  return "cloudy";
}

function updateBackground(code) {
  document.body.classList.remove("bg-sunny", "bg-cloudy", "bg-rain");
  const category = getConditionCategory(code);
  document.body.classList.add(`bg-${category}`);
}

// 1. Geocoding API: City name -> latitude & longitude
async function getCoordinates(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Could not reach the location service.");
  }

  const data = await response.json();

  if (!data.results || data.results.length === 0) {
    return null;
  }

  const place = data.results[0];
  return {
    name: place.country ? `${place.name}, ${place.country}` : place.name,
    lat: place.latitude,
    lon: place.longitude
  };
}

// 2. Forecast API: latitude & longitude -> current + 7-day weather
async function getWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Could not fetch weather forecast.");
  }

  return await response.json();
}

// Convert Open-Meteo JSON into the same shape as Week 2's sampleWeather
function mapApiToWeatherData(cityLabel, apiJson) {
  return {
    current: {
      city: cityLabel,
      tempC: apiJson.current.temperature_2m,
      weatherCode: apiJson.current.weather_code,
      conditionText: getConditionText(apiJson.current.weather_code),
      wind: Math.round(apiJson.current.wind_speed_10m),
      humidity: Math.round(apiJson.current.relative_humidity_2m)
    },
    daily: apiJson.daily.time.map((dateStr, i) => ({
      date: dateStr,
      highC: apiJson.daily.temperature_2m_max[i],
      lowC: apiJson.daily.temperature_2m_min[i],
      weatherCode: apiJson.daily.weather_code[i],
      conditionText: getConditionText(apiJson.daily.weather_code[i])
    }))
  };
}

function renderCurrent(data) {
  currentWeatherEl.innerHTML = `
    <div class="current-top">
      <div>
        <h2>${data.city}</h2>
        <p class="condition-text">${getWeatherEmoji(data.weatherCode)} ${data.conditionText}</p>
      </div>
      <div class="temp-display">${formatTemp(data.tempC)}</div>
    </div>
    <div class="current-details">
      <p><strong>Wind:</strong> ${data.wind} km/h</p>
      <p><strong>Humidity:</strong> ${data.humidity}%</p>
    </div>
  `;
  updateBackground(data.weatherCode);
}

function renderForecast(days) {
  forecastRowEl.innerHTML = days
    .map((day) => {
      const dayName = new Date(day.date + "T00:00:00").toLocaleDateString("en-IN", {
        weekday: "short"
      });
      return `
        <article class="forecast-card">
          <h3>${dayName}</h3>
          <p class="forecast-emoji">${getWeatherEmoji(day.weatherCode)}</p>
          <p class="forecast-temp">${formatTemp(day.highC)} / ${formatTemp(day.lowC)}</p>
          <p class="forecast-condition">${day.conditionText}</p>
        </article>
      `;
    })
    .join("");
}

function renderDashboard() {
  if (!weatherData) return;
  renderCurrent(weatherData.current);
  renderForecast(weatherData.daily);
  unitToggleBtn.textContent = currentUnit === "C" ? "Switch to °F" : "Switch to °C";
}

function setLoading(isLoading) {
  searchBtn.disabled = isLoading;
  searchBtn.textContent = isLoading ? "Loading..." : "Search";
  if (isLoading) {
    searchErrorEl.textContent = "";
    currentWeatherEl.innerHTML = `<p>Loading weather data...</p>`;
    forecastRowEl.innerHTML = "";
  }
}

async function loadWeatherForCity(city) {
  setLoading(true);
  try {
    const coords = await getCoordinates(city);

    if (!coords) {
      searchErrorEl.textContent = "City not found. Please check the spelling and try again.";
      currentWeatherEl.innerHTML = "";
      forecastRowEl.innerHTML = "";
      weatherData = null;
      return;
    }

    const apiJson = await getWeather(coords.lat, coords.lon);
    console.log("Open-Meteo response:", apiJson);

    weatherData = mapApiToWeatherData(coords.name, apiJson);
    renderDashboard();
  } catch (error) {
    console.error(error);
    searchErrorEl.textContent = "Network error: unable to load weather. Check your connection and try again.";
    currentWeatherEl.innerHTML = "";
    forecastRowEl.innerHTML = "";
    weatherData = null;
  } finally {
    setLoading(false);
  }
}

unitToggleBtn.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  renderDashboard();
});

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const typedCity = cityInput.value.trim();

  if (!typedCity) {
    searchErrorEl.textContent = "Please enter a city name before searching.";
    return;
  }

  await loadWeatherForCity(typedCity);
  cityInput.value = "";
});

// Load a default live city when the page opens
loadWeatherForCity("Kumasi");
