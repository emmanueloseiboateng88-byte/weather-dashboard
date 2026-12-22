const sampleWeather = {
  current: {
    city: "Kumasi, Ghana",
    tempC: 29,
    condition: "cloudy",
    conditionText: "Partly Cloudy",
    wind: 12,
    humidity: 68
  },
  daily: [
    { date: "2026-12-20", highC: 31, lowC: 22, condition: "sunny" },
    { date: "2026-12-21", highC: 30, lowC: 21, condition: "cloudy" },
    { date: "2026-12-22", highC: 28, lowC: 21, condition: "rain" },
    { date: "2026-12-23", highC: 29, lowC: 20, condition: "cloudy" },
    { date: "2026-12-24", highC: 32, lowC: 22, condition: "sunny" },
    { date: "2026-12-25", highC: 31, lowC: 23, condition: "sunny" },
    { date: "2026-12-26", highC: 27, lowC: 21, condition: "rain" }
  ]
};

let currentUnit = "C";

const currentWeatherEl = document.getElementById("current-weather");
const forecastRowEl = document.getElementById("forecast-row");
const unitToggleBtn = document.getElementById("unit-toggle");
const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchErrorEl = document.getElementById("search-error");

function toFahrenheit(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

function formatTemp(tempC) {
  if (currentUnit === "F") {
    return `${toFahrenheit(tempC)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

function getWeatherEmoji(condition) {
  const value = condition.toLowerCase();
  if (value.includes("sun") || value.includes("clear")) return "☀️";
  if (value.includes("rain")) return "🌧️";
  if (value.includes("cloud")) return "⛅";
  if (value.includes("storm")) return "⛈️";
  return "🌤️";
}

function updateBackground(condition) {
  document.body.classList.remove("bg-sunny", "bg-cloudy", "bg-rain");
  const value = condition.toLowerCase();
  if (value.includes("sun")) {
    document.body.classList.add("bg-sunny");
  } else if (value.includes("rain")) {
    document.body.classList.add("bg-rain");
  } else {
    document.body.classList.add("bg-cloudy");
  }
}

function renderCurrent(data) {
  currentWeatherEl.innerHTML = `
    <div class="current-top">
      <div>
        <h2>${data.city}</h2>
        <p class="condition-text">${getWeatherEmoji(data.condition)} ${data.conditionText}</p>
      </div>
      <div class="temp-display">${formatTemp(data.tempC)}</div>
    </div>
    <div class="current-details">
      <p><strong>Wind:</strong> ${data.wind} km/h</p>
      <p><strong>Humidity:</strong> ${data.humidity}%</p>
    </div>
  `;
  updateBackground(data.condition);
}

function renderForecast(days) {
  forecastRowEl.innerHTML = days
    .map((day) => {
      const dayName = new Date(day.date).toLocaleDateString("en-IN", {
        weekday: "short"
      });
      return `
        <article class="forecast-card">
          <h3>${dayName}</h3>
          <p class="forecast-emoji">${getWeatherEmoji(day.condition)}</p>
          <p class="forecast-temp">${formatTemp(day.highC)} / ${formatTemp(day.lowC)}</p>
          <p class="forecast-condition">${day.condition}</p>
        </article>
      `;
    })
    .join("");
}

function renderDashboard() {
  renderCurrent(sampleWeather.current);
  renderForecast(sampleWeather.daily);
  unitToggleBtn.textContent = currentUnit === "C" ? "Switch to °F" : "Switch to °C";
}

unitToggleBtn.addEventListener("click", () => {
  currentUnit = currentUnit === "C" ? "F" : "C";
  renderDashboard();
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const typedCity = cityInput.value.trim();

  if (!typedCity) {
    searchErrorEl.textContent = "Please enter a city name before searching.";
    return;
  }

  searchErrorEl.textContent = "";
  sampleWeather.current.city = typedCity;
  renderDashboard();
  cityInput.value = "";
});

renderDashboard();