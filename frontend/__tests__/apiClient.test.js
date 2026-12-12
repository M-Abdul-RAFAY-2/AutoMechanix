import { apiRequest, normalizeApiBaseUrl } from '../components/apiClient';

describe('apiClient URL normalization & requests', () => {
  const originalFetch = global.fetch;
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalApiUrl === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
    }
    window.localStorage.clear();
    jest.restoreAllMocks();
  });

  it('upgrades non-localhost http:// API URLs to https:// when pageProtocol is https:', () => {
    expect(
      normalizeApiBaseUrl('http://auto-mechanix.vercel.app/api/', 'https:')
    ).toBe('https://auto-mechanix.vercel.app/api');
  });

  it('preserves http://localhost and http://127.0.0.1 URLs even when pageProtocol is https:', () => {
    expect(normalizeApiBaseUrl('http://localhost:5000/api/', 'https:')).toBe(
      'http://localhost:5000/api'
    );
    expect(normalizeApiBaseUrl('http://127.0.0.1:5000/api/', 'https:')).toBe(
      'http://127.0.0.1:5000/api'
    );
  });

  it('strips trailing slashes and surrounding whitespace from API URLs', () => {
    expect(
      normalizeApiBaseUrl('  https://auto-mechanix.vercel.app/api///  ', 'https:')
    ).toBe('https://auto-mechanix.vercel.app/api');
  });

  it('calls fetch with the clean normalized URL on apiRequest', async () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://auto-mechanix.vercel.app/api///';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ success: true, user: { _id: 'u1' } }),
    });

    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Test User' }),
    });

    expect(global.fetch).toHaveBeenCalledWith(
      'https://auto-mechanix.vercel.app/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
        }),
      })
    );
    expect(data).toEqual({ success: true, user: { _id: 'u1' } });
  });
});
