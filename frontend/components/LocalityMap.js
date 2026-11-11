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
} from 'lucide-react';

const TILE_SIZE = 256;

const lngToWorldX = (lng, zoom) => {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  return ((lng + 180) / 360) * scale;
};

const latToWorldY = (lat, zoom) => {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const scale = TILE_SIZE * Math.pow(2, zoom);
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * scale
  );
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

// Reference district landmarks for clean vector cartography labels
const VECTOR_DISTRICTS = [
  { name: 'MIDTOWN WEST', lat: 40.761, lng: -73.991 },
  { name: 'CHELSEA', lat: 40.7465, lng: -74.0014 },
  { name: 'SOHO / TRIBECA', lat: 40.7233, lng: -74.003 },
  { name: 'LOWER MANHATTAN', lat: 40.7075, lng: -74.0113 },
  { name: 'WILLIAMSBURG', lat: 40.7181, lng: -73.9571 },
  { name: 'LONG ISLAND CITY', lat: 40.7447, lng: -73.9485 },
  { name: 'DOWNTOWN JERSEY CITY', lat: 40.7215, lng: -74.0431 },
  { name: 'HOBOKEN', lat: 40.744, lng: -74.0324 },
];

export default function LocalityMap({
  workshops = [],
  selectedWorkshopId,
  onSelectWorkshop,
  onBookWorkshop,
  userLocation,
  onUpdateUserLocation,
  radiusKm,
  onRadiusChange,
  pickerMode = false,
  pickerCoords = null,
  onPickCoordinates = null,
}) {
  const containerRef = useRef(null);
  const [viewportSize, setViewportSize] = useState({ width: 800, height: 460 });
  const [zoom, setZoom] = useState(12);
  const [center, setCenter] = useState({
    lat: userLocation?.lat || 40.738,
    lng: userLocation?.lng || -73.992,
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({
    x: 0,
    y: 0,
    startWorldX: 0,
    startWorldY: 0,
    moved: false,
  });
  const [locating, setLocating] = useState(false);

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
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (pickerMode && pickerCoords?.lat && pickerCoords?.lng) {
      setCenter({
        lat: Number(pickerCoords.lat),
        lng: Number(pickerCoords.lng),
      });
    }
  }, [pickerMode, pickerCoords?.lat, pickerCoords?.lng]);

  useEffect(() => {
    if (!pickerMode && selectedWorkshopId) {
      const target = workshops.find(
        (w) => String(w._id) === String(selectedWorkshopId)
      );
      if (
        target &&
        Number.isFinite(target.latitude) &&
        Number.isFinite(target.longitude)
      ) {
        setCenter({ lat: target.latitude, lng: target.longitude });
      }
    }
  }, [selectedWorkshopId, pickerMode, workshops]);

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

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startWorldX: lngToWorldX(center.lng, zoom),
      startWorldY: latToWorldY(center.lat, zoom),
      moved: false,
    };
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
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

  const handleMouseUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (
      !dragStartRef.current.moved &&
      pickerMode &&
      onPickCoordinates &&
      containerRef.current
    ) {
      const rect = containerRef.current.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const coords = containerXYToLatLng(clickX, clickY);
      onPickCoordinates(coords);
    }
  };

  const handleLocateMe = () => {
    setLocating(true);
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
          };
          setCenter(coords);
          setZoom(13);
          if (onUpdateUserLocation) onUpdateUserLocation(coords);
          if (pickerMode && onPickCoordinates) onPickCoordinates(coords);
          setLocating(false);
        },
        () => {
          const fallback = { lat: 40.742, lng: -73.988 };
          setCenter(fallback);
          setZoom(12);
          if (onUpdateUserLocation) onUpdateUserLocation(fallback);
          setLocating(false);
        },
        { timeout: 5000 }
      );
    } else {
      const fallback = { lat: 40.742, lng: -73.988 };
      setCenter(fallback);
      if (onUpdateUserLocation) onUpdateUserLocation(fallback);
      setLocating(false);
    }
  };

  const selectedWorkshop = workshops.find(
    (w) => String(w._id) === String(selectedWorkshopId)
  );

  const getRadiusPixels = () => {
    if (!radiusKm || radiusKm <= 0) return null;
    const metersPerPixel =
      (156543.03392 * Math.cos((center.lat * Math.PI) / 180)) /
      Math.pow(2, zoom);
    return (radiusKm * 1000) / metersPerPixel;
  };

  const userPoint = userLocation
    ? latLngToContainerXY(userLocation.lat, userLocation.lng)
    : null;
  const radiusPx = getRadiusPixels();
  const pickerPoint =
    pickerMode && pickerCoords
      ? latLngToContainerXY(Number(pickerCoords.lat), Number(pickerCoords.lng))
      : null;

  // Compute dynamic vector grid offset so panning feels responsive
  const centerWorldX = lngToWorldX(center.lng, zoom);
  const centerWorldY = latToWorldY(center.lat, zoom);
  const gridOffsetX = -(centerWorldX % 64);
  const gridOffsetY = -(centerWorldY % 64);

  return (
    <div className="rounded-lg overflow-hidden border border-zinc-200 bg-white">
      {/* Top Map Control Bar */}
      <div className="bg-white border-b border-zinc-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-zinc-700" />
          <span className="text-xs font-semibold text-zinc-800">
            {pickerMode
              ? 'Workshop Location Picker (Click map to place pin)'
              : 'Workshop Locality Map'}
          </span>
          <span className="hidden sm:inline-block text-[11px] font-mono text-zinc-400">
            {center.lat.toFixed(4)}°, {center.lng.toFixed(4)}°
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!pickerMode && onRadiusChange && (
            <div className="flex items-center gap-1 bg-zinc-50 border border-zinc-200 rounded-md px-2 py-1 text-xs">
              <Compass className="w-3.5 h-3.5 text-zinc-500 mr-1" />
              {[5, 15, 30, 0].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRadiusChange(r)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                    Number(radiusKm) === r
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {r === 0 ? 'All' : `${r} km`}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 text-xs font-medium transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 text-zinc-600" />
            <span>{locating ? 'Locating...' : 'My Location'}</span>
          </button>
        </div>
      </div>

      {/* Pure Vector SVG Cartographic Map Canvas (Zero Images) */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => setIsDragging(false)}
        className={`relative w-full ${
          pickerMode
            ? 'h-[360px] cursor-crosshair'
            : 'h-[460px] cursor-grab active:cursor-grabbing'
        } select-none overflow-hidden bg-zinc-50`}
      >
        {/* Vector Street & Coordinate Grid SVG */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="minor-street-grid"
              width="64"
              height="64"
              patternUnits="userSpaceOnUse"
              patternTransform={`translate(${gridOffsetX}, ${gridOffsetY})`}
            >
              <path
                d="M 64 0 L 0 0 0 64"
                fill="none"
                stroke="#E4E4E7"
                strokeWidth="1"
              />
              <path
                d="M 32 0 L 32 64 M 0 32 L 64 32"
                fill="none"
                stroke="#F4F4F5"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          <rect width="100%" height="100%" fill="url(#minor-street-grid)" />

          {/* Vector Arterial Roads connecting workshops */}
          {workshops.length > 1 && (
            <polyline
              fill="none"
              stroke="#D4D4D8"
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

        {/* Subtle Vector District Reference Labels */}
        {VECTOR_DISTRICTS.map((dist) => {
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
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none text-[10px] font-mono tracking-widest text-zinc-400/80 uppercase whitespace-nowrap"
            >
              {dist.name}
            </div>
          );
        })}

        {/* Spatial Radius Circle around User Location */}
        {!pickerMode && userPoint && radiusPx && radiusPx > 10 && (
          <div
            style={{
              left: `${userPoint.x - radiusPx}px`,
              top: `${userPoint.y - radiusPx}px`,
              width: `${radiusPx * 2}px`,
              height: `${radiusPx * 2}px`,
            }}
            className="absolute rounded-full border border-dashed border-zinc-400 bg-zinc-200/20 pointer-events-none"
          />
        )}

        {/* User Geolocation Marker */}
        {userPoint && (
          <div
            style={{
              left: `${userPoint.x}px`,
              top: `${userPoint.y}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
          >
            <div className="relative flex items-center justify-center">
              <div className="w-3.5 h-3.5 rounded-full bg-zinc-800 border-2 border-white shadow" />
              <span className="absolute top-4 whitespace-nowrap px-1.5 py-0.5 rounded bg-white border border-zinc-300 text-[10px] font-medium text-zinc-600 shadow-subtle">
                You
              </span>
            </div>
          </div>
        )}

        {/* Workshop Pins */}
        {workshops.map((workshop) => {
          const pos = latLngToContainerXY(
            workshop.latitude,
            workshop.longitude
          );
          if (
            pos.x < -80 ||
            pos.x > viewportSize.width + 80 ||
            pos.y < -80 ||
            pos.y > viewportSize.height + 80
          ) {
            return null;
          }
          const isSelected =
            String(workshop._id) === String(selectedWorkshopId);

          return (
            <div
              key={workshop._id}
              style={{
                left: `${pos.x}px`,
                top: `${pos.y}px`,
              }}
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
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border shadow-floating transition-colors ${
                    isSelected
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-800 border-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  <Wrench
                    className={`w-3.5 h-3.5 ${
                      isSelected ? 'text-white' : 'text-zinc-600'
                    }`}
                  />
                  <span className="text-xs font-medium whitespace-nowrap max-w-[130px] truncate">
                    {workshop.workshopName.split(' ')[0]}{' '}
                    {workshop.workshopName.split(' ')[1] || ''}
                  </span>
                  <span
                    className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-zinc-700 text-zinc-100'
                        : 'bg-zinc-100 text-zinc-700'
                    }`}
                  >
                    ${Number(workshop.startingPrice || 59.99).toFixed(0)}+
                  </span>
                </div>
                <div
                  className={`w-2.5 h-2.5 rotate-45 -mt-1 border-r border-b ${
                    isSelected
                      ? 'bg-zinc-900 border-zinc-900'
                      : 'bg-white border-zinc-300'
                  }`}
                />
              </button>
            </div>
          );
        })}

        {/* Business Owner Coordinate Picker Pin */}
        {pickerMode && pickerPoint && (
          <div
            style={{
              left: `${pickerPoint.x}px`,
              top: `${pickerPoint.y}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-full z-30 pointer-events-none"
          >
            <div className="flex flex-col items-center">
              <div className="px-2.5 py-1 rounded-md bg-zinc-900 text-white font-mono text-xs font-medium shadow-floating flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" />
                <span>
                  {Number(pickerCoords.lat).toFixed(4)},{' '}
                  {Number(pickerCoords.lng).toFixed(4)}
                </span>
              </div>
              <div className="w-2.5 h-2.5 rotate-45 -mt-1 bg-zinc-900" />
            </div>
          </div>
        )}

        {/* Map Zoom Controls */}
        <div className="absolute top-3 right-3 z-20 flex flex-col gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((z) => Math.min(16, z + 1));
            }}
            className="w-8 h-8 rounded-md bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-700 flex items-center justify-center shadow-subtle"
            title="Zoom In"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((z) => Math.max(9, z - 1));
            }}
            className="w-8 h-8 rounded-md bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-700 flex items-center justify-center shadow-subtle"
            title="Zoom Out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {/* Selected Workshop Inspector Card */}
        {!pickerMode && selectedWorkshop && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 right-3 md:left-auto md:right-3 md:w-[360px] z-30 bg-white border border-zinc-200 rounded-lg p-4 shadow-floating"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] text-zinc-500 font-medium">
                  {selectedWorkshop.specialty}
                  {selectedWorkshop.distanceKm !== null &&
                    selectedWorkshop.distanceKm !== undefined &&
                    ` • ${selectedWorkshop.distanceKm} km`}
                </span>
                <h3 className="text-sm font-semibold text-zinc-900 mt-0.5">
                  {selectedWorkshop.workshopName}
                </h3>
                <p className="text-xs text-zinc-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>
                    {selectedWorkshop.address}, {selectedWorkshop.city}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-1 bg-zinc-50 px-2 py-1 rounded border border-zinc-200 shrink-0">
                <Star className="w-3 h-3 text-zinc-700 fill-zinc-700" />
                <span className="text-xs font-semibold text-zinc-800">
                  {selectedWorkshop.rating}
                </span>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-zinc-100 space-y-1">
              {(selectedWorkshop.catalog || []).slice(0, 2).map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between text-xs py-1 text-zinc-600"
                >
                  <span className="truncate pr-2">{item.name}</span>
                  <span className="font-mono font-medium text-zinc-900 shrink-0">
                    ${Number(item.price).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
                <span>
                  {(selectedWorkshop.availableSlots || []).length} slots available
                </span>
              </div>
              <button
                type="button"
                onClick={() => onBookWorkshop && onBookWorkshop(selectedWorkshop)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Book Service</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Workshop Quick-Select Strip */}
      <div className="bg-white border-t border-zinc-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
        <span className="text-[11px] font-medium text-zinc-400 shrink-0">
          {pickerMode ? 'Presets:' : 'Locations:'}
        </span>
        {!pickerMode ? (
          workshops.map((w) => {
            const isSelected = String(w._id) === String(selectedWorkshopId);
            return (
              <button
                key={w._id}
                type="button"
                onClick={() => {
                  setCenter({ lat: w.latitude, lng: w.longitude });
                  if (onSelectWorkshop) onSelectWorkshop(w._id);
                }}
                className={`px-2.5 py-1 rounded text-xs whitespace-nowrap border transition-colors ${
                  isSelected
                    ? 'bg-zinc-900 border-zinc-900 text-white font-medium'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {w.workshopName}
              </button>
            );
          })
        ) : (
          [
            { label: 'Midtown Manhattan', lat: 40.7589, lng: -73.9934 },
            { label: 'SoHo NYC', lat: 40.7223, lng: -73.9977 },
            { label: 'Williamsburg Brooklyn', lat: 40.7202, lng: -73.9592 },
            { label: 'Downtown Jersey City', lat: 40.7215, lng: -74.0431 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setCenter({ lat: preset.lat, lng: preset.lng });
                if (onPickCoordinates) {
                  onPickCoordinates({ lat: preset.lat, lng: preset.lng });
                }
              }}
              className="px-2.5 py-1 rounded text-xs whitespace-nowrap bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-600"
            >
              {preset.label}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
