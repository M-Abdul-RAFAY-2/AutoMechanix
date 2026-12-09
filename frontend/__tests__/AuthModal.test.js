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

  it('switches between Customer and Business Hub portals and submits login credentials', async () => {
    const onAuthSuccess = jest.fn();
    apiRequest.mockImplementation((endpoint) => {
      if (endpoint === '/auth/demo-accounts') {
        return Promise.resolve({ accounts: [] });
      }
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

    // Switch to Business Hub Portal
    fireEvent.click(screen.getByRole('button', { name: /business hub portal/i }));
    expect(screen.getByText('Business Hub Sign In')).toBeInTheDocument();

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
});
