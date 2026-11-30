// Unified API helper for AutoMechanix Frontend
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
  }
  return (
    process.env.BACKEND_INTERNAL_URL
      ? `${process.env.BACKEND_INTERNAL_URL}/api`
      : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'
  );
};

const parseJsonSafely = async (response) => {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {
      message:
        response.status >= 500
          ? 'Backend API server is unreachable or returned an invalid response. Please make sure the backend server is running.'
          : `Unexpected response from server (status ${response.status}).`,
    };
  }
};

export const apiRequest = async (endpoint, options = {}) => {
  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${cleanEndpoint}`;

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem('automechanix_token');
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (networkError) {
    // Fallback to Next.js internal proxy /backend-api only when direct localhost:5000 is unreachable
    if (typeof window !== 'undefined' && baseUrl.includes('localhost:5000')) {
      const proxyUrl = `/backend-api${cleanEndpoint}`;
      try {
        response = await fetch(proxyUrl, {
          ...options,
          headers,
        });
      } catch {
        throw new Error(
          'Unable to connect to the backend API server. Please make sure the backend server is running on port 5000.'
        );
      }
    } else {
      throw new Error(
        networkError.message || 'Unable to connect to the backend API server.'
      );
    }
  }

  const data = await parseJsonSafely(response);
  if (!response.ok) {
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }
  return data;
};
