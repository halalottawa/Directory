/** Default coordinates given to user-submitted listings before geocoding (Ottawa city centre). */
const DEFAULT_LAT = 45.4215;
const DEFAULT_LNG = -75.6972;

export function hasRealCoordinates(l: { lat?: number | string; lng?: number | string }): boolean {
  const lat = Number(l?.lat);
  const lng = Number(l?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return false;
  if (Math.abs(lat - DEFAULT_LAT) < 1e-6 && Math.abs(lng - DEFAULT_LNG) < 1e-6) return false;
  // Rough box around the Ottawa-Gatineau region
  return lat > 44.9 && lat < 45.8 && lng > -76.6 && lng < -75.0;
}

/** Distance in kilometres between two points (haversine). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}
