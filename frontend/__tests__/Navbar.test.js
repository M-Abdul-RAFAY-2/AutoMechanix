import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Navbar from '../components/Navbar';

describe('Navbar Component Role-Based Navigation', () => {
  it('renders Guest navigation and Sign In trigger when currentUser is null', () => {
    const onSignIn = jest.fn();
    render(
      <Navbar
        currentUser={null}
        activeTab="discover"
        setActiveTab={jest.fn()}
        onSignIn={onSignIn}
      />
    );

    expect(screen.getAllByText('Dashboard & Hubs').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rent a Vehicle').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Repair & Parts').length).toBeGreaterThan(0);
    expect(screen.getByText('Guest')).toBeInTheDocument();

    const signInButtons = screen.getAllByRole('button', { name: /sign in/i });
    expect(signInButtons.length).toBeGreaterThan(0);
    fireEvent.click(signInButtons[0]);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('renders Customer navigation items, Live Connected badge, and quick action', () => {
    const setActiveTab = jest.fn();
    const customerUser = {
      _id: 'cust-1',
      name: 'Alex Mercer',
      email: 'alex.mercer@customer.io',
      role: 'customer',
      savedVehicles: [{ make: 'Honda', model: 'Civic' }],
    };

    render(
      <Navbar
        currentUser={customerUser}
        activeTab="discover"
        setActiveTab={setActiveTab}
        onSignOut={jest.fn()}
        isSocketConnected={true}
        counts={{ fleet: 5, catalog: 10, myActivity: 2, garage: 1 }}
      />
    );

    expect(screen.getByText('Customer')).toBeInTheDocument();
    expect(screen.getByText('Live Connected')).toBeInTheDocument();
    expect(screen.getByText('My Rentals & Repairs')).toBeInTheDocument();
    expect(screen.getByText('My Garage & Profile')).toBeInTheDocument();
    expect(screen.queryByText('Operations Overview')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('My Rentals & Repairs'));
    expect(setActiveTab).toHaveBeenCalledWith('my-bookings');
  });

  it('renders Business Owner navigation items and hub badge', () => {
    const setActiveTab = jest.fn();
    const ownerUser = {
      _id: 'owner-1',
      name: 'Marcus Vance',
      email: 'marcus@apexauto.io',
      role: 'business_owner',
      workshopProfile: { workshopName: 'Apex Precision Auto & Fleet Hub' },
    };

    render(
      <Navbar
        currentUser={ownerUser}
        activeTab="overview"
        setActiveTab={setActiveTab}
        onSignOut={jest.fn()}
        isSocketConnected={true}
        counts={{ bookings: 4, fleet: 3, rentals: 2, catalog: 7, lowStock: 1 }}
      />
    );

    expect(screen.getByText('Business Hub')).toBeInTheDocument();
    expect(screen.getAllByText('Operations Overview').length).toBeGreaterThan(0);
    expect(screen.getByText('Repair Work Orders')).toBeInTheDocument();
    expect(screen.getByText('Rental Fleet')).toBeInTheDocument();
    expect(screen.getByText('Parts & Services')).toBeInTheDocument();
    expect(screen.getByText('1 low')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Rental Fleet'));
    expect(setActiveTab).toHaveBeenCalledWith('fleet');
  });
});
