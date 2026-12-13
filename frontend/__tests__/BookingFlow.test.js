import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BookingModal from '../components/BookingModal';
import { InvoiceModal } from '../components/InvoiceReviewModal';
import CustomerPortal from '../components/CustomerPortal';
import { apiRequest } from '../components/apiClient';

jest.mock('../components/apiClient', () => ({
  apiRequest: jest.fn(),
}));

jest.mock('../components/socketClient', () => ({
  getSocket: jest.fn(() => null),
  joinSocketRoom: jest.fn(),
  leaveSocketRoom: jest.fn(),
}));

describe('Booking & Estimate Approval UI Flows', () => {
  const mockWorkshop = {
    _id: 'w-101',
    workshopName: 'Apex Precision Auto & Fleet Hub',
    address: '418 W 42nd St',
    city: 'New York, NY',
    openHours: '07:30 AM - 07:00 PM',
    bayCount: 5,
    fleet: [],
    catalog: [
      {
        _id: 'srv-1',
        workshop: 'w-101',
        name: 'Full Synthetic Oil & Filter Change',
        category: 'service',
        sku: 'SRV-OIL-101',
        price: 89.99,
        estimatedDuration: 45,
      },
      {
        _id: 'srv-2',
        workshop: 'w-101',
        name: 'OBD-II Deep Computer Diagnostic Scan',
        category: 'service',
        sku: 'SRV-DGN-104',
        price: 75.0,
        estimatedDuration: 45,
      },
    ],
  };

  const mockUser = {
    _id: 'cust-201',
    name: 'Alex Mercer',
    email: 'alex.mercer@customer.io',
    phone: '+1 (917) 555-0420',
    role: 'customer',
    savedVehicles: [
      {
        _id: 'car-1',
        make: 'Honda',
        model: 'Civic Touring',
        year: 2023,
        licensePlate: 'NY-KXZ-4821',
        mileage: 24350,
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows selecting services inside BookingModal and submitting a repair appointment', async () => {
    const onBookingConfirmed = jest.fn();
    apiRequest.mockImplementation((endpoint) => {
      if (endpoint.startsWith('/bookings/availability')) {
        return Promise.resolve({
          slots: [
            { timeSlot: '09:00 AM', available: true, remainingBays: 4 },
            { timeSlot: '11:00 AM', available: true, remainingBays: 3 },
          ],
        });
      }
      if (endpoint === '/bookings') {
        return Promise.resolve({
          success: true,
          booking: {
            _id: 'bk-999',
            bookingCode: 'AMX-9901',
            workshopName: 'Apex Precision Auto & Fleet Hub',
            bayAssigned: 'Bay 1',
            scheduledDate: '2026-12-10',
            timeSlot: '09:00 AM',
            status: 'confirmed',
            totalPrice: 164.99,
            vehicleDetails: { year: 2023, make: 'Honda', model: 'Civic Touring' },
          },
        });
      }
      return Promise.resolve({});
    });

    const { rerender } = render(
      <BookingModal
        isOpen={true}
        onClose={jest.fn()}
        workshops={[mockWorkshop]}
        initialWorkshopId="w-101"
        currentUser={mockUser}
        onBookingConfirmed={onBookingConfirmed}
      />
    );

    // Wait for availability load and select second service
    await waitFor(() => {
      expect(screen.getByText('OBD-II Deep Computer Diagnostic Scan')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('OBD-II Deep Computer Diagnostic Scan'));
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    expect(screen.getByText('$164.99')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm repair appointment/i }));

    await waitFor(() => {
      expect(screen.getByText('Repair Work Order Confirmed')).toBeInTheDocument();
      expect(screen.getByText('AMX-9901')).toBeInTheDocument();
      expect(onBookingConfirmed).toHaveBeenCalled();
    });

    // Simulate background data reload passing a new workshops array reference while modal stays open
    rerender(
      <BookingModal
        isOpen={true}
        onClose={jest.fn()}
        workshops={[{ ...mockWorkshop }]}
        initialWorkshopId="w-101"
        currentUser={{ ...mockUser }}
        onBookingConfirmed={onBookingConfirmed}
      />
    );

    expect(screen.getByText('Repair Work Order Confirmed')).toBeInTheDocument();
    expect(screen.getByText('AMX-9901')).toBeInTheDocument();
  });

  it('renders InvoiceModal line items and approves pending estimate inside CustomerPortal', async () => {
    const pendingBooking = {
      _id: 'bk-500',
      bookingCode: 'AMX-5001',
      customer: 'cust-201',
      customerName: 'Alex Mercer',
      customerEmail: 'alex.mercer@customer.io',
      workshop: 'w-101',
      workshopName: 'Apex Precision Auto & Fleet Hub',
      scheduledDate: '2026-12-10',
      timeSlot: '10:30 AM',
      bayAssigned: 'Bay 2',
      assignedTechnician: 'Master Tech',
      status: 'in_progress',
      paymentStatus: 'unpaid',
      totalPrice: 89.99,
      vehicleDetails: {
        year: 2023,
        make: 'Honda',
        model: 'Civic Touring',
        licensePlate: 'NY-KXZ-4821',
      },
      items: [
        {
          name: 'Full Synthetic Oil & Filter Change',
          sku: 'SRV-OIL-101',
          price: 89.99,
        },
      ],
      additionalWorkEstimate: {
        description: 'Replace rear brake pads',
        amount: 145,
        status: 'pending_approval',
      },
    };

    const { unmount } = render(
      <InvoiceModal isOpen={true} onClose={jest.fn()} type="repair" record={pendingBooking} />
    );
    expect(screen.getByText('Certified Repair Work Order Invoice')).toBeInTheDocument();
    expect(screen.getByText('AMX-5001')).toBeInTheDocument();
    expect(screen.getByText('Full Synthetic Oil & Filter Change')).toBeInTheDocument();
    unmount();

    apiRequest.mockResolvedValueOnce({
      success: true,
      message: 'Additional work approved (+$145.00). Mechanic notified.',
    });
    const onDataChanged = jest.fn();

    render(
      <CustomerPortal
        currentUser={mockUser}
        activeTab="my-bookings"
        setActiveTab={jest.fn()}
        workshops={[mockWorkshop]}
        vehicles={[]}
        allCatalogItems={mockWorkshop.catalog}
        customerBookings={[pendingBooking]}
        customerRentals={[]}
        userLocation={{ lat: 40.742, lng: -73.988 }}
        setUserLocation={jest.fn()}
        radiusKm={0}
        setRadiusKm={jest.fn()}
        selectedWorkshopId="w-101"
        setSelectedWorkshopId={jest.fn()}
        catalogWorkshopFilter="all"
        setCatalogWorkshopFilter={jest.fn()}
        rentalWorkshopFilter="all"
        setRentalWorkshopFilter={jest.fn()}
        onOpenRepairBooking={jest.fn()}
        onOpenRentalBooking={jest.fn()}
        onOpenInvoice={jest.fn()}
        onOpenReview={jest.fn()}
        onDataChanged={onDataChanged}
        onUserUpdated={jest.fn()}
      />
    );

    const approveBtn = screen.getByRole('button', { name: /approve \(\+\$145\.00\)/i });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith(
        '/bookings/bk-500/estimate-response',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ decision: 'approved' }),
        })
      );
      expect(onDataChanged).toHaveBeenCalled();
    });
  });

  it('renders red floating unread counter on Live Chat button and clears it when opened', () => {
    const onChatOpen = jest.fn();
    const bookingWithChat = {
      _id: 'bk-500',
      bookingCode: 'AMX-5001',
      customer: 'cust-201',
      customerName: 'Alex Mercer',
      workshop: 'w-101',
      workshopName: 'Apex Precision Auto & Fleet Hub',
      scheduledDate: '2026-12-10',
      timeSlot: '10:30 AM',
      bayAssigned: 'Bay 2',
      status: 'in_progress',
      totalPrice: 89.99,
      vehicleDetails: {
        year: 2023,
        make: 'Honda',
        model: 'Civic Touring',
        licensePlate: 'NY-KXZ-4821',
      },
      items: [],
    };

    const { rerender } = render(
      <CustomerPortal
        currentUser={mockUser}
        activeTab="my-bookings"
        setActiveTab={jest.fn()}
        workshops={[mockWorkshop]}
        vehicles={[]}
        allCatalogItems={mockWorkshop.catalog}
        customerBookings={[bookingWithChat]}
        customerRentals={[]}
        userLocation={{ lat: 40.742, lng: -73.988 }}
        setUserLocation={jest.fn()}
        radiusKm={0}
        setRadiusKm={jest.fn()}
        selectedWorkshopId="w-101"
        setSelectedWorkshopId={jest.fn()}
        catalogWorkshopFilter="all"
        setCatalogWorkshopFilter={jest.fn()}
        rentalWorkshopFilter="all"
        setRentalWorkshopFilter={jest.fn()}
        onOpenRepairBooking={jest.fn()}
        onOpenRentalBooking={jest.fn()}
        onOpenInvoice={jest.fn()}
        onOpenReview={jest.fn()}
        onDataChanged={jest.fn()}
        onUserUpdated={jest.fn()}
        unreadChatCounts={{ 'bk-500': 4 }}
        onChatOpen={onChatOpen}
      />
    );

    const badge = screen.getByTestId('chat-unread-badge-bk-500');
    expect(badge).toHaveTextContent('4');
    expect(badge.className).toMatch(/bg-rose-600/);

    fireEvent.click(screen.getByRole('button', { name: /live chat/i }));
    expect(onChatOpen).toHaveBeenCalledWith('bk-500');

    rerender(
      <CustomerPortal
        currentUser={mockUser}
        activeTab="my-bookings"
        setActiveTab={jest.fn()}
        workshops={[mockWorkshop]}
        vehicles={[]}
        allCatalogItems={mockWorkshop.catalog}
        customerBookings={[bookingWithChat]}
        customerRentals={[]}
        userLocation={{ lat: 40.742, lng: -73.988 }}
        setUserLocation={jest.fn()}
        radiusKm={0}
        setRadiusKm={jest.fn()}
        selectedWorkshopId="w-101"
        setSelectedWorkshopId={jest.fn()}
        catalogWorkshopFilter="all"
        setCatalogWorkshopFilter={jest.fn()}
        rentalWorkshopFilter="all"
        setRentalWorkshopFilter={jest.fn()}
        onOpenRepairBooking={jest.fn()}
        onOpenRentalBooking={jest.fn()}
        onOpenInvoice={jest.fn()}
        onOpenReview={jest.fn()}
        onDataChanged={jest.fn()}
        onUserUpdated={jest.fn()}
        unreadChatCounts={{}}
        onChatOpen={onChatOpen}
      />
    );

    expect(screen.queryByTestId('chat-unread-badge-bk-500')).not.toBeInTheDocument();
  });
});
