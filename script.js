let map, markersLayer;

const statusEl = document.getElementById("status");
const placesEl = document.getElementById("places");

// 20 stable sample food images (no redirects, no API keys)
const FOOD_IMAGES = [
  "https://images.unsplash.com/photo-1555992336-03a23c6c4d3c?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1499028344343-cd173ffc68a9?auto=format&fit=crop&w=800&q=80",

  "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1478145046317-39f10e56b5e9?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1506084868230-bb9d95c24759?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1551218808-94e220e084d2?auto=format&fit=crop&w=800&q=80",

  "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1541542684-4c8e7c40b6f4?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1514516870926-206fbc1c4c78?auto=format&fit=crop&w=800&q=80",

  "https://images.unsplash.com/photo-1525755662778-989d0524087e?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1505253216365-8b5f3f0a7d01?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1546069901-eacef0df6022?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1551782450-a2132b4ba21d?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=800&q=80"
];

let imageIndex = 0;

// -------------------------------
// Helpers
// -------------------------------

function setStatus(msg) {
  statusEl.textContent = msg;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[s]));
}

function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// -------------------------------
// Map setup
// -------------------------------

function initMap() {
  map = L.map("map").setView([20, 0], 2);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);
}

function clearResults() {
  markersLayer.clearLayers();
  placesEl.innerHTML = "";
}

// -------------------------------
// UI builders
// -------------------------------

function createCard(place) {
  const card = document.createElement("div");
  card.className = "place-card";

  card.innerHTML = `
    <img src="${place.image}" alt="${escapeHtml(place.name)}">
    <div class="place-body">
      <h3 class="place-title">${escapeHtml(place.name)}</h3>
      <div class="place-cuisine">🍴 ${place.cuisine}</div>
      <div class="place-distance">
        ${place.dist < 1000
          ? Math.round(place.dist) + " m away"
          : (place.dist / 1000).toFixed(1) + " km away"}
      </div>
      <div class="place-actions">
        <a class="chip" href="${place.osm}" target="_blank">View on Map</a>
      </div>
    </div>
  `;
  return card;
}

function addMarker(place) {
  const icon = L.divIcon({
    className: "food-marker",
    html: "🍛",
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

  L.marker([place.lat, place.lon], { icon })
    .addTo(markersLayer)
    .bindPopup(`<strong>${escapeHtml(place.name)}</strong><br>${place.cuisine}`);
}

// -------------------------------
// Data fetching
// -------------------------------

async function fetchFood(lat, lon, radius = 2000) {
  setStatus("Finding great food near you 🍽️");
  clearResults();

  const query = `
    [out:json][timeout:25];
    (
      node(around:${radius},${lat},${lon})[amenity~"restaurant|cafe|fast_food|bar|bakery"];
      way(around:${radius},${lat},${lon})[amenity~"restaurant|cafe|fast_food|bar|bakery"];
    );
    out center tags;
  `;

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(query)
    });

    const data = await res.json();
    if (!data.elements || data.elements.length === 0) {
      setStatus("No food places found nearby 😕");
      placesEl.innerHTML = `<div class="empty">Try another area</div>`;
      return;
    }

    const places = data.elements.map(el => {
      const latv = el.type === "node" ? el.lat : el.center.lat;
      const lonv = el.type === "node" ? el.lon : el.center.lon;
      const tags = el.tags || {};

      const image = FOOD_IMAGES[imageIndex++ % FOOD_IMAGES.length];

      return {
        name: tags.name || "Unnamed place",
        cuisine: tags.cuisine?.replace(/;/g, ", ") || "Various cuisine",
        lat: latv,
        lon: lonv,
        dist: haversineDistance(lat, lon, latv, lonv) * 1000,
        osm: `https://www.openstreetmap.org/${el.type}/${el.id}`,
        image
      };
    }).sort((a, b) => a.dist - b.dist);

    places.slice(0, 20).forEach(place => {
      placesEl.appendChild(createCard(place));
      addMarker(place);
    });

    const group = L.featureGroup(markersLayer.getLayers());
    if (group.getLayers().length) {
      map.fitBounds(group.getBounds().pad(0.3));
    }

    setStatus(`Showing ${Math.min(20, places.length)} food spots near you`);
  } catch (err) {
    console.error(err);
    setStatus("Failed to load food places");
  }
}

// -------------------------------
// Location & search
// -------------------------------

function geolocate() {
  if (!navigator.geolocation) {
    setStatus("Geolocation not supported");
    return;
  }

  setStatus("Requesting your location...");
  navigator.geolocation.getCurrentPosition(
    pos => {
      const { latitude, longitude } = pos.coords;
      map.setView([latitude, longitude], 14);
      fetchFood(latitude, longitude);
    },
    () => setStatus("Location permission denied")
  );
}

async function searchPlace(query) {
  if (!query) return;

  setStatus(`Searching for "${query}"...`);
  clearResults();

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`
    );
    const data = await res.json();
    if (!data.length) {
      setStatus("Location not found");
      return;
    }

    const lat = parseFloat(data[0].lat);
    const lon = parseFloat(data[0].lon);
    map.setView([lat, lon], 13);
    fetchFood(lat, lon, 2500);
  } catch {
    setStatus("Search failed");
  }
}

// -------------------------------
// Init
// -------------------------------

document.addEventListener("DOMContentLoaded", () => {
  initMap();

  document.getElementById("locateBtn").addEventListener("click", geolocate);
  document.getElementById("searchBtn").addEventListener("click", () => {
    const q = document.getElementById("searchInput").value.trim();
    if (q) searchPlace(q);
  });

  document.getElementById("searchInput").addEventListener("keydown", e => {
    if (e.key === "Enter") document.getElementById("searchBtn").click();
  });
});
