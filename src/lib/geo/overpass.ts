export interface NearbyPlace {
  id: string;
  name: string;
  category: "hospital" | "police" | "fire_station" | "shelter";
  lat: number;
  lng: number;
  distanceMeters: number;
  sourceLabel: "From OpenStreetMap, not verified";
}

interface CacheEntry {
  places: NearbyPlace[];
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export async function fetchNearbyOsmPlaces(
  lat: number,
  lng: number
): Promise<{ places: NearbyPlace[]; unavailable: boolean }> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return { places: hit.places, unavailable: false };
  }

  const query = `
[out:json][timeout:10];
(
  node["amenity"~"^(hospital|clinic|police|fire_station|shelter)$"](around:5000,${lat},${lng});
  way["amenity"~"^(hospital|clinic|police|fire_station|shelter)$"](around:5000,${lat},${lng});
  node["social_facility"="shelter"](around:5000,${lat},${lng});
);
out center 25;
`.trim();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (!res.ok) {
      return { places: [], unavailable: true };
    }

    const data = (await res.json()) as {
      elements?: Array<{
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const places: NearbyPlace[] = [];
    for (const el of data.elements ?? []) {
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (pLat === undefined || pLng === undefined) continue;

      const amenity = el.tags?.amenity || el.tags?.social_facility || "shelter";
      let category: NearbyPlace["category"] = "shelter";
      if (amenity === "hospital" || amenity === "clinic") category = "hospital";
      else if (amenity === "police") category = "police";
      else if (amenity === "fire_station") category = "fire_station";

      places.push({
        id: String(el.id),
        name: el.tags?.name || `${category.replace("_", " ")} (unnamed)`,
        category,
        lat: pLat,
        lng: pLng,
        distanceMeters: haversineMeters(lat, lng, pLat, pLng),
        sourceLabel: "From OpenStreetMap, not verified",
      });
    }

    places.sort((a, b) => a.distanceMeters - b.distanceMeters);
    const trimmed = places.slice(0, 15);
    cache.set(key, { places: trimmed, expiresAt: Date.now() + CACHE_TTL_MS });
    return { places: trimmed, unavailable: false };
  } catch {
    return { places: [], unavailable: true };
  } finally {
    clearTimeout(timer);
  }
}
