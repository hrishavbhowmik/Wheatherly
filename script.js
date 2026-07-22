/* ==========================================================================
   WEATHERLY — PLAYFUL MODERN WEATHER DASHBOARD ENGINE
   ========================================================================== */

const API_KEY = 'dda82a2e899e4657b4b160610250311'; 
const BASE_URL = 'https://api.weatherapi.com/v1';

// Global State
let currentUnits = 'metric'; // 'metric' (°C) or 'imperial' (°F)
let currentWeatherData = null;
let currentGraphMetric = 'temp';
let currentMapLayer = 'radar';
let currentActiveTab = 'home';
let particleAnimationId = null;
let mapAnimationId = null;
let particles = [];
let debounceTimer = null;

// DOM Elements
const cityInput = document.getElementById('city-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const suggestionsDropdown = document.getElementById('search-suggestions');
const locationBtn = document.getElementById('location-btn');
const celsiusBtn = document.getElementById('celsius-btn');
const fahrenheitBtn = document.getElementById('fahrenheit-btn');
const errorMessage = document.getElementById('error-message');
const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;

// Hero DOM
const heroLocation = document.getElementById('hero-location');
const heroDate = document.getElementById('hero-date');
const heroStarBtn = document.getElementById('hero-star-btn');
const personalityIconImg = document.getElementById('personality-icon-img');
const personalityText = document.getElementById('personality-text');
const heroIllustration = document.getElementById('hero-illustration');
const heroTemp = document.getElementById('hero-temp');
const heroCondition = document.getElementById('hero-condition');
const heroFeels = document.getElementById('hero-feels');
const heroHigh = document.getElementById('hero-high');
const heroLow = document.getElementById('hero-low');
const heroHumidity = document.getElementById('hero-humidity');
const heroWind = document.getElementById('hero-wind');

// Hourly & Graph DOM
const hourlyContainer = document.getElementById('hourly-container');
const hourlyDetailPanel = document.getElementById('hourly-detail-panel');
const closeDetailBtn = document.getElementById('close-detail-btn');
const trendSvg = document.getElementById('trend-svg');
const graphTooltip = document.getElementById('graph-tooltip');
const tooltipTime = document.getElementById('tooltip-time');
const tooltipVal = document.getElementById('tooltip-val');

// Metrics DOM
const metricUv = document.getElementById('metric-uv');
const metricUvText = document.getElementById('metric-uv-text');
const metricPressure = document.getElementById('metric-pressure');
const metricVisibility = document.getElementById('metric-visibility');
const metricSunrise = document.getElementById('metric-sunrise');
const metricSunset = document.getElementById('metric-sunset');
const recentContainer = document.getElementById('recent-container');

// Daily & Saved & Map DOM
const dailyContainer = document.getElementById('daily-container');
const savedGrid = document.getElementById('saved-grid');
const addLocationBtn = document.getElementById('add-location-btn');
const weatherMapCanvas = document.getElementById('weather-map-canvas');
const mapPinLabel = document.getElementById('map-pin-label');

// Bottom Nav DOM
const navTabBtns = document.querySelectorAll('.nav-tab-btn');
const navActivePill = document.getElementById('nav-active-pill');
const tabViews = document.querySelectorAll('.tab-view');

/* Helper function to get high-definition 128x128 icon image from API URL */
function getHighResIcon(iconPath) {
    if (!iconPath) return '';
    let url = iconPath.startsWith('http') ? iconPath : `https:${iconPath}`;
    return url.replace('64x64', '128x128');
}

/* ==========================================================================
   1. INITIALIZATION & EVENT LISTENERS
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    initCanvas();
    setupEventListeners();
    updateNavPill();
    renderRecentSearches();
    renderSavedLocations();
    
    // Default fetch: Udaipur
    fetchWeatherByQuery('Udaipur');

    if (window.feather) {
        feather.replace();
    }
});

function setupEventListeners() {
    // City Input & Auto-Suggest
    cityInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        if (val.length > 0) {
            clearSearchBtn.classList.remove('hidden');
            debounceAutoComplete(val);
        } else {
            clearSearchBtn.classList.add('hidden');
            suggestionsDropdown.classList.add('hidden');
        }
    });

    cityInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const val = cityInput.value.trim();
            if (val) {
                fetchWeatherByQuery(val);
                suggestionsDropdown.classList.add('hidden');
            }
        }
    });

    clearSearchBtn.addEventListener('click', () => {
        cityInput.value = '';
        clearSearchBtn.classList.add('hidden');
        suggestionsDropdown.classList.add('hidden');
    });

    // Units Switch
    celsiusBtn.addEventListener('click', () => setUnits('metric'));
    fahrenheitBtn.addEventListener('click', () => setUnits('imperial'));

    // Location button
    locationBtn.addEventListener('click', getUserLocation);

    // Favorite Star Button
    heroStarBtn.addEventListener('click', toggleSaveCurrentLocation);

    // Close Hourly Detail Card
    closeDetailBtn.addEventListener('click', () => {
        hourlyDetailPanel.classList.add('hidden');
    });

    // Graph Metric Switch
    document.querySelectorAll('.graph-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.graph-tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentGraphMetric = btn.dataset.graph;
            if (currentWeatherData) renderTrendGraph(currentWeatherData);
        });
    });

    // Map Layer Switch
    document.querySelectorAll('.map-layer-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.map-layer-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentMapLayer = btn.dataset.layer;
            drawSimulatedWeatherMap();
        });
    });

    // Add Location Card Click
    if (addLocationBtn) {
        addLocationBtn.addEventListener('click', () => {
            if (currentWeatherData) {
                saveLocation(currentWeatherData.location.name, currentWeatherData.location.country);
            }
        });
    }

    // Bottom Navigation Tabs
    navTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;
            switchTab(targetTab);
        });
    });

    window.addEventListener('resize', () => {
        resizeCanvas();
        updateNavPill();
        if (currentActiveTab === 'map') drawSimulatedWeatherMap();
    });
}

/* ==========================================================================
   2. TAB NAVIGATION SYSTEM
   ========================================================================== */

function switchTab(tabName) {
    currentActiveTab = tabName;
    navTabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
    
    tabViews.forEach(view => {
        if (view.id === `view-${tabName}`) {
            view.classList.add('active');
        } else {
            view.classList.remove('active');
        }
    });

    updateNavPill();

    if (tabName === 'map') {
        setTimeout(drawSimulatedWeatherMap, 100);
    }
}

function updateNavPill() {
    const activeBtn = document.querySelector('.nav-tab-btn.active');
    if (!activeBtn || !navActivePill) return;

    navActivePill.style.width = `${activeBtn.offsetWidth}px`;
    navActivePill.style.left = `${activeBtn.offsetLeft}px`;
}

/* ==========================================================================
   3. API FETCHING & AUTO-COMPLETE
   ========================================================================== */

async function fetchWeatherByQuery(query) {
    try {
        showLoadingState();
        const url = `${BASE_URL}/forecast.json?key=${API_KEY}&q=${encodeURIComponent(query)}&days=5&aqi=no&alerts=no`;
        const res = await fetch(url);
        
        if (!res.ok) throw new Error('City not found. Please try another location.');
        const data = await res.json();
        
        currentWeatherData = data;
        renderDashboard(data);
        addToRecentSearches(data.location.name);
        hideError();
    } catch (err) {
        showError(err.message);
    }
}

function getUserLocation() {
    if (!navigator.geolocation) {
        showError('Geolocation is not supported by your browser.');
        return;
    }

    showLoadingState();
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            const query = `${pos.coords.latitude},${pos.coords.longitude}`;
            fetchWeatherByQuery(query);
        },
        () => {
            showError('Unable to retrieve your location.');
        }
    );
}

function debounceAutoComplete(query) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
        try {
            const url = `${BASE_URL}/search.json?key=${API_KEY}&q=${encodeURIComponent(query)}`;
            const res = await fetch(url);
            const results = await res.json();

            renderSuggestions(results);
        } catch (e) {
            console.error(e);
        }
    }, 250);
}

function renderSuggestions(list) {
    suggestionsDropdown.innerHTML = '';
    if (!list || list.length === 0) {
        suggestionsDropdown.classList.add('hidden');
        return;
    }

    list.forEach(item => {
        const div = document.createElement('div');
        div.className = 'suggestion-item';
        div.innerHTML = `<span><strong>${item.name}</strong>, ${item.region || item.country}</span>`;
        div.addEventListener('click', () => {
            cityInput.value = item.name;
            suggestionsDropdown.classList.add('hidden');
            fetchWeatherByQuery(item.name);
        });
        suggestionsDropdown.appendChild(div);
    });

    suggestionsDropdown.classList.remove('hidden');
}

/* ==========================================================================
   4. RENDER DASHBOARD CORE
   ========================================================================== */

function renderDashboard(data) {
    const current = data.current;
    const location = data.location;
    const forecast = data.forecast.forecastday;
    const isDay = current.is_day === 1;

    // Header Title
    document.title = `${location.name} ${getTemp(current.temp_c, current.temp_f)} — Weatherly`;

    // 1. Hero Card
    heroLocation.textContent = `${location.name}, ${location.country}`;
    heroDate.textContent = formatLocalTime(location.localtime_epoch);

    // Dynamic High-Res Image Graphic for Hero Weather Card
    const highResIconUrl = getHighResIcon(current.condition.icon);
    heroIllustration.innerHTML = `
        <div class="animated-weather-icon sun-glow">
            <img src="${highResIconUrl}" class="hero-icon-img" alt="${current.condition.text}">
        </div>
    `;

    // Temperature with smooth count up
    const targetTemp = currentUnits === 'metric' ? Math.round(current.temp_c) : Math.round(current.temp_f);
    animateCountUp(heroTemp, targetTemp);

    heroCondition.textContent = current.condition.text;
    heroFeels.textContent = currentUnits === 'metric' ? Math.round(current.feelslike_c) : Math.round(current.feelslike_f);

    // High / Low for today
    const todayForecast = forecast[0].day;
    heroHigh.textContent = `${getTemp(todayForecast.maxtemp_c, todayForecast.maxtemp_f)}`;
    heroLow.textContent = `${getTemp(todayForecast.mintemp_c, todayForecast.mintemp_f)}`;
    heroHumidity.textContent = `${current.humidity}%`;
    heroWind.textContent = `${currentUnits === 'metric' ? Math.round(current.wind_kph) + ' km/h' : Math.round(current.wind_mph) + ' mph'}`;

    // Star Favorite Status
    updateStarButtonState(location.name);

    // 2. Personality Insight Badge with Dynamic Condition Image
    const personality = generateWeatherPersonality(current, todayForecast, isDay);
    personalityIconImg.src = highResIconUrl;
    personalityText.textContent = personality.text;

    // 3. Dynamic Background Theme & Particles
    updateDynamicTheme(current.condition.text, isDay);

    // 4. Hourly Forecast Timeline
    renderHourlyTimeline(forecast[0].hour, forecast[1] ? forecast[1].hour : []);

    // 5. Trend Graph
    renderTrendGraph(data);

    // 6. Secondary Metrics
    metricUv.textContent = current.uv;
    metricUvText.textContent = getUvDescription(current.uv);
    metricPressure.textContent = `${current.pressure_mb} hPa`;
    metricVisibility.textContent = `${currentUnits === 'metric' ? current.vis_km + ' km' : current.vis_miles + ' mi'}`;
    metricSunrise.textContent = forecast[0].astro.sunrise;
    metricSunset.textContent = forecast[0].astro.sunset;

    // 7. 5-Day Forecast View
    renderDailyForecast(forecast);

    // 8. Update Map Pin
    mapPinLabel.textContent = `${location.name} • ${getTemp(current.temp_c, current.temp_f)}`;

    if (window.feather) feather.replace();
}

function getTemp(cVal, fVal) {
    const val = currentUnits === 'metric' ? Math.round(cVal) : Math.round(fVal);
    return `${val}°`;
}

function formatLocalTime(epoch) {
    const d = new Date(epoch * 1000);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function setUnits(unit) {
    if (currentUnits === unit) return;
    currentUnits = unit;
    celsiusBtn.classList.toggle('active', unit === 'metric');
    fahrenheitBtn.classList.toggle('active', unit === 'imperial');

    if (currentWeatherData) {
        renderDashboard(currentWeatherData);
        renderSavedLocations();
    }
}

/* ==========================================================================
   5. WEATHER PERSONALITY INSIGHT GENERATOR
   ========================================================================== */

function generateWeatherPersonality(current, todayDay, isDay) {
    const cond = current.condition.text.toLowerCase();
    const tempC = current.temp_c;
    const rainChance = todayDay.daily_chance_of_rain || 0;
    const windKph = current.wind_kph;

    if (cond.includes('thunder') || cond.includes('storm')) {
        return { text: 'Thunderstorms likely! Stay cozy indoors and keep safe.' };
    }
    if (cond.includes('rain') || cond.includes('drizzle') || rainChance > 60) {
        return { text: "Don't forget your umbrella today! Rain is expected." };
    }
    if (cond.includes('snow') || cond.includes('sleet') || cond.includes('blizzard')) {
        return { text: 'Snowy winter magic! Perfect for hot cocoa.' };
    }
    if (windKph > 35) {
        return { text: 'It is quite breezy outside today. Hold onto your hats!' };
    }
    if (tempC >= 32) {
        return { text: "It's scorching hot today! Stay hydrated in the shade." };
    }
    if (tempC <= 5) {
        return { text: 'Chilly temperatures ahead! Dress warm in layers.' };
    }
    if (cond.includes('clear') || cond.includes('sunny')) {
        if (isDay) {
            return { text: 'A pleasant sunny day ahead! Perfect weather for a short walk.' };
        } else {
            return { text: 'Clear starry night ahead. Great conditions for stargazing.' };
        }
    }
    if (cond.includes('cloud') || cond.includes('overcast')) {
        return { text: 'A mild cloudy afternoon ahead. Comfortable outdoor weather.' };
    }

    return { text: 'Enjoy your day and check the hourly forecast for updates!' };
}

/* ==========================================================================
   6. INTERACTIVE HOURLY FORECAST TIMELINE & EXPANDABLE CARD
   ========================================================================== */

function renderHourlyTimeline(todayHours, tomorrowHours) {
    hourlyContainer.innerHTML = '';
    const nowEpoch = Math.floor(Date.now() / 1000);

    const combined = [...todayHours, ...tomorrowHours];
    const upcoming = combined.filter(h => h.time_epoch >= nowEpoch - 3600).slice(0, 24);

    upcoming.forEach((hourData, index) => {
        const dateObj = new Date(hourData.time_epoch * 1000);
        const timeStr = index === 0 ? 'Now' : dateObj.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });

        const card = document.createElement('div');
        card.className = `hourly-item-card glass-card ${index === 0 ? 'active' : ''}`;
        card.innerHTML = `
            <span class="hourly-time">${timeStr}</span>
            <img src="${getHighResIcon(hourData.condition.icon)}" class="hourly-icon" alt="${hourData.condition.text}">
            <span class="hourly-temp">${getTemp(hourData.temp_c, hourData.temp_f)}</span>
            <span class="hourly-pop">${hourData.chance_of_rain}% rain</span>
        `;

        card.addEventListener('click', () => {
            document.querySelectorAll('.hourly-item-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            showHourlyDetails(hourData, timeStr);
        });

        hourlyContainer.appendChild(card);
    });
}

function showHourlyDetails(hourData, timeStr) {
    document.getElementById('detail-time').textContent = timeStr;
    document.getElementById('detail-condition').textContent = hourData.condition.text;
    document.getElementById('detail-temp').textContent = getTemp(hourData.temp_c, hourData.temp_f);
    document.getElementById('detail-feels').textContent = getTemp(hourData.feelslike_c, hourData.feelslike_f);
    document.getElementById('detail-pop').textContent = `${hourData.chance_of_rain}%`;
    document.getElementById('detail-humidity').textContent = `${hourData.humidity}%`;
    document.getElementById('detail-wind').textContent = `${currentUnits === 'metric' ? Math.round(hourData.wind_kph) + ' km/h' : Math.round(hourData.wind_mph) + ' mph'}`;
    document.getElementById('detail-uv').textContent = hourData.uv;

    hourlyDetailPanel.classList.remove('hidden');
}

/* ==========================================================================
   7. 24-HOUR TREND GRAPH INTERACTIVE SVG ENGINE
   ========================================================================== */

function renderTrendGraph(data) {
    const todayHours = data.forecast.forecastday[0].hour;
    const tomorrowHours = data.forecast.forecastday[1] ? data.forecast.forecastday[1].hour : [];
    const combined = [...todayHours, ...tomorrowHours];
    const nowEpoch = Math.floor(Date.now() / 1000);
    const hours24 = combined.filter(h => h.time_epoch >= nowEpoch - 3600).slice(0, 12);

    if (hours24.length === 0) return;

    const points = hours24.map(h => {
        let val = 0;
        if (currentGraphMetric === 'temp') val = currentUnits === 'metric' ? h.temp_c : h.temp_f;
        else if (currentGraphMetric === 'rain') val = h.chance_of_rain;
        else if (currentGraphMetric === 'wind') val = currentUnits === 'metric' ? h.wind_kph : h.wind_mph;
        else if (currentGraphMetric === 'humidity') val = h.humidity;

        const dateObj = new Date(h.time_epoch * 1000);
        const timeLabel = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });

        return { val, timeLabel };
    });

    const svgWidth = 800;
    const svgHeight = 220;
    const padding = 40;

    const vals = points.map(p => p.val);
    let minVal = Math.min(...vals);
    let maxVal = Math.max(...vals);
    if (minVal === maxVal) { minVal -= 5; maxVal += 5; }

    const coords = points.map((p, i) => {
        const x = padding + (i / (points.length - 1)) * (svgWidth - padding * 2);
        const y = svgHeight - padding - ((p.val - minVal) / (maxVal - minVal)) * (svgHeight - padding * 2);
        return { x, y, val: p.val, timeLabel: p.timeLabel };
    });

    let pathD = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i++) {
        const p0 = coords[i];
        const p1 = coords[i + 1];
        const cp1x = p0.x + (p1.x - p0.x) / 2;
        const cp1y = p0.y;
        const cp2x = p0.x + (p1.x - p0.x) / 2;
        const cp2y = p1.y;
        pathD += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
    }

    let areaD = `${pathD} L ${coords[coords.length - 1].x} ${svgHeight - padding} L ${coords[0].x} ${svgHeight - padding} Z`;

    trendSvg.innerHTML = `
        <defs>
            <linearGradient id="trend-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#3a86ff" />
                <stop offset="100%" stop-color="#ffb703" />
            </linearGradient>
            <linearGradient id="area-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#3a86ff" stop-opacity="0.4" />
                <stop offset="100%" stop-color="#3a86ff" stop-opacity="0.0" />
            </linearGradient>
        </defs>
        <path d="${areaD}" class="trend-area" />
        <path d="${pathD}" class="trend-line" />
    `;

    coords.forEach(pt => {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', pt.x);
        circle.setAttribute('cy', pt.y);
        circle.setAttribute('class', 'trend-dot');

        circle.addEventListener('mouseenter', (e) => {
            showGraphTooltip(pt, e);
        });
        circle.addEventListener('mouseleave', () => {
            graphTooltip.classList.add('hidden');
        });

        trendSvg.appendChild(circle);
    });
}

function showGraphTooltip(pt, e) {
    let unitSymbol = '°';
    if (currentGraphMetric === 'rain' || currentGraphMetric === 'humidity') unitSymbol = '%';
    else if (currentGraphMetric === 'wind') unitSymbol = currentUnits === 'metric' ? ' km/h' : ' mph';

    tooltipTime.textContent = pt.timeLabel;
    tooltipVal.textContent = `${Math.round(pt.val)}${unitSymbol}`;

    graphTooltip.style.left = `${(pt.x / 800) * 100}%`;
    graphTooltip.style.top = `${pt.y - 15}px`;
    graphTooltip.classList.remove('hidden');
}

/* ==========================================================================
   8. 5-DAY DAILY FORECAST LIST
   ========================================================================== */

function renderDailyForecast(forecastList) {
    dailyContainer.innerHTML = '';

    forecastList.forEach((dayData, idx) => {
        const dateObj = new Date(dayData.date);
        const dayName = idx === 0 ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'long' });

        const card = document.createElement('div');
        card.className = 'daily-item-card glass-card';
        card.innerHTML = `
            <div class="daily-day">${dayName}</div>
            <div class="daily-cond-wrapper">
                <img src="${getHighResIcon(dayData.day.condition.icon)}" class="daily-icon" alt="${dayData.day.condition.text}">
                <span class="daily-text">${dayData.day.condition.text}</span>
            </div>
            <div class="daily-temp-bar">
                <span class="low-val">${getTemp(dayData.day.mintemp_c, dayData.day.mintemp_f)}</span>
                <div class="temp-bar-bg">
                    <div class="temp-bar-fill" style="width: 70%;"></div>
                </div>
                <span class="high-val">${getTemp(dayData.day.maxtemp_c, dayData.day.maxtemp_f)}</span>
            </div>
        `;
        dailyContainer.appendChild(card);
    });
}

/* ==========================================================================
   9. SAVED LOCATIONS GRID & LOCALSTORAGE
   ========================================================================== */

function getSavedLocations() {
    try {
        const data = localStorage.getItem('weatherlySavedLocations');
        return data ? JSON.parse(data) : ['Delhi', 'Mumbai', 'London'];
    } catch (e) {
        return ['Delhi', 'Mumbai', 'London'];
    }
}

function saveLocation(cityName, country) {
    let saved = getSavedLocations();
    if (!saved.includes(cityName)) {
        saved.push(cityName);
        localStorage.setItem('weatherlySavedLocations', JSON.stringify(saved));
        renderSavedLocations();
        if (currentWeatherData && currentWeatherData.location.name === cityName) {
            updateStarButtonState(cityName);
        }
    }
}

function removeSavedLocation(cityName) {
    let saved = getSavedLocations();
    saved = saved.filter(c => c !== cityName);
    localStorage.setItem('weatherlySavedLocations', JSON.stringify(saved));
    renderSavedLocations();
    if (currentWeatherData && currentWeatherData.location.name === cityName) {
        updateStarButtonState(cityName);
    }
}

function toggleSaveCurrentLocation() {
    if (!currentWeatherData) return;
    const name = currentWeatherData.location.name;
    const saved = getSavedLocations();

    if (saved.includes(name)) {
        removeSavedLocation(name);
    } else {
        saveLocation(name, currentWeatherData.location.country);
    }
}

function updateStarButtonState(cityName) {
    const saved = getSavedLocations();
    heroStarBtn.classList.toggle('saved', saved.includes(cityName));
}

async function renderSavedLocations() {
    const saved = getSavedLocations();
    savedGrid.innerHTML = '';

    for (const city of saved) {
        const card = document.createElement('div');
        card.className = 'saved-card glass-card';
        card.innerHTML = `
            <div class="saved-card-header">
                <div>
                    <div class="saved-city-name">${city}</div>
                    <div class="saved-city-country">Saved City</div>
                </div>
                <button class="saved-remove-btn" title="Remove">&times;</button>
            </div>
            <div class="saved-card-main">
                <div class="saved-temp">--°</div>
                <div class="saved-cond-wrapper">
                    <img src="" class="saved-icon hidden" alt="Weather">
                    <span class="saved-cond">Loading...</span>
                </div>
            </div>
        `;

        card.addEventListener('click', (e) => {
            if (e.target.classList.contains('saved-remove-btn')) {
                e.stopPropagation();
                removeSavedLocation(city);
                return;
            }
            fetchWeatherByQuery(city);
            switchTab('home');
        });

        savedGrid.appendChild(card);

        try {
            const res = await fetch(`${BASE_URL}/current.json?key=${API_KEY}&q=${encodeURIComponent(city)}`);
            if (res.ok) {
                const data = await res.json();
                card.querySelector('.saved-temp').textContent = getTemp(data.current.temp_c, data.current.temp_f);
                card.querySelector('.saved-cond').textContent = data.current.condition.text;
                const icon = card.querySelector('.saved-icon');
                icon.src = getHighResIcon(data.current.condition.icon);
                icon.classList.remove('hidden');
            }
        } catch (e) {}
    }

    const addCard = document.createElement('div');
    addCard.className = 'saved-card add-location-card glass-card';
    addCard.innerHTML = `<div class="add-icon">+</div><span>Add Current Location</span>`;
    addCard.addEventListener('click', () => {
        if (currentWeatherData) {
            saveLocation(currentWeatherData.location.name, currentWeatherData.location.country);
        }
    });
    savedGrid.appendChild(addCard);
}

/* ==========================================================================
   10. RECENT SEARCHES ENGINE
   ========================================================================== */

function getRecentSearches() {
    try {
        const r = localStorage.getItem('weatherlyRecentSearches');
        return r ? JSON.parse(r) : [];
    } catch (e) {
        return [];
    }
}

function addToRecentSearches(cityName) {
    let recent = getRecentSearches();
    recent = recent.filter(c => c !== cityName);
    recent.unshift(cityName);
    if (recent.length > 5) recent = recent.slice(0, 5);

    localStorage.setItem('weatherlyRecentSearches', JSON.stringify(recent));
    renderRecentSearches();
}

function renderRecentSearches() {
    const recent = getRecentSearches();
    recentContainer.innerHTML = '';

    if (recent.length === 0) {
        recentContainer.innerHTML = `<p class="empty-msg">No recent searches yet.</p>`;
        return;
    }

    recent.forEach(city => {
        const btn = document.createElement('button');
        btn.className = 'recent-city-btn';
        btn.textContent = city;
        btn.addEventListener('click', () => fetchWeatherByQuery(city));
        recentContainer.appendChild(btn);
    });
}

/* ==========================================================================
   11. INTERACTIVE SIMULATED WEATHER MAP ENGINE
   ========================================================================== */

function drawSimulatedWeatherMap() {
    if (!weatherMapCanvas) return;
    const ctx = weatherMapCanvas.getContext('2d');
    const width = weatherMapCanvas.parentElement.clientWidth;
    const height = weatherMapCanvas.parentElement.clientHeight;

    weatherMapCanvas.width = width;
    weatherMapCanvas.height = height;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    const time = Date.now() * 0.001;

    if (currentMapLayer === 'radar') {
        for (let i = 0; i < 6; i++) {
            const cx = (width * 0.2) + (i * 90) + Math.sin(time + i) * 20;
            const cy = (height * 0.3) + Math.cos(time + i) * 30;
            const rad = 60 + (i * 15);

            const grad = ctx.createRadialGradient(cx, cy, 5, cx, cy, rad);
            grad.addColorStop(0, 'rgba(239, 68, 68, 0.7)');
            grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.5)');
            grad.addColorStop(1, 'rgba(96, 165, 250, 0)');

            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
        }
    } else if (currentMapLayer === 'temp') {
        const grad = ctx.createLinearGradient(0, 0, width, height);
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.4)');
        grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.3)');
        grad.addColorStop(1, 'rgba(96, 165, 250, 0.4)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
    } else if (currentMapLayer === 'wind') {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
        ctx.lineWidth = 2;
        for (let y = 30; y < height; y += 40) {
            ctx.beginPath();
            for (let x = 0; x < width; x += 10) {
                const wy = y + Math.sin((x * 0.02) + time * 3) * 15;
                if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
            }
            ctx.stroke();
        }
    } else if (currentMapLayer === 'clouds') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        for (let i = 0; i < 8; i++) {
            const cx = (i * 110 + time * 10) % width;
            const cy = (i * 50) % height;
            ctx.beginPath(); ctx.arc(cx, cy, 50, 0, Math.PI * 2); ctx.fill();
        }
    }
}

/* ==========================================================================
   12. DYNAMIC BACKGROUND ENGINE & CANVAS PARTICLES
   ========================================================================== */

function updateDynamicTheme(conditionText, isDay) {
    const cond = conditionText.toLowerCase();
    document.body.className = '';

    if (cond.includes('thunder') || cond.includes('storm')) {
        document.body.classList.add('theme-storm');
        startParticles('storm');
    } else if (cond.includes('rain') || cond.includes('drizzle')) {
        document.body.classList.add('theme-rain');
        startParticles('rain');
    } else if (cond.includes('snow') || cond.includes('sleet')) {
        document.body.classList.add('theme-snow');
        startParticles('snow');
    } else if (cond.includes('clear') || cond.includes('sunny')) {
        if (isDay) {
            document.body.classList.add('theme-sunny');
            startParticles('sun');
        } else {
            document.body.classList.add('theme-night');
            startParticles('night');
        }
    } else {
        document.body.classList.add('theme-cloudy');
        startParticles('clouds');
    }
}

function initCanvas() {
    if (!bgCanvas) return;
    resizeCanvas();
}

function resizeCanvas() {
    if (!bgCanvas) return;
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
}

function startParticles(type) {
    if (!bgCtx) return;
    cancelAnimationFrame(particleAnimationId);
    particles = [];

    const w = bgCanvas.width;
    const h = bgCanvas.height;

    if (type === 'rain' || type === 'storm') {
        for (let i = 0; i < 90; i++) {
            particles.push({
                x: Math.random() * w,
                y: Math.random() * h,
                length: 12 + Math.random() * 20,
                speed: 15 + Math.random() * 15,
                opacity: 0.3 + Math.random() * 0.4
            });
        }
    } else if (type === 'snow') {
        for (let i = 0; i < 70; i++) {
            particles.push({
                x: Math.random() * w,
                y: Math.random() * h,
                radius: 2 + Math.random() * 4,
                speed: 1 + Math.random() * 2,
                drift: Math.sin(Math.random() * Math.PI)
            });
        }
    } else if (type === 'night') {
        for (let i = 0; i < 100; i++) {
            particles.push({
                x: Math.random() * w,
                y: Math.random() * h,
                radius: Math.random() * 2,
                alpha: Math.random(),
                speed: 0.01 + Math.random() * 0.02
            });
        }
    }

    animateParticles(type);
}

function animateParticles(type) {
    if (!bgCtx) return;
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

    const w = bgCanvas.width;
    const h = bgCanvas.height;

    if (type === 'rain' || type === 'storm') {
        bgCtx.strokeStyle = 'rgba(186, 230, 253, 0.6)';
        bgCtx.lineWidth = 1.5;

        particles.forEach(p => {
            bgCtx.beginPath();
            bgCtx.moveTo(p.x, p.y);
            bgCtx.lineTo(p.x - 2, p.y + p.length);
            bgCtx.stroke();

            p.y += p.speed;
            p.x -= 1;
            if (p.y > h) { p.y = -p.length; p.x = Math.random() * w; }
        });
    } else if (type === 'snow') {
        bgCtx.fillStyle = 'rgba(255, 255, 255, 0.8)';

        particles.forEach(p => {
            bgCtx.beginPath();
            bgCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            bgCtx.fill();

            p.y += p.speed;
            p.x += Math.sin(p.y * 0.02);
            if (p.y > h) { p.y = -5; p.x = Math.random() * w; }
        });
    } else if (type === 'night') {
        particles.forEach(p => {
            p.alpha += p.speed;
            if (p.alpha > 1 || p.alpha < 0) p.speed = -p.speed;

            bgCtx.fillStyle = `rgba(255, 255, 255, ${Math.abs(p.alpha)})`;
            bgCtx.beginPath();
            bgCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            bgCtx.fill();
        });
    }

    particleAnimationId = requestAnimationFrame(() => animateParticles(type));
}

/* ==========================================================================
   13. UTILITIES & ANIMATIONS
   ========================================================================== */

function animateCountUp(element, targetVal) {
    const startVal = parseInt(element.textContent) || 0;
    if (startVal === targetVal) {
        element.textContent = targetVal;
        return;
    }

    const duration = 600;
    const startTime = performance.now();

    function step(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const current = Math.round(startVal + (targetVal - startVal) * progress);
        element.textContent = current;

        if (progress < 1) {
            requestAnimationFrame(step);
        }
    }

    requestAnimationFrame(step);
}

function getUvDescription(uv) {
    if (uv <= 2) return 'Low';
    if (uv <= 5) return 'Moderate';
    if (uv <= 7) return 'High';
    if (uv <= 10) return 'Very High';
    return 'Extreme';
}

function showLoadingState() {
    heroTemp.textContent = '--';
    heroCondition.textContent = 'Updating weather...';
    errorMessage.classList.add('hidden');
}

function showError(msg) {
    errorMessage.textContent = msg;
    errorMessage.classList.remove('hidden');
}

function hideError() {
    errorMessage.classList.add('hidden');
}
