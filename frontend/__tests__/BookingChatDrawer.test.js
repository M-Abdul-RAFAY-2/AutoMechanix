import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import BookingChatDrawer from '../components/BookingChatDrawer';
import { apiRequest } from '../components/apiClient';
import { connectSocket, getSocket, joinSocketRoom } from '../components/socketClient';

jest.mock('../components/apiClient', () => ({
  apiRequest: jest.fn(),
}));

jest.mock('../components/socketClient', () => ({
  connectSocket: jest.fn(),
  getSocket: jest.fn(),
  joinSocketRoom: jest.fn(() => jest.fn()),
  leaveSocketRoom: jest.fn(),
}));

function createMockSocket(connectedInitial = true) {
  const handlers = {};
  return {
    connected: connectedInitial,
    on: jest.fn((event, fn) => {
      if (!handlers[event]) handlers[event] = [];
      handlers[event].push(fn);
    }),
    off: jest.fn((event, fn) => {
      if (!handlers[event]) return;
      handlers[event] = handlers[event].filter((h) => h !== fn);
    }),
    emit: jest.fn(),
    __trigger: (event, payload) => {
      (handlers[event] || []).forEach((fn) => fn(payload));
    },
  };
}

describe('BookingChatDrawer Real-Time WebSocket & Fallback Sync', () => {
  const sampleBooking = {
    _id: 'bk-701',
    bookingCode: 'AMX-701',
    workshop: 'w-101',
    workshopName: 'Model Town Motors',
    customer: 'cust-201',
    customerName: 'Alex Mercer',
    status: 'in_progress',
    scheduledDate: '2026-12-13',
    timeSlot: '10:30 AM',
    bayAssigned: 'Bay 2',
    vehicleDetails: { year: 2023, make: 'Honda', model: 'Civic' },
  };

  const customerUser = {
    _id: 'cust-201',
    name: 'Alex Mercer',
    role: 'customer',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    apiRequest.mockResolvedValue({ success: true, messages: [] });
  });

  it('joins booking room, sends message via Socket.IO ack, and renders incoming owner messages without duplicates', async () => {
    const mockSocket = createMockSocket(true);
    connectSocket.mockReturnValue(mockSocket);
    getSocket.mockReturnValue(mockSocket);

    render(
      <BookingChatDrawer
        isOpen={true}
        onClose={jest.fn()}
        booking={sampleBooking}
        currentUser={customerUser}
        isSocketConnected={true}
      />
    );

    expect(joinSocketRoom).toHaveBeenCalledWith({
      bookingId: 'bk-701',
      workshopId: 'w-101',
      userId: 'cust-201',
    });

    mockSocket.emit.mockImplementation((event, payload, ack) => {
      if (event === 'booking:message' && typeof ack === 'function') {
        ack({
          ok: true,
          message: {
            id: 'msg-srv-1',
            clientTempId: payload.clientTempId,
            bookingId: 'bk-701',
            senderId: 'cust-201',
            senderName: 'Alex Mercer',
            senderRole: 'customer',
            text: payload.text,
            timestamp: '2026-12-13T11:00:00.000Z',
          },
        });
      }
    });

    const input = screen.getByPlaceholderText(/type a live message/i);
    fireEvent.change(input, { target: { value: 'Is my car ready yet?' } });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(mockSocket.emit).toHaveBeenCalledWith(
        'booking:message',
        expect.objectContaining({
          bookingId: 'bk-701',
          text: 'Is my car ready yet?',
        }),
        expect.any(Function)
      );
      expect(screen.getByText('Is my car ready yet?')).toBeInTheDocument();
    });

    // Duplicate socket broadcast for same message must not duplicate bubble
    act(() => {
      mockSocket.__trigger('booking:message', {
        id: 'msg-srv-1',
        bookingId: 'bk-701',
        senderId: 'cust-201',
        senderName: 'Alex Mercer',
        senderRole: 'customer',
        text: 'Is my car ready yet?',
        timestamp: '2026-12-13T11:00:00.000Z',
      });
      mockSocket.__trigger('booking:message', {
        id: 'msg-owner-2',
        bookingId: 'bk-701',
        senderId: 'w-101',
        senderName: 'Model Town Motors',
        senderRole: 'business_owner',
        text: 'Almost done — 10 minutes left!',
        timestamp: '2026-12-13T11:01:00.000Z',
      });
    });

    expect(screen.getAllByText('Is my car ready yet?')).toHaveLength(1);
    expect(screen.getByText('Almost done — 10 minutes left!')).toBeInTheDocument();
  });

  it('falls back to REST POST /api/bookings/:id/messages when WebSocket is disconnected', async () => {
    const offlineSocket = createMockSocket(false);
    connectSocket.mockReturnValue(offlineSocket);
    getSocket.mockReturnValue(offlineSocket);

    apiRequest.mockImplementation((endpoint, opts) => {
      if (endpoint === '/bookings/bk-701/messages' && !opts) {
        return Promise.resolve({ success: true, messages: [] });
      }
      if (endpoint === '/bookings/bk-701/messages' && opts?.method === 'POST') {
        return Promise.resolve({
          success: true,
          message: {
            id: 'msg-rest-1',
            bookingId: 'bk-701',
            senderId: 'cust-201',
            senderName: 'Alex Mercer',
            senderRole: 'customer',
            text: 'Sent via REST fallback',
            timestamp: '2026-12-13T11:05:00.000Z',
          },
        });
      }
      return Promise.resolve({});
    });

    render(
      <BookingChatDrawer
        isOpen={true}
        onClose={jest.fn()}
        booking={sampleBooking}
        currentUser={customerUser}
        isSocketConnected={false}
      />
    );

    const input = screen.getByPlaceholderText(/type a live message/i);
    fireEvent.change(input, { target: { value: 'Sent via REST fallback' } });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith(
        '/bookings/bk-701/messages',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('Sent via REST fallback'),
        })
      );
      expect(screen.getByText('Sent via REST fallback')).toBeInTheDocument();
    });
  });
});
