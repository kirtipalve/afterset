/** A small built-in gazetteer so manually logged events can go on the map without a geocoding API. */

import type { Place } from "./types";
export type { Place };

export const CITIES: Place[] = [
  ["New York", "United States", "US", 40.7128, -74.006],
  ["Los Angeles", "United States", "US", 34.0522, -118.2437],
  ["Chicago", "United States", "US", 41.8781, -87.6298],
  ["Las Vegas", "United States", "US", 36.1699, -115.1398],
  ["Indio", "United States", "US", 33.7206, -116.2156],
  ["George", "United States", "US", 47.0790, -119.8556],
  ["Miami", "United States", "US", 25.7617, -80.1918],
  ["San Francisco", "United States", "US", 37.7749, -122.4194],
  ["Austin", "United States", "US", 30.2672, -97.7431],
  ["Seattle", "United States", "US", 47.6062, -122.3321],
  ["Denver", "United States", "US", 39.7392, -104.9903],
  ["Detroit", "United States", "US", 42.3314, -83.0458],
  ["Toronto", "Canada", "CA", 43.6532, -79.3832],
  ["Montréal", "Canada", "CA", 45.5019, -73.5674],
  ["Mexico City", "Mexico", "MX", 19.4326, -99.1332],
  ["Tulum", "Mexico", "MX", 20.2114, -87.4654],
  ["São Paulo", "Brazil", "BR", -23.5558, -46.6396],
  ["Buenos Aires", "Argentina", "AR", -34.6037, -58.3816],
  ["London", "United Kingdom", "GB", 51.5072, -0.1276],
  ["Manchester", "United Kingdom", "GB", 53.4808, -2.2426],
  ["Glastonbury", "United Kingdom", "GB", 51.1489, -2.5864],
  ["Glasgow", "United Kingdom", "GB", 55.8642, -4.2518],
  ["Dublin", "Ireland", "IE", 53.3498, -6.2603],
  ["Paris", "France", "FR", 48.8566, 2.3522],
  ["Amsterdam", "Netherlands", "NL", 52.3676, 4.9041],
  ["Berlin", "Germany", "DE", 52.52, 13.405],
  ["Hamburg", "Germany", "DE", 53.5511, 9.9937],
  ["Boom", "Belgium", "BE", 51.0917, 4.378],
  ["Brussels", "Belgium", "BE", 50.8503, 4.3517],
  ["Barcelona", "Spain", "ES", 41.3874, 2.1686],
  ["Madrid", "Spain", "ES", 40.4168, -3.7038],
  ["Ibiza", "Spain", "ES", 38.9067, 1.4206],
  ["Lisbon", "Portugal", "PT", 38.7223, -9.1393],
  ["Milan", "Italy", "IT", 45.4642, 9.19],
  ["Rome", "Italy", "IT", 41.9028, 12.4964],
  ["Zürich", "Switzerland", "CH", 47.3769, 8.5417],
  ["Copenhagen", "Denmark", "DK", 55.6761, 12.5683],
  ["Stockholm", "Sweden", "SE", 59.3293, 18.0686],
  ["Tbilisi", "Georgia", "GE", 41.7151, 44.8271],
  ["Novi Sad", "Serbia", "RS", 45.2671, 19.8335],
  ["Tokyo", "Japan", "JP", 35.6762, 139.6503],
  ["Seoul", "South Korea", "KR", 37.5665, 126.978],
  ["Singapore", "Singapore", "SG", 1.3521, 103.8198],
  ["Mumbai", "India", "IN", 19.076, 72.8777],
  ["Pune", "India", "IN", 18.5204, 73.8567],
  ["Bengaluru", "India", "IN", 12.9716, 77.5946],
  ["New Delhi", "India", "IN", 28.6139, 77.209],
  ["Hyderabad", "India", "IN", 17.385, 78.4867],
  ["Goa", "India", "IN", 15.4909, 73.8278],
  ["Goa", "India", "IN", 15.2993, 74.124],
  ["Dubai", "United Arab Emirates", "AE", 25.2048, 55.2708],
  ["Cape Town", "South Africa", "ZA", -33.9249, 18.4241],
  ["Sydney", "Australia", "AU", -33.8688, 151.2093],
  ["Melbourne", "Australia", "AU", -37.8136, 144.9631],
  ["Auckland", "New Zealand", "NZ", -36.8485, 174.7633],
].map(([city, country, countryCode, lat, lng]) => ({ city, country, countryCode, lat, lng }) as Place);

export function findPlace(city: string): Place | undefined {
  const q = city.trim().toLowerCase();
  return CITIES.find((c) => c.city.toLowerCase() === q);
}

const COUNTRY_CODES = new Map(CITIES.map((c) => [c.country.toLowerCase(), { name: c.country, code: c.countryCode }]));

/**
 * The place for a typed city. Uses a city the person has logged before, then the built-in list.
 * "Porto, Portugal" style input sets the country too. Unknown cities keep their name with no
 * coordinates (0, 0) and country code "XX", so they count as a city but never appear on the map
 * or in country counts.
 */
export function resolvePlace(input: string, known: Place[] = []): Place {
  const [rawCity, ...rest] = input.split(",");
  const city = rawCity.trim().replace(/\s+/g, " ");
  const countryText = rest.join(",").trim();
  const q = city.toLowerCase();
  const country = countryText ? COUNTRY_CODES.get(countryText.toLowerCase()) : undefined;
  const sameCountry = (p: Place) => !countryText || p.country.toLowerCase() === countryText.toLowerCase() || p.countryCode.toLowerCase() === countryText.toLowerCase();
  const prior = known.find((p) => p.city.toLowerCase() === q && sameCountry(p) && (p.lat || p.lng)) ?? known.find((p) => p.city.toLowerCase() === q && sameCountry(p));
  if (prior) return { ...prior };
  const builtIn = CITIES.find((c) => c.city.toLowerCase() === q && sameCountry(c));
  if (builtIn) return { ...builtIn };
  return { city, country: country?.name ?? countryText, countryCode: country?.code ?? "XX", lat: 0, lng: 0 };
}

export function searchPlaces(q: string, limit = 6): Place[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return CITIES.filter((c) => c.city.toLowerCase().startsWith(s) || c.country.toLowerCase().startsWith(s)).slice(0, limit);
}

export function flag(code: string): string {
  if (!code || code.length !== 2 || code === "XX") return "🌍";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
