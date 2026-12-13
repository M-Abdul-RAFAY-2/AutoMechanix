import { apiRequest } from './apiClient';

const COORDINATE_PAIR_RE = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;

export const isValidCoordinates = (lat, lng) => {
  if (
    lat === undefined ||
    lat === null ||
    String(lat).trim() === '' ||
    lng === undefined ||
    lng === null ||
    String(lng).trim() === ''
  ) {
    return false;
  }
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    nLat >= -90 &&
    nLat <= 90 &&
    nLng >= -180 &&
    nLng <= 180
  );
};

export const parseCoordinatePairString = (input) => {
  const cleaned = String(input || '').replace(/°/g, '').trim();
  const match = cleaned.match(COORDINATE_PAIR_RE);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidCoordinates(lat, lng)) return null;
  return { lat, lng };
};

const parseGoogleGeocoderResult = (result) => {
  if (!result) return null;
  const components = Array.isArray(result.address_components)
    ? result.address_components
    : [];
  const getComp = (...types) => {
    const found = components.find((c) =>
      types.some((t) => Array.isArray(c.types) && c.types.includes(t))
    );
    return found ? found.long_name : '';
  };

  const streetNumber = getComp('street_number');
  const route = getComp('route');
  const sublocality = getComp('sublocality_level_1', 'sublocality', 'neighborhood');
  const street =
    [streetNumber, route].filter(Boolean).join(' ').trim() || sublocality || '';
  const city = getComp('locality', 'administrative_area_level_2');
  const state = getComp('administrative_area_level_1');
  const country = getComp('country');
  const cityLine = [city, state || country].filter(Boolean).join(', ');

  return {
    street,
    city,
    state,
    country,
    cityLine,
    formattedAddress: result.formatted_address || '',
  };
};

const geocodeViaGoogle = (requestPayload) =>
  new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.google?.maps?.Geocoder) {
      resolve(null);
      return;
    }
    try {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode(requestPayload, (results, status) => {
        if (status === 'OK' && Array.isArray(results) && results.length > 0) {
          resolve(results);
        } else {
          resolve(null);
        }
      });
    } catch {
      resolve(null);
    }
  });

export const reverseGeocodeCoords = async (lat, lng) => {
  if (!isValidCoordinates(lat, lng)) return null;
  const nLat = Number(lat);
  const nLng = Number(lng);

  const googleResults = await geocodeViaGoogle({
    location: { lat: nLat, lng: nLng },
  });
  if (googleResults && googleResults[0]) {
    const parsed = parseGoogleGeocoderResult(googleResults[0]);
    if (parsed && parsed.formattedAddress) {
      return parsed;
    }
  }

  try {
    const res = await apiRequest(
      `/location/reverse?lat=${encodeURIComponent(nLat)}&lng=${encodeURIComponent(nLng)}`
    );
    if (res && res.success) {
      return {
        street: res.street || '',
        city: res.city || '',
        state: res.state || '',
        country: res.country || '',
        cityLine: res.cityLine || '',
        formattedAddress: res.formattedAddress || '',
      };
    }
  } catch {
    // Return null cleanly so callers can fall back to formatted coords
  }

  return null;
};

export const searchAddresses = async (query) => {
  const trimmed = String(query || '').trim();
  if (trimmed.length < 2) return [];

  const parsedPair = parseCoordinatePairString(trimmed);
  if (parsedPair) {
    const resolved = await reverseGeocodeCoords(parsedPair.lat, parsedPair.lng);
    return [
      {
        lat: parsedPair.lat,
        lng: parsedPair.lng,
        street: resolved?.street || '',
        city: resolved?.city || '',
        state: resolved?.state || '',
        country: resolved?.country || '',
        cityLine: resolved?.cityLine || '',
        formattedAddress:
          resolved?.formattedAddress ||
          `${parsedPair.lat.toFixed(5)}, ${parsedPair.lng.toFixed(5)}`,
        displayName:
          resolved?.formattedAddress ||
          `${parsedPair.lat.toFixed(5)}, ${parsedPair.lng.toFixed(5)}`,
      },
    ];
  }

  try {
    const res = await apiRequest(`/location/search?q=${encodeURIComponent(trimmed)}`);
    if (Array.isArray(res?.results) && res.results.length > 0) {
      return res.results;
    }
  } catch {
    // Fall back to Google Geocoder if backend search failed
  }

  const googleResults = await geocodeViaGoogle({ address: trimmed });
  if (googleResults && googleResults.length > 0) {
    return googleResults
      .map((item) => {
        const loc = item.geometry?.location;
        const lat = typeof loc?.lat === 'function' ? loc.lat() : Number(loc?.lat);
        const lng = typeof loc?.lng === 'function' ? loc.lng() : Number(loc?.lng);
        if (!isValidCoordinates(lat, lng)) return null;
        const parsed = parseGoogleGeocoderResult(item) || {};
        return {
          lat,
          lng,
          ...parsed,
          displayName: parsed.formattedAddress || item.formatted_address || '',
        };
      })
      .filter(Boolean);
  }

  return [];
};

const getBrowserGeolocation = (options) =>
  new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });

export const detectCurrentLocation = async () => {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    let position = null;
    try {
      position = await getBrowserGeolocation({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      });
    } catch (err) {
      // Only retry with network/low-accuracy if user didn't explicitly deny permission (code 1)
      if (!err || err.code !== 1) {
        try {
          position = await getBrowserGeolocation({
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 300000,
          });
        } catch {
          position = null;
        }
      }
    }

    if (
      position &&
      isValidCoordinates(position.coords?.latitude, position.coords?.longitude)
    ) {
      const lat = Number(position.coords.latitude.toFixed(6));
      const lng = Number(position.coords.longitude.toFixed(6));
      const resolved = await reverseGeocodeCoords(lat, lng);
      return {
        lat,
        lng,
        address: resolved?.formattedAddress || '',
        street: resolved?.street || '',
        city: resolved?.cityLine || resolved?.city || '',
        source: 'gps',
      };
    }
  }

  try {
    const ipRes = await apiRequest('/location/ip');
    const loc = ipRes?.location;
    if (ipRes?.success && loc && isValidCoordinates(loc.lat, loc.lng)) {
      const lat = Number(Number(loc.lat).toFixed(6));
      const lng = Number(Number(loc.lng).toFixed(6));
      const resolved = await reverseGeocodeCoords(lat, lng);
      return {
        lat,
        lng,
        address: resolved?.formattedAddress || loc.address || '',
        street: resolved?.street || '',
        city:
          resolved?.cityLine ||
          [loc.city, loc.region || loc.country].filter(Boolean).join(', '),
        source: 'ip',
      };
    }
  } catch {
    // Fall through to explicit error below
  }

  throw new Error(
    'Unable to detect your location automatically. Please search your address or click on the map.'
  );
};
