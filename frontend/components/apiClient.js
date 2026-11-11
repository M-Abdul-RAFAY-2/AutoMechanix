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

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || `Request failed with status ${response.status}`);
    }
    return data;
  } catch (primaryError) {
    // Fallback to Next.js internal proxy /backend-api if direct localhost:5000 is blocked in container networking
    if (typeof window !== 'undefined' && baseUrl.includes('localhost:5000')) {
      const proxyUrl = `/backend-api${cleanEndpoint}`;
      const proxyRes = await fetch(proxyUrl, {
        ...options,
        headers,
      });
      const proxyData = await proxyRes.json();
      if (!proxyRes.ok) {
        throw new Error(
          proxyData.message || `Request failed with status ${proxyRes.status}`
        );
      }
      return proxyData;
    }
    throw primaryError;
  }
};
