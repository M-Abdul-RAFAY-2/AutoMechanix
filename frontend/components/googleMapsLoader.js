const GOOGLE_MAPS_SCRIPT_ID = 'google-maps-js-api';
const GOOGLE_MAPS_CALLBACK_NAME = '__initAutoMechanixGoogleMaps';
const LOAD_TIMEOUT_MS = 12000;

let authFailed = false;
let loaderPromise = null;
let loadedApiKey = null;
const authFailureListeners = new Set();
let authHandlerInstalled = false;
let previousGmAuthFailure = null;

/**
 * Reads and validates the configured Google Maps JavaScript API key.
 * Returns an empty string if unset or still using a placeholder value.
 */
export function getGoogleMapsApiKey() {
  const raw = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === 'your_google_maps_api_key_optional' ||
    trimmed.startsWith('your_')
  ) {
    return '';
  }
  return trimmed;
}

/**
 * Returns whether Google Maps reported an authentication/billing failure.
 */
export function hasGoogleMapsAuthFailed() {
  return authFailed;
}

function ensureAuthFailureHook() {
  if (typeof window === 'undefined' || authHandlerInstalled) return;
  authHandlerInstalled = true;
  previousGmAuthFailure =
    typeof window.gm_authFailure === 'function' ? window.gm_authFailure : null;

  window.gm_authFailure = () => {
    authFailed = true;
    if (previousGmAuthFailure) {
      try {
        previousGmAuthFailure();
      } catch {
        // Ignore errors from chained handler
      }
    }
    authFailureListeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // Ignore listener errors
      }
    });
  };
}

/**
 * Subscribes to Google Maps authentication failure events (`window.gm_authFailure`).
 * Returns an unsubscribe function.
 */
export function subscribeGoogleMapsAuthFailure(listener) {
  if (typeof listener !== 'function') return () => {};
  ensureAuthFailureHook();
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

/**
 * Dynamically loads the Google Maps JavaScript API once per session/key.
 */
export function loadGoogleMapsApi(apiKey) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Maps requires a browser environment.'));
  }
  if (!apiKey) {
    return Promise.reject(new Error('Google Maps API key is not configured.'));
  }
  if (authFailed) {
    return Promise.reject(new Error('Google Maps authentication failed.'));
  }

  ensureAuthFailureHook();

  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps);
  }

  if (loaderPromise && loadedApiKey === apiKey) {
    return loaderPromise;
  }

  loadedApiKey = apiKey;
  loaderPromise = new Promise((resolve, reject) => {
    let settled = false;
    let timeoutId = null;

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const fail = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      loaderPromise = null;
      loadedApiKey = null;
      reject(error);
    };

    const succeed = async () => {
      if (settled) return;
      try {
        if (authFailed) {
          fail(new Error('Google Maps authentication failed.'));
          return;
        }
        if (!window.google?.maps?.Map && typeof window.google?.maps?.importLibrary === 'function') {
          await window.google.maps.importLibrary('maps');
        }
        if (!window.google?.maps?.Map) {
          fail(new Error('Google Maps Map constructor unavailable.'));
          return;
        }
        settled = true;
        cleanup();
        resolve(window.google.maps);
      } catch (err) {
        fail(err instanceof Error ? err : new Error('Failed to initialize Google Maps.'));
      }
    };

    window[GOOGLE_MAPS_CALLBACK_NAME] = () => {
      succeed();
    };

    timeoutId = setTimeout(() => {
      fail(new Error('Google Maps script timed out while loading.'));
    }, LOAD_TIMEOUT_MS);

    let script = document.getElementById(GOOGLE_MAPS_SCRIPT_ID);
    if (!script) {
      script = document.createElement('script');
      script.id = GOOGLE_MAPS_SCRIPT_ID;
      script.async = true;
      script.defer = true;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        apiKey
      )}&v=weekly&callback=${GOOGLE_MAPS_CALLBACK_NAME}`;
      script.onerror = () => {
        script.remove();
        fail(new Error('Failed to load Google Maps script.'));
      };
      document.head.appendChild(script);
    } else {
      script.addEventListener(
        'error',
        () => fail(new Error('Failed to load Google Maps script.')),
        { once: true }
      );
      if (window.google?.maps?.Map) {
        succeed();
      }
    }
  });

  return loaderPromise;
}

/**
 * Resets module state and DOM script tag for unit tests.
 */
export function resetGoogleMapsLoaderForTests() {
  authFailed = false;
  loaderPromise = null;
  loadedApiKey = null;
  authFailureListeners.clear();
  if (typeof window !== 'undefined') {
    if (authHandlerInstalled) {
      if (previousGmAuthFailure) {
        window.gm_authFailure = previousGmAuthFailure;
      } else {
        delete window.gm_authFailure;
      }
    }
    delete window[GOOGLE_MAPS_CALLBACK_NAME];
  }
  authHandlerInstalled = false;
  previousGmAuthFailure = null;
  if (typeof document !== 'undefined') {
    const existing = document.getElementById(GOOGLE_MAPS_SCRIPT_ID);
    if (existing) existing.remove();
  }
}
