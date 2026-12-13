import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MapPin,
  Navigation,
  Plus,
  Minus,
  Compass,
  Star,
  Clock,
  Wrench,
  Crosshair,
  Calendar,
  Car,
  ShieldCheck,
  Layers,
  AlertTriangle,
  Search,
  X,
} from 'lucide-react';
import {
  getGoogleMapsApiKey,
  hasGoogleMapsAuthFailed,
  loadGoogleMapsApi,
  subscribeGoogleMapsAuthFailure,
} from './googleMapsLoader';
import {
  detectCurrentLocation,
  isValidCoordinates,
  reverseGeocodeCoords,
  searchAddresses,
} from './locationUtils';

const TILE_SIZE = 256;

const lngToWorldX = (lng, zoom) => {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  return ((lng + 180) / 360) * scale;
};

const latToWorldY = (lat, zoom) => {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const scale = TILE_SIZE * Math.pow(2, zoom);
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * scale;
};

const worldXToLng = (worldX, zoom) => {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  return (worldX / scale) * 360 - 180;
};

const worldYToLat = (worldY, zoom) => {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const n = Math.PI - (2 * Math.PI * worldY) / scale;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
};

const VECTOR_DISTRICTS = [
  { name: 'MIDTOWN WEST', lat: 40.761, lng: -73.991 },
  { name: 'CHELSEA', lat: 40.7465, lng: -74.0014 },
  { name: 'SOHO / TRIBECA', lat: 40.7233, lng: -74.003 },
  { name: 'LOWER MANHATTAN', lat: 40.7075, lng: -74.0113 },
  { name: 'WILLIAMSBURG', lat: 40.7181, lng: -73.9571 },
  { name: 'LONG ISLAND CITY', lat: 40.7447, lng: -73.9485 },
  { name: 'JERSEY CITY', lat: 40.7215, lng: -74.0431 },
  { name: 'HOBOKEN', lat: 40.744, lng: -74.0324 },
];

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toSize(googleMaps, width, height) {
  return googleMaps?.Size
    ? new googleMaps.Size(width, height)
    : { width, height };
}

function toPoint(googleMaps, x, y) {
  return googleMaps?.Point ? new googleMaps.Point(x, y) : { x, y };
}

function buildWorkshopMarkerIcon(googleMaps, workshop, isSelected) {
  const parts = String(workshop?.workshopName || 'Repair Hub')
    .trim()
    .split(/\s+/);
  const rawShortName = `${parts[0] || ''} ${parts[1] || ''}`.trim();
  const shortName =
    rawShortName.length > 18 ? `${rawShortName.slice(0, 17)}…` : rawShortName;
  const rateText = workshop?.startingDailyRate
    ? `$${workshop.startingDailyRate}/d`
    : '';

  const nameWidth = Math.max(58, shortName.length * 6.8);
  const rateWidth = rateText ? rateText.length * 6.5 + 14 : 0;
  const width = Math.round(28 + nameWidth + (rateWidth ? rateWidth + 6 : 0) + 10);
  const pillHeight = 28;
  const totalHeight = 36;
  const centerX = Math.round(width / 2);

  const bg = isSelected ? '#2563EB' : '#FFFFFF';
  const border = isSelected ? '#1D4ED8' : '#CBD5E1';
  const textColor = isSelected ? '#FFFFFF' : '#0F172A';
  const iconColor = isSelected ? '#DBEAFE' : '#2563EB';
  const rateBg = isSelected ? '#1D4ED8' : '#F1F5F9';
  const rateColor = isSelected ? '#FFFFFF' : '#334155';

  const rateX = Math.round(26 + nameWidth);
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}">
  <rect x="1" y="1" width="${width - 2}" height="${pillHeight}" rx="10" fill="${bg}" stroke="${border}" stroke-width="1.5"/>
  <path d="M ${centerX - 5} ${pillHeight} L ${centerX} ${totalHeight - 1} L ${centerX + 5} ${pillHeight} Z" fill="${bg}" stroke="${border}" stroke-width="1.2"/>
  <rect x="2" y="${pillHeight - 3}" width="${width - 4}" height="4" fill="${bg}"/>
  <circle cx="15" cy="15" r="4" fill="${iconColor}"/>
  <text x="24" y="19" font-family="system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="${textColor}">${escapeXml(
    shortName
  )}</text>
  ${
    rateText
      ? `<rect x="${rateX}" y="6" width="${rateWidth}" height="18" rx="5" fill="${rateBg}"/>
         <text x="${Math.round(
           rateX + rateWidth / 2
         )}" y="18.5" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10" font-weight="700" fill="${rateColor}">${escapeXml(
          rateText
        )}</text>`
      : ''
  }
</svg>`.trim();

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: toSize(googleMaps, width, totalHeight),
    anchor: toPoint(googleMaps, centerX, totalHeight - 1),
  };
}

function buildUserLocationIcon(googleMaps) {
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
  <circle cx="14" cy="14" r="12" fill="#3B82F6" fill-opacity="0.22"/>
  <circle cx="14" cy="14" r="7" fill="#2563EB" stroke="#FFFFFF" stroke-width="2.5"/>
</svg>`.trim();

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: toSize(googleMaps, 28, 28),
    anchor: toPoint(googleMaps, 14, 14),
  };
}

function buildPickerPinIcon(googleMaps, lat, lng) {
  const label = `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`;
  const width = Math.max(132, Math.round(label.length * 6.8 + 34));
  const pillHeight = 28;
  const totalHeight = 36;
  const centerX = Math.round(width / 2);

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}">
  <rect x="1" y="1" width="${width - 2}" height="${pillHeight}" rx="10" fill="#2563EB" stroke="#1D4ED8" stroke-width="1.5"/>
  <path d="M ${centerX - 5} ${pillHeight} L ${centerX} ${totalHeight - 1} L ${centerX + 5} ${pillHeight} Z" fill="#2563EB"/>
  <circle cx="14" cy="15" r="4.5" fill="none" stroke="#FFFFFF" stroke-width="1.6"/>
  <circle cx="14" cy="15" r="1.5" fill="#FFFFFF"/>
  <text x="24" y="19" font-family="ui-monospace,monospace" font-size="11" font-weight="700" fill="#FFFFFF">${escapeXml(
    label
  )}</text>
</svg>`.trim();

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: toSize(googleMaps, width, totalHeight),
    anchor: toPoint(googleMaps, centerX, totalHeight - 1),
  };
}

export default function LocalityMap({
  workshops = [],
  selectedWorkshopId,
  onSelectWorkshop,
  onBookWorkshop,
  onViewFleet,
  userLocation,
  userAddress = '',
  onUpdateUserLocation,
  onAddressResolved = null,
  radiusKm,
  onRadiusChange,
  pickerMode = false,
  pickerCoords = null,
  onPickCoordinates = null,
}) {
  const apiKey = getGoogleMapsApiKey();
  const containerRef = useRef(null);
  const googleMapContainerRef = useRef(null);
  const googleMapRef = useRef(null);
  const workshopMarkersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const radiusCircleRef = useRef(null);
  const pickerMarkerRef = useRef(null);

  const hasValidPicker =
    pickerMode && isValidCoordinates(pickerCoords?.lat, pickerCoords?.lng);
  const hasValidUserLoc = isValidCoordinates(userLocation?.lat, userLocation?.lng);

  const [viewportSize, setViewportSize] = useState({ width: 800, height: 470 });
  const [zoom, setZoom] = useState(12);
  const [center, setCenter] = useState(() =>
    hasValidPicker
      ? { lat: Number(pickerCoords.lat), lng: Number(pickerCoords.lng) }
      : hasValidUserLoc
      ? { lat: Number(userLocation.lat), lng: Number(userLocation.lng) }
      : { lat: 40.738, lng: -73.992 }
  );
  const [mapProvider, setMapProvider] = useState(() =>
    !apiKey || hasGoogleMapsAuthFailed() ? 'fallback' : 'loading'
  );
  const [mapErrorReason, setMapErrorReason] = useState('');
  const [mapTypeId, setMapTypeId] = useState('roadmap');
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({
    x: 0,
    y: 0,
    startWorldX: 0,
    startWorldY: 0,
    moved: false,
  });
  const [locating, setLocating] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');
  const [resolvedAddress, setResolvedAddress] = useState(userAddress || '');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchNotice, setSearchNotice] = useState('');

  const workshopsRef = useRef(workshops);
  workshopsRef.current = workshops;
  const prevSelectedWorkshopIdRef = useRef(selectedWorkshopId);
  const prevUserLocRef = useRef(
    hasValidUserLoc
      ? { lat: Number(userLocation.lat), lng: Number(userLocation.lng) }
      : null
  );

  const latestCenterRef = useRef(center);
  latestCenterRef.current = center;
  const latestZoomRef = useRef(zoom);
  latestZoomRef.current = zoom;
  const latestMapTypeRef = useRef(mapTypeId);
  latestMapTypeRef.current = mapTypeId;

  useEffect(() => {
    if (userAddress) {
      setResolvedAddress(userAddress);
    }
  }, [userAddress]);

  const panToCoords = useCallback((coords, nextZoom) => {
    setCenter(coords);
    if (typeof nextZoom === 'number') {
      setZoom(nextZoom);
    }
    if (googleMapRef.current) {
      googleMapRef.current.panTo?.(coords);
      if (typeof nextZoom === 'number') {
        googleMapRef.current.setZoom?.(nextZoom);
      }
    }
  }, []);

  const resolveAndNotifyAddress = useCallback(
    async (coords) => {
      try {
        const resolved = await reverseGeocodeCoords(coords.lat, coords.lng);
        if (resolved) {
          if (resolved.formattedAddress) {
            setResolvedAddress(resolved.formattedAddress);
          }
          if (onAddressResolved) {
            onAddressResolved({
              ...resolved,
              lat: coords.lat,
              lng: coords.lng,
              address: resolved.formattedAddress || '',
            });
          }
        }
      } catch {
        // Reverse geocoding failure is non-fatal
      }
    },
    [onAddressResolved]
  );

  const handleMapClickCoordinates = useCallback(
    (coords) => {
      if (!isValidCoordinates(coords?.lat, coords?.lng)) return;
      if (pickerMode && onPickCoordinates) {
        onPickCoordinates(coords);
        resolveAndNotifyAddress(coords);
        return;
      }
      if (!pickerMode && pinMode) {
        setPinMode(false);
        setLocationNotice('');
        panToCoords(coords, Math.max(latestZoomRef.current, 13));
        if (onUpdateUserLocation) onUpdateUserLocation(coords);
        resolveAndNotifyAddress(coords);
      }
    },
    [pickerMode, pinMode, onPickCoordinates, onUpdateUserLocation, panToCoords, resolveAndNotifyAddress]
  );

  const latestPropsRef = useRef({
    pickerMode,
    pinMode,
    onPickCoordinates,
    onSelectWorkshop,
    onUpdateUserLocation,
    handleMapClickCoordinates,
    resolveAndNotifyAddress,
  });
  latestPropsRef.current = {
    pickerMode,
    pinMode,
    onPickCoordinates,
    onSelectWorkshop,
    onUpdateUserLocation,
    handleMapClickCoordinates,
    resolveAndNotifyAddress,
  };

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setViewportSize({ width: rect.width, height: rect.height });
        }
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(updateSize);
      observer.observe(containerRef.current);
    }
    return () => {
      window.removeEventListener('resize', updateSize);
      observer?.disconnect();
    };
  }, []);

  // Load Google Maps JavaScript API when key is configured
  useEffect(() => {
    if (!apiKey) {
      setMapProvider('fallback');
      setMapErrorReason('');
      return;
    }
    if (hasGoogleMapsAuthFailed()) {
      setMapProvider('fallback');
      setMapErrorReason(
        'Google Maps authentication failed — verify Maps JavaScript API & billing in Google Cloud Console'
      );
      return;
    }

    let isMounted = true;
    setMapProvider('loading');
    setMapErrorReason('');

    const unsubscribeAuth = subscribeGoogleMapsAuthFailure(() => {
      if (!isMounted) return;
      setMapProvider('fallback');
      setMapErrorReason(
        'Google Maps authentication failed — verify Maps JavaScript API & billing in Google Cloud Console'
      );
    });

    loadGoogleMapsApi(apiKey)
      .then(() => {
        if (!isMounted) return;
        if (hasGoogleMapsAuthFailed()) {
          setMapProvider('fallback');
          setMapErrorReason(
            'Google Maps authentication failed — verify Maps JavaScript API & billing in Google Cloud Console'
          );
          return;
        }
        setMapProvider('google');
      })
      .catch(() => {
        if (!isMounted) return;
        setMapProvider('fallback');
        setMapErrorReason('Google Maps could not load — using offline vector map');
      });

    return () => {
      isMounted = false;
      unsubscribeAuth();
    };
  }, [apiKey]);

  // Initialize Google Map instance once script is ready
  useEffect(() => {
    if (mapProvider !== 'google') return;
    const container = googleMapContainerRef.current;
    const googleMaps = typeof window !== 'undefined' ? window.google?.maps : null;
    if (!container || !googleMaps?.Map) return;

    const map = new googleMaps.Map(container, {
      center: latestCenterRef.current,
      zoom: latestZoomRef.current,
      mapTypeId: latestMapTypeRef.current,
      disableDefaultUI: true,
      clickableIcons: false,
      gestureHandling: 'greedy',
    });
    googleMapRef.current = map;

    map.addListener?.('idle', () => {
      const mapCenter = map.getCenter?.();
      if (mapCenter) {
        const nextLat = Number(mapCenter.lat().toFixed(6));
        const nextLng = Number(mapCenter.lng().toFixed(6));
        if (Number.isFinite(nextLat) && Number.isFinite(nextLng)) {
          setCenter({ lat: nextLat, lng: nextLng });
        }
      }
      const nextZoom = map.getZoom?.();
      if (typeof nextZoom === 'number' && Number.isFinite(nextZoom)) {
        setZoom(nextZoom);
      }
    });

    map.addListener?.('click', (event) => {
      if (!event?.latLng) return;
      const coords = {
        lat: Number(event.latLng.lat().toFixed(6)),
        lng: Number(event.latLng.lng().toFixed(6)),
      };
      latestPropsRef.current.handleMapClickCoordinates?.(coords);
    });

    return () => {
      workshopMarkersRef.current.forEach((m) => m.setMap?.(null));
      workshopMarkersRef.current = [];
      if (userMarkerRef.current) {
        userMarkerRef.current.setMap?.(null);
        userMarkerRef.current = null;
      }
      if (radiusCircleRef.current) {
        radiusCircleRef.current.setMap?.(null);
        radiusCircleRef.current = null;
      }
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.setMap?.(null);
        pickerMarkerRef.current = null;
      }
      googleMaps.event?.clearInstanceListeners?.(map);
      googleMapRef.current = null;
    };
  }, [mapProvider]);

  // Sync mapTypeId changes
  useEffect(() => {
    if (mapProvider === 'google' && googleMapRef.current) {
      googleMapRef.current.setMapTypeId?.(mapTypeId);
    }
  }, [mapProvider, mapTypeId]);

  // Sync external pickerCoords changes
  useEffect(() => {
    if (!pickerMode) return;
    if (!isValidCoordinates(pickerCoords?.lat, pickerCoords?.lng)) return;
    const lat = Number(pickerCoords.lat);
    const lng = Number(pickerCoords.lng);
    if (
      Math.abs(lat - latestCenterRef.current.lat) > 0.00001 ||
      Math.abs(lng - latestCenterRef.current.lng) > 0.00001
    ) {
      panToCoords({ lat, lng });
    }
  }, [pickerMode, pickerCoords?.lat, pickerCoords?.lng, panToCoords]);

  // Sync external userLocation changes after mount (e.g., async GPS/IP geolocation or search)
  useEffect(() => {
    if (pickerMode) return;
    if (!isValidCoordinates(userLocation?.lat, userLocation?.lng)) return;
    const lat = Number(userLocation.lat);
    const lng = Number(userLocation.lng);
    const prev = prevUserLocRef.current;
    if (
      !prev ||
      Math.abs(lat - prev.lat) > 0.00001 ||
      Math.abs(lng - prev.lng) > 0.00001
    ) {
      prevUserLocRef.current = { lat, lng };
      panToCoords({ lat, lng }, Math.max(latestZoomRef.current, 12));
    }
  }, [pickerMode, userLocation?.lat, userLocation?.lng, panToCoords]);

  // Pan to newly selected workshop ONLY when user switches selectedWorkshopId (never on workshops array refresh)
  useEffect(() => {
    const prevId = prevSelectedWorkshopIdRef.current;
    prevSelectedWorkshopIdRef.current = selectedWorkshopId;

    if (pickerMode || !selectedWorkshopId || prevId === selectedWorkshopId) {
      return;
    }

    // Keep centered on customer's real location when initial default hub auto-selects
    if (!prevId && prevUserLocRef.current) {
      return;
    }

    const target = workshopsRef.current.find(
      (w) => String(w._id) === String(selectedWorkshopId)
    );
    if (
      target &&
      Number.isFinite(target.latitude) &&
      Number.isFinite(target.longitude)
    ) {
      panToCoords({ lat: target.latitude, lng: target.longitude });
    }
  }, [selectedWorkshopId, pickerMode, panToCoords]);

  // Sync workshop markers on Google Map (hidden in pickerMode so stale pins never overlap)
  useEffect(() => {
    if (mapProvider !== 'google' || !googleMapRef.current) return;
    const googleMaps = window.google?.maps;
    if (!googleMaps?.Marker) return;

    workshopMarkersRef.current.forEach((m) => m.setMap?.(null));
    workshopMarkersRef.current = [];

    if (pickerMode) return;

    workshops.forEach((workshop) => {
      if (!Number.isFinite(workshop.latitude) || !Number.isFinite(workshop.longitude)) {
        return;
      }
      const isSelected = String(workshop._id) === String(selectedWorkshopId);
      const marker = new googleMaps.Marker({
        map: googleMapRef.current,
        position: { lat: workshop.latitude, lng: workshop.longitude },
        title: workshop.workshopName,
        icon: buildWorkshopMarkerIcon(googleMaps, workshop, isSelected),
        zIndex: isSelected ? 1000 : 100,
      });
      marker.addListener?.('click', () => {
        latestPropsRef.current.onSelectWorkshop?.(workshop._id);
      });
      workshopMarkersRef.current.push(marker);
    });
  }, [mapProvider, workshops, selectedWorkshopId, pickerMode]);

  // Sync user location marker and radius circle on Google Map
  useEffect(() => {
    if (mapProvider !== 'google' || !googleMapRef.current) return;
    const googleMaps = window.google?.maps;
    if (!googleMaps) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.setMap?.(null);
      userMarkerRef.current = null;
    }
    if (radiusCircleRef.current) {
      radiusCircleRef.current.setMap?.(null);
      radiusCircleRef.current = null;
    }

    if (!isValidCoordinates(userLocation?.lat, userLocation?.lng)) return;
    const lat = Number(userLocation.lat);
    const lng = Number(userLocation.lng);

    if (googleMaps.Marker) {
      userMarkerRef.current = new googleMaps.Marker({
        map: googleMapRef.current,
        position: { lat, lng },
        title: 'Your Location',
        icon: buildUserLocationIcon(googleMaps),
        clickable: false,
        zIndex: 500,
      });
    }

    if (!pickerMode && radiusKm > 0 && googleMaps.Circle) {
      radiusCircleRef.current = new googleMaps.Circle({
        map: googleMapRef.current,
        center: { lat, lng },
        radius: radiusKm * 1000,
        strokeColor: '#3B82F6',
        strokeOpacity: 0.7,
        strokeWeight: 2,
        fillColor: '#3B82F6',
        fillOpacity: 0.08,
        clickable: false,
      });
    }
  }, [mapProvider, userLocation?.lat, userLocation?.lng, radiusKm, pickerMode]);

  // Sync draggable picker marker on Google Map
  useEffect(() => {
    if (mapProvider !== 'google' || !googleMapRef.current) return;
    const googleMaps = window.google?.maps;
    if (!googleMaps?.Marker) return;

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.setMap?.(null);
      pickerMarkerRef.current = null;
    }

    if (!pickerMode) return;
    if (!isValidCoordinates(pickerCoords?.lat, pickerCoords?.lng)) return;
    const lat = Number(pickerCoords.lat);
    const lng = Number(pickerCoords.lng);

    const marker = new googleMaps.Marker({
      map: googleMapRef.current,
      position: { lat, lng },
      draggable: true,
      icon: buildPickerPinIcon(googleMaps, lat, lng),
      title: 'Selected Hub Coordinates',
      zIndex: 1100,
    });

    marker.addListener?.('dragend', (event) => {
      if (event?.latLng && latestPropsRef.current.onPickCoordinates) {
        const coords = {
          lat: Number(event.latLng.lat().toFixed(6)),
          lng: Number(event.latLng.lng().toFixed(6)),
        };
        latestPropsRef.current.onPickCoordinates(coords);
        latestPropsRef.current.resolveAndNotifyAddress?.(coords);
      }
    });

    pickerMarkerRef.current = marker;
  }, [mapProvider, pickerMode, pickerCoords?.lat, pickerCoords?.lng]);

  const latLngToContainerXY = useCallback(
    (lat, lng) => {
      const centerWorldX = lngToWorldX(center.lng, zoom);
      const centerWorldY = latToWorldY(center.lat, zoom);
      const pointWorldX = lngToWorldX(lng, zoom);
      const pointWorldY = latToWorldY(lat, zoom);
      return {
        x: viewportSize.width / 2 + (pointWorldX - centerWorldX),
        y: viewportSize.height / 2 + (pointWorldY - centerWorldY),
      };
    },
    [center.lat, center.lng, zoom, viewportSize.width, viewportSize.height]
  );

  const containerXYToLatLng = useCallback(
    (x, y) => {
      const centerWorldX = lngToWorldX(center.lng, zoom);
      const centerWorldY = latToWorldY(center.lat, zoom);
      const targetWorldX = centerWorldX + (x - viewportSize.width / 2);
      const targetWorldY = centerWorldY + (y - viewportSize.height / 2);
      return {
        lat: Number(worldYToLat(targetWorldY, zoom).toFixed(6)),
        lng: Number(worldXToLng(targetWorldX, zoom).toFixed(6)),
      };
    },
    [center.lat, center.lng, zoom, viewportSize.width, viewportSize.height]
  );

  const startDrag = (clientX, clientY) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: clientX,
      y: clientY,
      startWorldX: lngToWorldX(center.lng, zoom),
      startWorldY: latToWorldY(center.lat, zoom),
      moved: false,
    };
  };

  const moveDrag = (clientX, clientY) => {
    if (!isDragging) return;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStartRef.current.moved = true;
    }
    const newWorldX = dragStartRef.current.startWorldX - dx;
    const newWorldY = dragStartRef.current.startWorldY - dy;
    setCenter({
      lat: Math.max(-80, Math.min(80, worldYToLat(newWorldY, zoom))),
      lng: Math.max(-179.9, Math.min(179.9, worldXToLng(newWorldX, zoom))),
    });
  };

  const endDrag = (clientX, clientY) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (
      !dragStartRef.current.moved &&
      (pickerMode || pinMode) &&
      containerRef.current &&
      clientX !== undefined &&
      clientY !== undefined
    ) {
      const rect = containerRef.current.getBoundingClientRect();
      const coords = containerXYToLatLng(clientX - rect.left, clientY - rect.top);
      handleMapClickCoordinates(coords);
    }
  };

  const handleLocateMe = async () => {
    setLocating(true);
    setLocationNotice('');
    try {
      const result = await detectCurrentLocation();
      const coords = { lat: result.lat, lng: result.lng };
      panToCoords(coords, 14);
      setResolvedAddress(result.address || result.city || '');
      if (result.source === 'ip') {
        setLocationNotice(
          'Approximate location detected via network — search your exact address or click "Pin Location" to refine.'
        );
      }
      if (onUpdateUserLocation) onUpdateUserLocation(coords);
      if (onAddressResolved) onAddressResolved(result);
      if (pickerMode && onPickCoordinates) onPickCoordinates(coords);
    } catch (err) {
      setLocationNotice(
        err?.message ||
          'Unable to detect your location. Search your address below or click the map to pin it.'
      );
    } finally {
      setLocating(false);
    }
  };

  const applySearchResult = (item) => {
    const coords = { lat: Number(item.lat), lng: Number(item.lng) };
    if (!isValidCoordinates(coords.lat, coords.lng)) return;
    const formatted = item.formattedAddress || item.displayName || '';
    panToCoords(coords, 14);
    setResolvedAddress(formatted);
    setSearchResults([]);
    setSearchNotice('');
    setLocationNotice('');
    if (pickerMode && onPickCoordinates) {
      onPickCoordinates(coords);
    } else if (!pickerMode && onUpdateUserLocation) {
      onUpdateUserLocation(coords);
    }
    if (onAddressResolved) {
      onAddressResolved({
        ...item,
        lat: coords.lat,
        lng: coords.lng,
        address: formatted,
      });
    }
  };

  const handleAddressSearch = async (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchNotice('Enter at least 2 characters or a lat, lng pair.');
      return;
    }
    setSearchingAddress(true);
    setSearchNotice('');
    setSearchResults([]);
    try {
      const results = await searchAddresses(trimmed);
      if (results.length === 0) {
        setSearchNotice('No matching address found — try adding city/country or lat, lng.');
      } else if (results.length === 1) {
        applySearchResult(results[0]);
      } else {
        setSearchResults(results);
      }
    } catch {
      setSearchNotice('Address lookup failed. Please try again.');
    } finally {
      setSearchingAddress(false);
    }
  };

  const handleZoomChange = (delta) => {
    const minZoom = mapProvider === 'google' ? 4 : 9;
    const maxZoom = mapProvider === 'google' ? 18 : 16;
    const nextZoom = Math.min(maxZoom, Math.max(minZoom, zoom + delta));
    setZoom(nextZoom);
    if (mapProvider === 'google' && googleMapRef.current) {
      googleMapRef.current.setZoom?.(nextZoom);
    }
  };

  const selectedWorkshop = workshops.find(
    (w) => String(w._id) === String(selectedWorkshopId)
  );

  const getRadiusPixels = () => {
    if (!radiusKm || radiusKm <= 0) return null;
    const metersPerPixel =
      (156543.03392 * Math.cos((center.lat * Math.PI) / 180)) / Math.pow(2, zoom);
    return (radiusKm * 1000) / metersPerPixel;
  };

  const userPoint = isValidCoordinates(userLocation?.lat, userLocation?.lng)
    ? latLngToContainerXY(Number(userLocation.lat), Number(userLocation.lng))
    : null;
  const radiusPx = getRadiusPixels();
  const pickerPoint =
    pickerMode && isValidCoordinates(pickerCoords?.lat, pickerCoords?.lng)
      ? latLngToContainerXY(Number(pickerCoords.lat), Number(pickerCoords.lng))
      : null;

  const centerWorldX = lngToWorldX(center.lng, zoom);
  const centerWorldY = latToWorldY(center.lat, zoom);
  const gridOffsetX = -(centerWorldX % 64);
  const gridOffsetY = -(centerWorldY % 64);

  const isNearNYC =
    Math.abs(center.lat - 40.74) < 1 && Math.abs(center.lng + 73.99) < 1;

  // Stylized Hudson & East River polygons in geographic coordinates (fallback map near NYC)
  const hudsonRiverPts = isNearNYC
    ? [
        [40.79, -74.005],
        [40.75, -74.012],
        [40.71, -74.022],
        [40.68, -74.028],
        [40.68, -74.04],
        [40.71, -74.032],
        [40.75, -74.023],
        [40.79, -74.016],
      ]
        .map(([la, ln]) => {
          const p = latLngToContainerXY(la, ln);
          return `${p.x},${p.y}`;
        })
        .join(' ')
    : '';

  const eastRiverPts = isNearNYC
    ? [
        [40.78, -73.94],
        [40.745, -73.963],
        [40.712, -73.972],
        [40.695, -74.002],
        [40.695, -73.99],
        [40.714, -73.962],
        [40.745, -73.952],
        [40.78, -73.928],
      ]
        .map(([la, ln]) => {
          const p = latLngToContainerXY(la, ln);
          return `${p.x},${p.y}`;
        })
        .join(' ')
    : '';

  const statusBadge =
    mapProvider === 'google'
      ? {
          label: 'Google Maps Live',
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        }
      : mapProvider === 'loading'
      ? {
          label: 'Loading Map...',
          className: 'bg-blue-50 text-blue-700 border-blue-200',
        }
      : mapErrorReason
      ? {
          label: 'Fallback Map',
          className: 'bg-amber-50 text-amber-700 border-amber-200',
        }
      : {
          label: 'Vector Map',
          className: 'bg-slate-100 text-slate-600 border-slate-200',
        };

  return (
    <div className="relative z-0 isolate rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-card">
      {/* Top Map Control Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 leading-tight truncate">
                {pickerMode
                  ? 'Click Map to Set Hub Coordinates'
                  : 'Interactive Mobility & Repair Hub Map'}
              </span>
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
              <span className="font-mono">
                {center.lat.toFixed(4)}°, {center.lng.toFixed(4)}° • Zoom {zoom}x
              </span>
              {resolvedAddress && (
                <span
                  data-testid="map-resolved-address"
                  className="text-slate-600 font-medium truncate max-w-[260px]"
                  title={resolvedAddress}
                >
                  • {resolvedAddress}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!pickerMode && onRadiusChange && (
            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-xs">
              <Compass className="w-3.5 h-3.5 text-slate-500 mx-1.5" />
              {[5, 15, 30, 0].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRadiusChange(r)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    Number(radiusKm) === r
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r === 0 ? 'All' : `${r} km`}
                </button>
              ))}
            </div>
          )}

          {mapProvider === 'google' && (
            <button
              type="button"
              onClick={() =>
                setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors"
              title="Toggle Map / Satellite View"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{mapTypeId === 'roadmap' ? 'Satellite' : 'Map'}</span>
            </button>
          )}

          {!pickerMode && (
            <button
              type="button"
              onClick={() => setPinMode((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                pinMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title="Click on map to set your exact location"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{pinMode ? 'Click Map...' : 'Pin Location'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{locating ? 'Locating...' : 'My Location'}</span>
          </button>
        </div>
      </div>

      {/* Address & Coordinate Search Bar */}
      <div className="bg-slate-50/90 border-b border-slate-200 px-4 py-2 relative">
        <form onSubmit={handleAddressSearch} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchNotice('');
              }}
              placeholder="Search address, city, or paste lat, lng (e.g. Model Town Lahore or 31.4805, 74.3239)..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-white border border-slate-200 focus:border-blue-600 text-xs text-slate-900 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setSearchNotice('');
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searchingAddress}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors shrink-0"
          >
            {searchingAddress ? 'Finding...' : 'Find'}
          </button>
        </form>

        {searchNotice && (
          <p className="mt-1.5 text-[11px] text-amber-700 font-medium">{searchNotice}</p>
        )}

        {searchResults.length > 0 && (
          <div className="mt-1.5 rounded-xl bg-white border border-slate-200 shadow-floating divide-y divide-slate-100 max-h-44 overflow-y-auto z-40 relative">
            {searchResults.map((item, idx) => (
              <button
                key={`${item.lat}-${item.lng}-${idx}`}
                type="button"
                onClick={() => applySearchResult(item)}
                className="w-full px-3 py-2 text-left hover:bg-blue-50 flex items-start justify-between gap-2 text-xs transition-colors"
              >
                <span className="text-slate-800 font-medium">
                  {item.formattedAddress || item.displayName}
                </span>
                <span className="font-mono text-[10px] text-slate-400 shrink-0">
                  {Number(item.lat).toFixed(4)}, {Number(item.lng).toFixed(4)}
                </span>
              </button>
            ))}
          </div>
        )}

        {locationNotice && (
          <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium flex items-center justify-between gap-2">
            <span>{locationNotice}</span>
            <button
              type="button"
              onClick={() => setLocationNotice('')}
              className="text-amber-600 hover:text-amber-900 shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Interactive Map Viewport */}
      <div
        ref={containerRef}
        className={`relative w-full ${
          pickerMode ? 'h-[360px]' : 'h-[440px] sm:h-[500px]'
        } select-none overflow-hidden bg-slate-100/80`}
      >
        {mapProvider !== 'fallback' ? (
          <>
            {/* Empty container owned exclusively by Google Maps */}
            <div
              ref={googleMapContainerRef}
              data-testid="google-map-canvas"
              className="absolute inset-0 w-full h-full"
            />
            {mapProvider === 'loading' && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/85 backdrop-blur-[1px]">
                <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-semibold text-slate-600 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-blue-600 animate-pulse" />
                  <span>Loading Google Maps...</span>
                </div>
              </div>
            )}
          </>
        ) : (
          /* Fallback Interactive Cartographic Canvas (Mouse + Touch Panning) */
          <div
            data-testid="fallback-vector-canvas"
            onMouseDown={(e) => {
              if (e.button === 0) startDrag(e.clientX, e.clientY);
            }}
            onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
            onMouseUp={(e) => endDrag(e.clientX, e.clientY)}
            onMouseLeave={() => setIsDragging(false)}
            onTouchStart={(e) => {
              if (e.touches[0]) startDrag(e.touches[0].clientX, e.touches[0].clientY);
            }}
            onTouchMove={(e) => {
              if (e.touches[0]) moveDrag(e.touches[0].clientX, e.touches[0].clientY);
            }}
            onTouchEnd={(e) => {
              const t = e.changedTouches?.[0];
              endDrag(t?.clientX, t?.clientY);
            }}
            className={`absolute inset-0 w-full h-full touch-none ${
              pickerMode || pinMode
                ? 'cursor-crosshair'
                : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <pattern
                  id="hub-street-grid"
                  width="64"
                  height="64"
                  patternUnits="userSpaceOnUse"
                  patternTransform={`translate(${gridOffsetX}, ${gridOffsetY})`}
                >
                  <path
                    d="M 64 0 L 0 0 0 64"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <path
                    d="M 32 0 L 32 64 M 0 32 L 64 32"
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              <rect width="100%" height="100%" fill="url(#hub-street-grid)" />
              {hudsonRiverPts && (
                <polygon points={hudsonRiverPts} fill="#DBEAFE" opacity="0.7" />
              )}
              {eastRiverPts && (
                <polygon points={eastRiverPts} fill="#DBEAFE" opacity="0.7" />
              )}

              {!pickerMode && workshops.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#93C5FD"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  points={workshops
                    .map((w) => {
                      const pt = latLngToContainerXY(w.latitude, w.longitude);
                      return `${pt.x},${pt.y}`;
                    })
                    .join(' ')}
                />
              )}
            </svg>

            {/* District Labels (only when viewing NYC metro region) */}
            {isNearNYC &&
              VECTOR_DISTRICTS.map((dist) => {
                const pt = latLngToContainerXY(dist.lat, dist.lng);
                if (
                  pt.x < -50 ||
                  pt.x > viewportSize.width + 50 ||
                  pt.y < -20 ||
                  pt.y > viewportSize.height + 20
                ) {
                  return null;
                }
                return (
                  <div
                    key={dist.name}
                    style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none text-[10px] font-bold tracking-widest text-slate-400/90 uppercase whitespace-nowrap"
                  >
                    {dist.name}
                  </div>
                );
              })}

            {/* Spatial Radius Circle */}
            {!pickerMode && userPoint && radiusPx && radiusPx > 10 && (
              <div
                style={{
                  left: `${userPoint.x - radiusPx}px`,
                  top: `${userPoint.y - radiusPx}px`,
                  width: `${radiusPx * 2}px`,
                  height: `${radiusPx * 2}px`,
                }}
                className="absolute rounded-full border-2 border-dashed border-blue-400/70 bg-blue-500/5 pointer-events-none"
              />
            )}

            {/* User Geolocation Dot */}
            {userPoint && (
              <div
                style={{ left: `${userPoint.x}px`, top: `${userPoint.y}px` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
              >
                <div className="relative flex items-center justify-center">
                  <div className="w-7 h-7 rounded-full bg-blue-500/20 animate-ping absolute" />
                  <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
                  <span className="absolute top-5 whitespace-nowrap px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-semibold shadow">
                    You
                  </span>
                </div>
              </div>
            )}

            {/* Hub Pins (hidden in pickerMode) */}
            {!pickerMode &&
              workshops.map((workshop) => {
                const pos = latLngToContainerXY(workshop.latitude, workshop.longitude);
                if (
                  pos.x < -90 ||
                  pos.x > viewportSize.width + 90 ||
                  pos.y < -90 ||
                  pos.y > viewportSize.height + 90
                ) {
                  return null;
                }
                const isSelected = String(workshop._id) === String(selectedWorkshopId);

                return (
                  <div
                    key={workshop._id}
                    style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
                    className={`absolute -translate-x-1/2 -translate-y-full z-20 transition-transform ${
                      isSelected ? 'scale-105 z-30' : 'hover:scale-105'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onSelectWorkshop) onSelectWorkshop(workshop._id);
                      }}
                      className="flex flex-col items-center focus:outline-none"
                    >
                      <div
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-floating transition-colors ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-700'
                            : 'bg-white text-slate-900 border-slate-300 hover:border-blue-500'
                        }`}
                      >
                        <Wrench
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-blue-100' : 'text-blue-600'
                          }`}
                        />
                        <span className="text-xs font-semibold whitespace-nowrap max-w-[125px] truncate">
                          {workshop.workshopName.split(' ')[0]}{' '}
                          {workshop.workshopName.split(' ')[1] || ''}
                        </span>
                        {workshop.startingDailyRate && (
                          <span
                            className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md ${
                              isSelected
                                ? 'bg-blue-700 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            ${workshop.startingDailyRate}/d
                          </span>
                        )}
                      </div>
                      <div
                        className={`w-2.5 h-2.5 rotate-45 -mt-1 border-r border-b ${
                          isSelected
                            ? 'bg-blue-600 border-blue-700'
                            : 'bg-white border-slate-300'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}

            {/* Picker Pin */}
            {pickerMode && pickerPoint && (
              <div
                style={{ left: `${pickerPoint.x}px`, top: `${pickerPoint.y}px` }}
                className="absolute -translate-x-1/2 -translate-y-full z-30 pointer-events-none"
              >
                <div className="flex flex-col items-center">
                  <div className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-mono text-xs font-semibold shadow-floating flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>
                      {Number(pickerCoords.lat).toFixed(4)},{' '}
                      {Number(pickerCoords.lng).toFixed(4)}
                    </span>
                  </div>
                  <div className="w-2.5 h-2.5 rotate-45 -mt-1 bg-blue-600" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Fallback Reason Notice */}
        {mapProvider === 'fallback' && mapErrorReason && (
          <div className="absolute top-3 left-3 right-14 sm:right-auto sm:max-w-md z-20 pointer-events-none">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50/95 border border-amber-200 text-amber-800 text-[11px] font-medium shadow-sm">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span>{mapErrorReason}</span>
            </div>
          </div>
        )}

        {/* Zoom Buttons */}
        <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleZoomChange(1);
            }}
            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 flex items-center justify-center shadow-sm"
            title="Zoom In"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleZoomChange(-1);
            }}
            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 flex items-center justify-center shadow-sm"
            title="Zoom Out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {/* Rich Visual Hub Inspector Overlay Card */}
        {!pickerMode && selectedWorkshop && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[370px] z-30 bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl overflow-hidden shadow-floating"
          >
            <div className="flex items-stretch">
              <div className="w-24 sm:w-28 shrink-0 relative bg-slate-900">
                <img
                  src={selectedWorkshop.image || '/images/workshop-apex.jpg'}
                  alt={selectedWorkshop.workshopName}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 left-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-bold">
                  <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                  <span>{selectedWorkshop.rating}</span>
                </div>
              </div>

              <div className="p-3 flex-1 min-w-0 space-y-2">
                <div>
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-blue-600 uppercase tracking-wide">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span className="truncate">{selectedWorkshop.specialty}</span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate mt-0.5">
                    {selectedWorkshop.workshopName}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {selectedWorkshop.address}, {selectedWorkshop.city}
                    {selectedWorkshop.distanceKm !== null &&
                      ` • ${selectedWorkshop.distanceKm} km`}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Car className="w-3 h-3 text-blue-600" />
                    <strong>{selectedWorkshop.availableFleetCount || 0}</strong> cars ready
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    <strong>{(selectedWorkshop.availableSlots || []).length}</strong> bay slots
                  </span>
                </div>

                <div className="flex items-center gap-1.5 pt-0.5">
                  {onViewFleet && (
                    <button
                      type="button"
                      onClick={() => onViewFleet(selectedWorkshop)}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors"
                    >
                      <Car className="w-3 h-3" />
                      <span>Fleet</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onBookWorkshop && onBookWorkshop(selectedWorkshop)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors"
                  >
                    <Calendar className="w-3 h-3" />
                    <span>Book Repair</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Hub Strip */}
      <div className="bg-slate-50 border-t border-slate-200 px-4 py-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-slate-400 shrink-0">
          {pickerMode ? 'Quick Presets:' : 'Hubs:'}
        </span>
        {!pickerMode
          ? workshops.map((w) => {
              const isSelected = String(w._id) === String(selectedWorkshopId);
              return (
                <button
                  key={w._id}
                  type="button"
                  onClick={() => {
                    panToCoords({ lat: w.latitude, lng: w.longitude });
                    if (onSelectWorkshop) onSelectWorkshop(w._id);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs whitespace-nowrap border font-medium transition-colors ${
                    isSelected
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {w.workshopName}
                </button>
              );
            })
          : [
              { label: 'Midtown Manhattan', lat: 40.7589, lng: -73.9934 },
              { label: 'SoHo NYC', lat: 40.7223, lng: -73.9977 },
              { label: 'Williamsburg Brooklyn', lat: 40.7202, lng: -73.9592 },
              { label: 'Downtown Jersey City', lat: 40.7215, lng: -74.0431 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  panToCoords({ lat: preset.lat, lng: preset.lng });
                  if (onPickCoordinates) {
                    onPickCoordinates({ lat: preset.lat, lng: preset.lng });
                  }
                }}
                className="px-3 py-1 rounded-lg text-xs whitespace-nowrap bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium"
              >
                {preset.label}
              </button>
            ))}
      </div>
    </div>
  );
}
