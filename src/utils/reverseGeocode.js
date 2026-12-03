const addressCache = new Map();
let requestQueue = Promise.resolve();
let lastRequestAt = 0;

function formatAddress(result) {
  const details = result.address || {};
  const road = details.road || details.pedestrian || details.footway;
  const area = details.neighbourhood || details.suburb;
  const town = details.city || details.town || details.village || details.municipality;
  const parts = [result.name, road, area || town]
    .filter((part, index, list) => part && list.indexOf(part) === index)
    .slice(0, 3);

  return parts.join(', ') || result.display_name?.split(',').slice(0, 2).join(', ') || '';
}

export function reverseGeocode(coords) {
  const latitude = coords?.lat ?? coords?.latitude;
  const longitude = coords?.lng ?? coords?.longitude;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return Promise.reject(new TypeError('Valid coordinates are required for address lookup.'));
  }

  const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  if (addressCache.has(cacheKey)) return Promise.resolve(addressCache.get(cacheKey));

  const lookup = requestQueue.then(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

    const wait = Math.max(0, 1000 - (Date.now() - lastRequestAt));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));

    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.search = new URLSearchParams({
      format: 'jsonv2',
      lat: String(latitude),
      lon: String(longitude),
      zoom: '18',
      addressdetails: '1',
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    lastRequestAt = Date.now();
    try {
      const response = await fetch(url, {
        headers: { 'Accept-Language': 'en' },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Address lookup failed with status ${response.status}.`);

      const address = formatAddress(await response.json());
      if (address) addressCache.set(cacheKey, address);
      return address || null;
    } finally {
      clearTimeout(timeout);
    }
  });

  requestQueue = lookup.catch(() => null);
  return lookup;
}
