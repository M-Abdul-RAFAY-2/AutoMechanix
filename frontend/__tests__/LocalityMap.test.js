import React from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import LocalityMap from '../components/LocalityMap';
import { resetGoogleMapsLoaderForTests } from '../components/googleMapsLoader';

const SAMPLE_WORKSHOPS = [
  {
    _id: 'w-1',
    workshopName: 'Apex Precision Auto',
    specialty: 'Diagnostics & EV',
    address: '410 W 42nd St',
    city: 'New York',
    latitude: 40.7589,
    longitude: -73.9934,
    rating: 4.9,
    startingDailyRate: 85,
    availableFleetCount: 6,
    availableSlots: ['09:00 AM', '11:30 AM'],
    distanceKm: 1.4,
  },
  {
    _id: 'w-2',
    workshopName: 'Hudson Fleet Hub',
    specialty: 'Brakes & Suspension',
    address: '120 Varick St',
    city: 'New York',
    latitude: 40.725,
    longitude: -74.006,
    rating: 4.7,
    startingDailyRate: 70,
    availableFleetCount: 4,
    availableSlots: ['02:00 PM'],
    distanceKm: 3.1,
  },
];

function createGoogleMapsMock() {
  const mapListeners = {};
  const mapInstance = {
    setZoom: jest.fn(),
    panTo: jest.fn(),
    setMapTypeId: jest.fn(),
    getCenter: jest.fn(() => ({ lat: () => 40.738, lng: () => -73.992 })),
    getZoom: jest.fn(() => 12),
    addListener: jest.fn((eventName, handler) => {
      mapListeners[eventName] = handler;
    }),
  };

  const markerInstances = [];
  const circleInstances = [];

  const Map = jest.fn(() => mapInstance);
  const Marker = jest.fn((options) => {
    const listeners = {};
    const marker = {
      options,
      setMap: jest.fn(),
      addListener: jest.fn((eventName, handler) => {
        listeners[eventName] = handler;
      }),
      __trigger: (eventName, payload) => {
        if (listeners[eventName]) listeners[eventName](payload);
      },
    };
    markerInstances.push(marker);
    return marker;
  });
  const Circle = jest.fn((options) => {
    const circle = {
      options,
      setMap: jest.fn(),
    };
    circleInstances.push(circle);
    return circle;
  });
  const Size = jest.fn((width, height) => ({ width, height }));
  const Point = jest.fn((x, y) => ({ x, y }));
  const event = {
    clearInstanceListeners: jest.fn(),
  };

  return {
    googleMaps: { Map, Marker, Circle, Size, Point, event },
    mapInstance,
    mapListeners,
    markerInstances,
    circleInstances,
  };
}

describe('LocalityMap Google Maps & Fallback Integration', () => {
  const originalApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  beforeEach(() => {
    resetGoogleMapsLoaderForTests();
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    delete window.google;
  });

  afterEach(() => {
    resetGoogleMapsLoaderForTests();
    if (originalApiKey === undefined) {
      delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    } else {
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = originalApiKey;
    }
    delete window.google;
    jest.restoreAllMocks();
  });

  it('renders fallback SVG map when API key is unset and supports selecting a workshop', () => {
    const onSelectWorkshop = jest.fn();
    const { rerender } = render(
      <LocalityMap
        workshops={SAMPLE_WORKSHOPS}
        selectedWorkshopId={null}
        onSelectWorkshop={onSelectWorkshop}
      />
    );

    expect(screen.getByText('Vector Map')).toBeInTheDocument();
    const fallbackCanvas = screen.getByTestId('fallback-vector-canvas');
    expect(fallbackCanvas).toBeInTheDocument();
    expect(screen.queryByTestId('google-map-canvas')).not.toBeInTheDocument();

    const pinButton = within(fallbackCanvas).getByRole('button', {
      name: /Apex Precision/i,
    });
    fireEvent.click(pinButton);
    expect(onSelectWorkshop).toHaveBeenCalledWith('w-1');

    rerender(
      <LocalityMap
        workshops={SAMPLE_WORKSHOPS}
        selectedWorkshopId="w-1"
        onSelectWorkshop={onSelectWorkshop}
      />
    );

    expect(screen.getByText('Diagnostics & EV')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Book Repair/i })).toBeInTheDocument();
  });

  it('renders live Google Maps with workshop markers, user dot, radius circle, and zoom controls', async () => {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = 'AIzaTestDemoKeyForUnitTests';
    const mock = createGoogleMapsMock();
    window.google = { maps: mock.googleMaps };

    const onSelectWorkshop = jest.fn();

    render(
      <LocalityMap
        workshops={SAMPLE_WORKSHOPS}
        selectedWorkshopId="w-1"
        onSelectWorkshop={onSelectWorkshop}
        userLocation={{ lat: 40.742, lng: -73.988 }}
        radiusKm={15}
      />
    );

    await waitFor(() => {
      expect(mock.googleMaps.Map).toHaveBeenCalledTimes(1);
    });

    expect(screen.queryByText('Google Maps Live')).not.toBeInTheDocument();
    expect(screen.getByTestId('google-map-canvas')).toBeInTheDocument();

    // 2 workshop markers + 1 user location marker
    expect(mock.markerInstances).toHaveLength(3);
    const workshopMarker = mock.markerInstances.find(
      (m) => m.options.title === 'Hudson Fleet Hub'
    );
    expect(workshopMarker).toBeDefined();
    const userMarker = mock.markerInstances.find(
      (m) => m.options.title === 'Your Location'
    );
    expect(userMarker).toBeDefined();
    expect(userMarker.options.clickable).toBe(false);

    // Radius circle in meters (15 km => 15000 m)
    expect(mock.circleInstances).toHaveLength(1);
    expect(mock.circleInstances[0].options.radius).toBe(15000);

    // Clicking a Google Maps workshop marker invokes onSelectWorkshop
    act(() => {
      workshopMarker.__trigger('click');
    });
    expect(onSelectWorkshop).toHaveBeenCalledWith('w-2');

    // Zoom + and - update Google Map zoom
    fireEvent.click(screen.getByTitle('Zoom In'));
    expect(mock.mapInstance.setZoom).toHaveBeenCalledWith(13);

    fireEvent.click(screen.getByTitle('Zoom Out'));
    expect(mock.mapInstance.setZoom).toHaveBeenCalledWith(12);
  });

  it('supports picker mode on Google Maps with draggable marker and click-to-pick coordinates', async () => {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = 'AIzaTestDemoKeyForUnitTests';
    const mock = createGoogleMapsMock();
    window.google = { maps: mock.googleMaps };

    const onPickCoordinates = jest.fn();

    render(
      <LocalityMap
        workshops={SAMPLE_WORKSHOPS}
        pickerMode={true}
        pickerCoords={{ lat: 40.7589, lng: -73.9934 }}
        onPickCoordinates={onPickCoordinates}
      />
    );

    await waitFor(() => {
      expect(mock.googleMaps.Map).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText('Google Maps Live')).not.toBeInTheDocument();

    const pickerMarker = mock.markerInstances.find(
      (m) => m.options.title === 'Selected Hub Coordinates'
    );
    expect(pickerMarker).toBeDefined();
    expect(pickerMarker.options.draggable).toBe(true);

    act(() => {
      mock.mapListeners.click({
        latLng: {
          lat: () => 40.7123456,
          lng: () => -74.0098764,
        },
      });
    });

    expect(onPickCoordinates).toHaveBeenCalledWith({
      lat: 40.712346,
      lng: -74.009876,
    });
  });

  it('falls back to vector SVG map and shows notice when window.gm_authFailure fires', async () => {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = 'AIzaTestDemoKeyForUnitTests';
    const mock = createGoogleMapsMock();
    window.google = { maps: mock.googleMaps };

    render(<LocalityMap workshops={SAMPLE_WORKSHOPS} />);

    await waitFor(() => {
      expect(mock.googleMaps.Map).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText('Google Maps Live')).not.toBeInTheDocument();

    act(() => {
      window.gm_authFailure();
    });

    await waitFor(() => {
      expect(screen.getByText('Fallback Map')).toBeInTheDocument();
    });
    expect(screen.getByTestId('fallback-vector-canvas')).toBeInTheDocument();
    expect(
      screen.getByText(/Google Maps authentication failed/i)
    ).toBeInTheDocument();
  });

  it('does not snap back to selectedWorkshopId when workshops prop refreshes and does not jump to NYC on geolocation failure', async () => {
    const onUpdateUserLocation = jest.fn();
    const originalGeo = navigator.geolocation;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (_ok, err) => err({ code: 1, message: 'User denied Geolocation' }),
      },
    });
    const originalFetch = global.fetch;
    global.fetch = jest.fn().mockRejectedValue(new Error('Network unavailable'));

    const { rerender } = render(
      <LocalityMap
        workshops={SAMPLE_WORKSHOPS}
        selectedWorkshopId="w-1"
        userLocation={{ lat: 31.4805, lng: 74.3239 }}
        onUpdateUserLocation={onUpdateUserLocation}
      />
    );

    const mapRoot = screen.getByTestId('locality-map-root');
    expect(mapRoot).toHaveAttribute('data-center-lat', '31.4805');
    expect(mapRoot).toHaveAttribute('data-center-lng', '74.3239');
    expect(screen.queryByText(/31\.4805°, 74\.3239°/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Zoom \d+x/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('map-resolved-address')).not.toBeInTheDocument();

    // Refreshing workshops list keeps map centered on user's location
    rerender(
      <LocalityMap
        workshops={[...SAMPLE_WORKSHOPS]}
        selectedWorkshopId="w-1"
        userLocation={{ lat: 31.4805, lng: 74.3239 }}
        onUpdateUserLocation={onUpdateUserLocation}
      />
    );
    expect(mapRoot).toHaveAttribute('data-center-lat', '31.4805');
    expect(mapRoot).toHaveAttribute('data-center-lng', '74.3239');

    // Clicking My Location when both browser geolocation and IP lookup fail must NOT jump to NYC
    fireEvent.click(screen.getByRole('button', { name: /my location/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Unable to detect your location automatically/i)
      ).toBeInTheDocument();
    });
    expect(onUpdateUserLocation).not.toHaveBeenCalled();
    expect(mapRoot).toHaveAttribute('data-center-lat', '31.4805');
    expect(mapRoot).toHaveAttribute('data-center-lng', '74.3239');

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeo,
    });
    global.fetch = originalFetch;
  });
});
