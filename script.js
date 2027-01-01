const SAVED_KEY = "weathernow_saved_cities";
const LAST_CITY_KEY = "weathernow_last_city";
const UNIT_KEY = "weathernow_unit";

let currentUnit = loadFromStorage(UNIT_KEY, "C");
let savedCities = loadFromStorage(SAVED_KEY, []);
let currentCityInfo = null; // { name, lat, lon }
let weatherData = null;

const currentWeatherEl = document.getElementById("current-weather");
const forecastRowEl = document.getElementById("forecast-row");
const savedCitiesEl = document.getElementById("saved-cities");
const unitToggleBtn = document.getElementById("unit-toggle");
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchErrorEl = document.getElementById("search-error");
const searchBtn = searchForm.querySelector('button[type="submit"]');

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.warn(`Could not read ${key} from localStorage`, err);
    return fallback;
  }
}

function saveToStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Could not save ${key} to localStorage`, err);
  }
}

function toFahrenheit(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

function formatTemp(tempC) {
  if (currentUnit === "F") {
    return `${toFahrenheit(tempC)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

function getWeatherEmoji(code) {
  if (code === 0) return "☀️";
  if (code >= 1 && code <= 3) return "⛅";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 51 && code <= 57) return "🌦️";
  if (code >= 61 && code <= 67) return "🌧️";
  if (code >= 71 && code <= 77) return "❄️";
  if (code >= 80 && code <= 82) return "🌧️";
  if (code >= 95 && code <= 99) return "⛈️";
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
  document.body.classList.add(`bg-${getConditionCategory(code)}`);
}

function isCitySaved(cityObj) {
  if (!cityObj) return false;
  return savedCities.some(
    (item) => item.name.toLowerCase() === cityObj.name.toLowerCase()
  );
}

function renderSavedCities() {
  if (!savedCities.length) {
    savedCitiesEl.innerHTML = "";
    return;
  }

  savedCitiesEl.innerHTML = savedCities
    .map(
      (city, index) => `
      <div class="city-chip">
        <button
          type="button"
          class="chip-load-btn"
          data-index="${index}"
          aria-label="Load weather for ${city.name}"
        >
          ${city.name}
        </button>
        <button
          type="button"
          class="chip-remove-btn"
          data-remove="${index}"
          aria-label="Remove ${city.name} from saved cities"
        >
          ×
        </button>
      </div>
    `
    )
    .join("");
}

async function getCoordinates(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not reach the location service.");

  const data = await response.json();
  if (!data.results || data.results.length === 0) return null;

  const place = data.results[0];
  return {
    name: place.country ? `${place.name}, ${place.country}` : place.name,
    lat: place.latitude,
    lon: place.longitude
  };
}

async function getWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not fetch weather forecast.");
  return await response.json();
}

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
  const alreadySaved = isCitySaved(currentCityInfo);
  currentWeatherEl.innerHTML = `
    <div class="current-top">
      <div>
        <div class="city-heading-row">
          <h2>${data.city}</h2>
          <button
            id="save-city-btn"
            type="button"
            class="save-city-btn"
            ${alreadySaved ? "disabled" : ""}
          >
            ${alreadySaved ? "Saved ✓" : "+ Save city"}
          </button>
        </div>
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

  const saveBtn = document.getElementById("save-city-btn");
  if (saveBtn) {
    saveBtn.addEventListener("click", () => {
      if (!currentCityInfo || isCitySaved(currentCityInfo)) return;
      savedCities.push(currentCityInfo);
      saveToStorage(SAVED_KEY, savedCities);
      renderSavedCities();
      renderCurrent(data);
    });
  }
}

function renderForecast(days) {
  forecastRowEl.innerHTML = days
    .map((day) => {
      const dayName = new Date(day.date + "T00:00:00").toLocaleDateString("en-GB", {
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
  unitToggleBtn.textContent = currentUnit === "C" ? "Switch to °F" : "Switch to °C";
  if (!weatherData) return;
  renderCurrent(weatherData.current);
  renderForecast(weatherData.daily);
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

async function loadWeatherByCoords(cityObj) {
  setLoading(true);
  try {
    const apiJson = await getWeather(cityObj.lat, cityObj.lon);
    currentCityInfo = cityObj;
    saveToStorage(LAST_CITY_KEY, cityObj);
    weatherData = mapApiToWeatherData(cityObj.name, apiJson);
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
    await loadWeatherByCoords(coords);
  } catch (error) {
    console.error(error);
    searchErrorEl.textContent = "Network error: unable to load weather. Check your connection and try again.";
    currentWeatherEl.innerHTML = "";
    forecastRowEl.innerHTML = "";
    weatherData = null;
    setLoading(false);
  }
}

unitToggleBtn.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  saveToStorage(UNIT_KEY, currentUnit);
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

savedCitiesEl.addEventListener("click", (event) => {
  const loadBtn = event.target.closest("[data-index]");
  const removeBtn = event.target.closest("[data-remove]");

  if (loadBtn) {
    const cityObj = savedCities[Number(loadBtn.dataset.index)];
    if (cityObj) loadWeatherByCoords(cityObj);
  } else if (removeBtn) {
    const idx = Number(removeBtn.dataset.remove);
    savedCities.splice(idx, 1);
    saveToStorage(SAVED_KEY, savedCities);
    renderSavedCities();
    if (weatherData) renderCurrent(weatherData.current);
  }
});

// Initial load: render saved chips and open last searched city (or Kumasi)
renderSavedCities();
const lastCity = loadFromStorage(LAST_CITY_KEY, null);
if (lastCity && lastCity.lat && lastCity.lon) {
  loadWeatherByCoords(lastCity);
} else {
  loadWeatherForCity("Kumasi");
}