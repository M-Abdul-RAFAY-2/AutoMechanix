import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AuthModal from '../components/AuthModal';
import { apiRequest } from '../components/apiClient';

jest.mock('../components/apiClient', () => ({
  apiRequest: jest.fn(),
}));

describe('AuthModal Component Interactions & Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    apiRequest.mockResolvedValue({ accounts: [] });
  });

  it('renders clean sign-in without demo logins, switches portals, and submits entered credentials', async () => {
    const onAuthSuccess = jest.fn();
    apiRequest.mockImplementation((endpoint) => {
      if (endpoint === '/auth/login') {
        return Promise.resolve({
          success: true,
          token: 'jwt-test-token-123',
          user: {
            _id: 'owner-101',
            name: 'Marcus Vance',
            email: 'marcus@apexauto.io',
            role: 'business_owner',
          },
        });
      }
      return Promise.resolve({});
    });

    render(<AuthModal onAuthSuccess={onAuthSuccess} />);

    // No prefilled demo credentials, demo tray, or technical portal badges
    const emailInput = screen.getByPlaceholderText('you@example.com');
    const passwordInput = screen.getByPlaceholderText('Enter your password');
    expect(emailInput).toHaveValue('');
    expect(passwordInput).toHaveValue('');
    expect(screen.queryByText(/quick-fill demo credentials/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/encrypted jwt session/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/customer mobility portal/i)).not.toBeInTheDocument();

    // Switch to Business Hub Portal
    fireEvent.click(screen.getByRole('button', { name: /business hub portal/i }));
    expect(screen.getByText('Business Hub Sign In')).toBeInTheDocument();

    fireEvent.change(emailInput, { target: { value: 'marcus@apexauto.io' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });

    // Submit login form
    fireEvent.click(screen.getByRole('button', { name: /sign in to business hub/i }));

    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith(
        '/auth/login',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('marcus@apexauto.io'),
        })
      );
      expect(onAuthSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ role: 'business_owner' })
      );
    });
    expect(window.localStorage.getItem('automechanix_token')).toBe('jwt-test-token-123');
  });

  it('switches to registration tab and validates mismatched passwords before calling API', async () => {
    render(<AuthModal onAuthSuccess={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /create a customer account/i }));
    expect(screen.getByText('Create your Customer Account')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Jordan Taylor'), {
      target: { value: 'Jordan Taylor' },
    });
    fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
      target: { value: 'jordan@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Min 6 characters'), {
      target: { value: 'password123' },
    });
    fireEvent.change(screen.getByPlaceholderText('Re-enter password'), {
      target: { value: 'different456' },
    });

    fireEvent.click(screen.getByRole('button', { name: /create account & continue/i }));

    expect(
      await screen.findByText(/passwords do not match/i)
    ).toBeInTheDocument();
    expect(apiRequest).not.toHaveBeenCalledWith('/auth/register', expect.anything());
  });

  it('submits user-entered non-NYC business coordinates during business owner registration', async () => {
    const onAuthSuccess = jest.fn();
    apiRequest.mockImplementation((endpoint) => {
      if (endpoint === '/auth/demo-accounts') {
        return Promise.resolve({ accounts: [] });
      }
      if (endpoint === '/auth/register') {
        return Promise.resolve({
          success: true,
          token: 'owner-jwt-token',
          user: {
            _id: 'owner-999',
            name: 'Bilal Ahmad',
            email: 'bilal@lahoremotors.pk',
            role: 'business_owner',
          },
        });
      }
      return Promise.resolve({});
    });

    render(<AuthModal onAuthSuccess={onAuthSuccess} />);

    fireEvent.click(screen.getByRole('button', { name: /business hub portal/i }));
    fireEvent.click(screen.getByRole('button', { name: /create a business hub account/i }));

    fireEvent.change(screen.getByPlaceholderText('Jordan Taylor'), {
      target: { value: 'Bilal Ahmad' },
    });
    fireEvent.change(screen.getByPlaceholderText('owner@yourhub.com'), {
      target: { value: 'bilal@lahoremotors.pk' },
    });
    fireEvent.change(screen.getByPlaceholderText('Min 6 characters'), {
      target: { value: 'password123' },
    });
    fireEvent.change(screen.getByPlaceholderText('Re-enter password'), {
      target: { value: 'password123' },
    });
    fireEvent.change(screen.getByPlaceholderText('Hub / Workshop Name *'), {
      target: { value: 'Model Town Motors' },
    });
    fireEvent.change(screen.getByPlaceholderText('Street Address *'), {
      target: { value: 'Circular Rd' },
    });
    fireEvent.change(screen.getByPlaceholderText('City, State / Country'), {
      target: { value: 'Lahore, Pakistan' },
    });
    fireEvent.change(screen.getByPlaceholderText('Latitude (e.g. 31.4805)'), {
      target: { value: '31.4805' },
    });
    fireEvent.change(screen.getByPlaceholderText('Longitude (e.g. 74.3239)'), {
      target: { value: '74.3239' },
    });

    fireEvent.click(screen.getByRole('button', { name: /create account & continue/i }));

    await waitFor(() => {
      const registerCall = apiRequest.mock.calls.find(([ep]) => ep === '/auth/register');
      expect(registerCall).toBeDefined();
      const body = JSON.parse(registerCall[1].body);
      expect(body.latitude).toBe(31.4805);
      expect(body.longitude).toBe(74.3239);
      expect(onAuthSuccess).toHaveBeenCalled();
    });
  });
});
