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
    expect(screen.queryByText('OS')).not.toBeInTheDocument();
    expect(screen.queryByText(/AutoMechanix OS/i)).not.toBeInTheDocument();

    const signInButtons = screen.getAllByRole('button', { name: /sign in/i });
    expect(signInButtons.length).toBeGreaterThan(0);
    fireEvent.click(signInButtons[0]);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('renders Customer navigation items without technical socket badge and triggers quick action', () => {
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
        pageSubtitle="Sample small subtitle text"
        counts={{ fleet: 5, catalog: 10, myActivity: 2, garage: 1 }}
      />
    );

    const roleBadge = screen.getByTestId('navbar-role-badge');
    expect(roleBadge).toHaveTextContent('Customer');
    expect(roleBadge.className).toContain('rounded');
    expect(roleBadge.className).not.toContain('rounded-full');
    expect(screen.queryByText('Sample small subtitle text')).not.toBeInTheDocument();
    expect(screen.queryByText('Live Connected')).not.toBeInTheDocument();
    expect(screen.queryByTestId('socket-status-badge')).not.toBeInTheDocument();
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
        pageSubtitle="Sample small subtitle text"
        counts={{ bookings: 4, fleet: 3, rentals: 2, catalog: 7, lowStock: 1 }}
      />
    );

    const roleBadge = screen.getByTestId('navbar-role-badge');
    expect(roleBadge).toHaveTextContent('Business Hub');
    expect(roleBadge.className).toContain('rounded');
    expect(roleBadge.className).not.toContain('rounded-full');
    expect(screen.queryByText('Sample small subtitle text')).not.toBeInTheDocument();
    expect(screen.getAllByText('Operations Overview').length).toBeGreaterThan(0);
    expect(screen.getByText('Repair Work Orders')).toBeInTheDocument();
    expect(screen.getByText('Rental Fleet')).toBeInTheDocument();
    expect(screen.getByText('Parts & Services')).toBeInTheDocument();
    expect(screen.getByText('1 low')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Rental Fleet'));
    expect(setActiveTab).toHaveBeenCalledWith('fleet');
  });

  it('displays red bell badge incremented by unread chat count and triggers chat navigation on click', () => {
    const onNotificationClick = jest.fn();
    const customerUser = {
      _id: 'cust-1',
      name: 'Alex Mercer',
      email: 'alex.mercer@customer.io',
      role: 'customer',
    };
    const chatAlert = {
      id: 'chat-bk-500',
      type: 'chat',
      severity: 'critical',
      bookingId: 'bk-500',
      unreadCount: 3,
      title: '3 New Messages • AMX-5001',
      detail: 'Apex Precision Auto: "Your brakes are ready for pickup"',
      actionTab: 'my-bookings',
    };

    render(
      <Navbar
        currentUser={customerUser}
        activeTab="discover"
        setActiveTab={jest.fn()}
        onSignOut={jest.fn()}
        isSocketConnected={true}
        notifications={[chatAlert]}
        onNotificationClick={onNotificationClick}
      />
    );

    const bellBadge = screen.getByTestId('bell-notification-badge');
    expect(bellBadge).toHaveTextContent('3');
    expect(bellBadge.className).toMatch(/bg-rose-600/);

    fireEvent.click(screen.getByRole('button', { name: /open notifications/i }));
    expect(screen.getByText('3 New Messages • AMX-5001')).toBeInTheDocument();

    fireEvent.click(screen.getByText('3 New Messages • AMX-5001'));
    expect(onNotificationClick).toHaveBeenCalledWith(chatAlert);
  });
});
