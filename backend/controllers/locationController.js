const NOMINATIM_HEADERS = {
  'User-Agent': 'AutoMechanix/1.0 (workshop-management-system)',
  'Accept-Language': 'en',
};

const COORDINATE_PAIR_RE = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;

const isPrivateOrLoopbackIp = (ip) => {
  if (!ip) return true;
  const cleaned = String(ip).replace(/^::ffff:/i, '').trim();
  if (!cleaned) return true;
  if (
    cleaned === '::1' ||
    cleaned === '127.0.0.1' ||
    cleaned.startsWith('127.') ||
    cleaned.startsWith('10.') ||
    cleaned.startsWith('192.168.') ||
    cleaned.toLowerCase().startsWith('fc') ||
    cleaned.toLowerCase().startsWith('fd') ||
    cleaned.toLowerCase().startsWith('fe80:')
  ) {
    return true;
  }
  const match172 = cleaned.match(/^172\.(\d+)\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
};

const extractClientPublicIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  const firstForwarded =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : Array.isArray(forwarded) && forwarded.length > 0
      ? String(forwarded[0]).split(',')[0].trim()
      : '';
  const candidate = (firstForwarded || req.socket?.remoteAddress || '')
    .replace(/^::ffff:/i, '')
    .trim();
  return isPrivateOrLoopbackIp(candidate) ? '' : candidate;
};

const parseValidLatLng = (rawLat, rawLng) => {
  if (
    rawLat === undefined ||
    rawLat === null ||
    String(rawLat).trim() === '' ||
    rawLng === undefined ||
    rawLng === null ||
    String(rawLng).trim() === ''
  ) {
    return null;
  }
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
};

const parseNominatimAddress = (item = {}) => {
  const addr = item.address || {};
  const houseRoad = [addr.house_number, addr.road].filter(Boolean).join(' ').trim();
  const street = houseRoad || addr.neighbourhood || addr.suburb || '';
  const city =
    addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
  const state = addr.state || addr.region || '';
  const country = addr.country || '';
  const cityLine = [city, state || country].filter(Boolean).join(', ');

  const dedupParts = [];
  [street, addr.suburb, city, state, country].forEach((part) => {
    const clean = String(part || '').trim();
    if (clean && !dedupParts.some((existing) => existing.toLowerCase() === clean.toLowerCase())) {
      dedupParts.push(clean);
    }
  });

  const formattedAddress = dedupParts.join(', ') || item.display_name || '';

  return {
    street,
    city,
    state,
    country,
    cityLine,
    formattedAddress,
  };
};

const fetchNominatimReverse = async (lat, lng) => {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=en&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lng)}`;
  const response = await fetch(url, {
    headers: NOMINATIM_HEADERS,
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) {
    throw new Error(`Reverse geocoding failed with status ${response.status}`);
  }
  const data = await response.json();
  if (data.error) {
    return {
      street: '',
      city: '',
      state: '',
      country: '',
      cityLine: '',
      formattedAddress: `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
      rawDisplayName: '',
    };
  }
  const parsed = parseNominatimAddress(data);
  return {
    ...parsed,
    rawDisplayName: data.display_name || '',
  };
};

// GET /api/location/ip
const getLocationByIp = async (req, res) => {
  const publicIp = extractClientPublicIp(req);

  try {
    const ipWhoUrl = publicIp ? `https://ipwho.is/${encodeURIComponent(publicIp)}` : 'https://ipwho.is/';
    const response = await fetch(ipWhoUrl, {
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const data = await response.json();
      const lat = Number(data.latitude);
      const lng = Number(data.longitude);
      if (data.success !== false && Number.isFinite(lat) && Number.isFinite(lng)) {
        const city = data.city || '';
        const region = data.region || '';
        const country = data.country || '';
        return res.json({
          success: true,
          location: {
            lat,
            lng,
            city,
            region,
            country,
            address: [city, region, country].filter(Boolean).join(', '),
            source: 'ip',
          },
        });
      }
    }
  } catch {
    // Fall through to secondary IP provider
  }

  try {
    const ipApiUrl = publicIp
      ? `https://ipapi.co/${encodeURIComponent(publicIp)}/json/`
      : 'https://ipapi.co/json/';
    const fallbackRes = await fetch(ipApiUrl, {
      headers: { 'User-Agent': NOMINATIM_HEADERS['User-Agent'] },
      signal: AbortSignal.timeout(5000),
    });
    if (fallbackRes.ok) {
      const data = await fallbackRes.json();
      const lat = Number(data.latitude);
      const lng = Number(data.longitude);
      if (!data.error && Number.isFinite(lat) && Number.isFinite(lng)) {
        const city = data.city || '';
        const region = data.region || '';
        const country = data.country_name || data.country || '';
        return res.json({
          success: true,
          location: {
            lat,
            lng,
            city,
            region,
            country,
            address: [city, region, country].filter(Boolean).join(', '),
            source: 'ip',
          },
        });
      }
    }
  } catch {
    // Both IP geolocation providers failed
  }

  return res.status(503).json({
    success: false,
    message: 'Unable to determine approximate location from IP.',
  });
};

// GET /api/location/reverse?lat=...&lng=...
const reverseGeocode = async (req, res) => {
  const coords = parseValidLatLng(req.query.lat, req.query.lng);
  if (!coords) {
    return res.status(400).json({
      success: false,
      message: 'Valid latitude (-90 to 90) and longitude (-180 to 180) are required.',
    });
  }

  try {
    const resolved = await fetchNominatimReverse(coords.lat, coords.lng);
    return res.json({
      success: true,
      lat: coords.lat,
      lng: coords.lng,
      ...resolved,
    });
  } catch (err) {
    return res.status(502).json({
      success: false,
      message: err.message || 'Unable to reverse-geocode coordinates right now.',
    });
  }
};

// GET /api/location/search?q=...
const searchAddress = async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Search query must be at least 2 characters.',
    });
  }

  const cleanedPairInput = q.replace(/°/g, '').trim();
  const pairMatch = cleanedPairInput.match(COORDINATE_PAIR_RE);
  if (pairMatch) {
    const coords = parseValidLatLng(pairMatch[1], pairMatch[2]);
    if (coords) {
      try {
        const resolved = await fetchNominatimReverse(coords.lat, coords.lng);
        return res.json({
          success: true,
          query: q,
          results: [
            {
              lat: coords.lat,
              lng: coords.lng,
              ...resolved,
              displayName: resolved.formattedAddress || `${coords.lat}, ${coords.lng}`,
            },
          ],
        });
      } catch {
        return res.json({
          success: true,
          query: q,
          results: [
            {
              lat: coords.lat,
              lng: coords.lng,
              street: '',
              city: '',
              state: '',
              country: '',
              cityLine: '',
              formattedAddress: `${coords.lat}, ${coords.lng}`,
              displayName: `${coords.lat}, ${coords.lng}`,
            },
          ],
        });
      }
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&accept-language=en&limit=5&q=${encodeURIComponent(
      q
    )}`;
    const response = await fetch(url, {
      headers: NOMINATIM_HEADERS,
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) {
      throw new Error(`Address search failed with status ${response.status}`);
    }
    const items = await response.json();
    const results = (Array.isArray(items) ? items : [])
      .map((item) => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return {
          lat,
          lng,
          ...parseNominatimAddress(item),
          displayName: item.display_name || '',
        };
      })
      .filter(Boolean);

    return res.json({
      success: true,
      query: q,
      results,
    });
  } catch (err) {
    return res.status(502).json({
      success: false,
      message: err.message || 'Unable to search addresses right now.',
    });
  }
};

module.exports = {
  getLocationByIp,
  reverseGeocode,
  searchAddress,
};
