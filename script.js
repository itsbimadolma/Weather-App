const apiKey = "226bb9c2794d672c546b33046ca14d7a";

document.addEventListener("DOMContentLoaded", () => {

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                fetchWeatherByCoords(position.coords.latitude, position.coords.longitude);
            },
            () => {
                fetchWeatherData("Kathmandu");
            }
        );
    } else {
        fetchWeatherData("Kathmandu");
    }


    const cityInput = document.getElementById("cityInput");
    cityInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") getWeather();
    });

    loadRecentSearches();
});

const weatherCache = {};
const CACHE_EXPIRY = 15 * 60 * 1000; 

async function getWeather() {
    const city = document.getElementById("cityInput").value.trim();
    if (!city) {
        showAlert("Please enter a city name.");
        return;
    }
    
    showLoading(true);
    try {
        await fetchWeatherData(city);
        saveToRecent(city);
    } finally {
        showLoading(false);
    }
}

function saveToRecent(city) {
    const recent = JSON.parse(localStorage.getItem("recentCities")) || [];
    const cityLower = city.toLowerCase();
    const existingIndex = recent.findIndex(c => c.toLowerCase() === cityLower);
    
    if (existingIndex >= 0) {
        recent.splice(existingIndex, 1);
    }
    
    recent.unshift(city);
    if (recent.length > 6) recent.pop();
    localStorage.setItem("recentCities", JSON.stringify(recent));
    loadRecentSearches();
}

function loadRecentSearches() {
    const list = document.getElementById("recentList");
    list.innerHTML = "";
    const recent = JSON.parse(localStorage.getItem("recentCities")) || [];
    
    if (recent.length === 0) {
        list.innerHTML = '<li class="empty-message">No recent searches</li>';
        return;
    }
    
    recent.forEach((city) => {
        const li = document.createElement("li");
        li.innerHTML = `
            <span>${city}</span>
            <button class="remove-btn" aria-label="Remove ${city} from history">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        li.querySelector('span').addEventListener('click', () => {
            showLoading(true);
            fetchWeatherData(city).finally(() => showLoading(false));
        });
        
        li.querySelector('.remove-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            removeFromRecent(city);
        });
        
        list.appendChild(li);
    });
}

function removeFromRecent(city) {
    const recent = JSON.parse(localStorage.getItem("recentCities")) || [];
    const updated = recent.filter(c => c !== city);
    localStorage.setItem("recentCities", JSON.stringify(updated));
    loadRecentSearches();
}

async function fetchWeatherData(city) {
    const cacheKey = `city_${city.toLowerCase()}`;
    const cachedData = weatherCache[cacheKey];
    

    if (cachedData && (Date.now() - cachedData.timestamp < CACHE_EXPIRY)) {
        updateWeatherUI(cachedData.data);
        document.getElementById("cityInput").value = "";
        return;
    }
    
    try {
        const response = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`
        );
        
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error("City not found. Please check the spelling.");
            } else {
                throw new Error("Unable to fetch weather data.");
            }
        }
        
        const data = await response.json();

        weatherCache[cacheKey] = {
            data: data,
            timestamp: Date.now()
        };
        
        updateWeatherUI(data);
        document.getElementById("cityInput").value = "";
    } catch (error) {
        showAlert(error.message);
        console.error("Weather fetch error:", error);
        throw error;
    }
}

async function fetchWeatherByCoords(lat, lon) {
    const cacheKey = `coords_${lat}_${lon}`;
    const cachedData = weatherCache[cacheKey];
    
    if (cachedData && (Date.now() - cachedData.timestamp < CACHE_EXPIRY)) {
        updateWeatherUI(cachedData.data);
        return;
    }
    
    try {
        const response = await fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
        );
        
        if (!response.ok) throw new Error("Unable to fetch weather data.");
        
        const data = await response.json();
        
        weatherCache[cacheKey] = {
            data: data,
            timestamp: Date.now()
        };
        
        updateWeatherUI(data);
        saveToRecent(data.name);
    } catch (error) {
        console.error("Geolocation weather fetch error:", error);
        fetchWeatherData("Kathmandu");
    }
}

function updateWeatherUI(data) {
    document.getElementById("temperature").innerText = `${Math.round(data.main.temp)}°C`;
    document.getElementById("location").innerHTML = `
        ${data.name}${data.sys.country ? `, ${data.sys.country}` : ''}
    `;
    document.getElementById("description").innerText = 
        data.weather[0].description.charAt(0).toUpperCase() + data.weather[0].description.slice(1);
    document.getElementById("humidity").innerHTML = `
        <i class="fas fa-tint"></i> ${data.main.humidity}%
    `;
    document.getElementById("wind").innerHTML = `
        <i class="fas fa-wind"></i> ${data.wind.speed} km/h
    `;
    document.getElementById("datetime").innerHTML = `
        <i class="far fa-clock"></i> ${new Date().toLocaleString()}
    `;
    
    const feelsLike = Math.round(data.main.feels_like);
    const tempElement = document.getElementById("temperature");
    tempElement.title = `Feels like: ${feelsLike}°C`;
    
    const iconCode = data.weather[0].icon;
    const weatherIcon = document.getElementById("weatherIcon");
    weatherIcon.className = `fas ${mapIconToFontAwesome(iconCode)}`;
    
    weatherIcon.style.animation = 'pulse 0.5s ease';
    setTimeout(() => {
        weatherIcon.style.animation = '';
    }, 500);
}

function mapIconToFontAwesome(icon) {
    const code = icon.slice(0, 2);
    const isNight = icon.endsWith('n');
    
    const iconMap = {
        "01": isNight ? "fa-moon" : "fa-sun",
        "02": isNight ? "fa-cloud-moon" : "fa-cloud-sun",
        "03": "fa-cloud",
        "04": "fa-cloud",
        "09": "fa-cloud-rain",
        "10": isNight ? "fa-cloud-moon-rain" : "fa-cloud-sun-rain",
        "11": "fa-bolt",
        "13": "fa-snowflake",
        "50": "fa-smog",
    };
    
    return iconMap[code] || "fa-cloud";
}

function showLoading(isLoading) {
    const appContainer = document.querySelector('.app-container');
    if (isLoading) {
        appContainer.classList.add('loading');
    } else {
        appContainer.classList.remove('loading');
    }
}

function showAlert(message) {
    const alertBox = document.createElement('div');
    alertBox.className = 'weather-alert';
    alertBox.textContent = message;
    document.body.appendChild(alertBox);
    
    setTimeout(() => {
        alertBox.classList.add('fade-out');
        setTimeout(() => alertBox.remove(), 500);
    }, 3000);
}