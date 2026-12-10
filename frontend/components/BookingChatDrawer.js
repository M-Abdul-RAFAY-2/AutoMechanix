import React, { useState, useEffect, useRef } from 'react';
import { X, Send, MessageSquare, Wifi, Wrench, User } from 'lucide-react';
import { getSocket, joinSocketRoom, leaveSocketRoom } from './socketClient';

const CUSTOMER_QUICK_REPLIES = [
  'Checking on repair progress — any updates?',
  'Yes, please proceed with the work.',
  'What time will my vehicle be ready for pickup?',
];

const OWNER_QUICK_REPLIES = [
  'Your vehicle is on the lift now for inspection.',
  'Diagnostic check complete — sending update shortly.',
  'Work order is finished and ready for pickup!',
];

export default function BookingChatDrawer({
  isOpen,
  onClose,
  booking,
  currentUser,
  isSocketConnected = false,
}) {
  const [messages, setMessages] = useState([]);
  const [draftText, setDraftText] = useState('');
  const messagesEndRef = useRef(null);

  const bookingId = booking?._id ? String(booking._id) : '';
  const isOwner = currentUser?.role === 'business_owner';

  useEffect(() => {
    if (!isOpen || !bookingId) return;

    const socket = getSocket();
    if (!socket) return;

    const handleHistory = (payload) => {
      if (String(payload?.bookingId) === bookingId) {
        setMessages(Array.isArray(payload.messages) ? payload.messages : []);
      }
    };

    const handleIncomingMessage = (msg) => {
      if (String(msg?.bookingId) !== bookingId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    };

    socket.on('booking:messages:history', handleHistory);
    socket.on('booking:message', handleIncomingMessage);

    joinSocketRoom({
      bookingId,
      workshopId: booking?.workshop ? String(booking.workshop) : '',
      userId: currentUser?._id ? String(currentUser._id) : '',
    });

    return () => {
      socket.off('booking:messages:history', handleHistory);
      socket.off('booking:message', handleIncomingMessage);
      leaveSocketRoom({ bookingId });
    };
  }, [isOpen, bookingId, booking?.workshop, currentUser?._id]);

  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  if (!isOpen || !booking) return null;

  const sendMessage = (textToSend) => {
    const cleanText = String(textToSend || '').trim();
    if (!cleanText) return;

    const socket = getSocket();
    if (!socket) return;

    socket.emit('booking:message', {
      bookingId,
      bookingCode: booking.bookingCode,
      workshopId: booking.workshop ? String(booking.workshop) : '',
      customerId: booking.customer ? String(booking.customer) : '',
      senderId: currentUser?._id ? String(currentUser._id) : '',
      senderName: isOwner
        ? booking.workshopName || currentUser?.name || 'Workshop Hub'
        : currentUser?.name || booking.customerName || 'Customer',
      senderRole: isOwner ? 'business_owner' : 'customer',
      text: cleanText,
    });

    setDraftText('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(draftText);
  };

  const quickReplies = isOwner ? OWNER_QUICK_REPLIES : CUSTOMER_QUICK_REPLIES;

  return (
    <div className="fixed inset-0 z-50 !mt-0 flex justify-end bg-slate-950/50 backdrop-blur-[2px]">
      <div className="w-full max-w-md bg-white h-full shadow-floating border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-obsidian-950 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-400 shrink-0" />
              <h3 className="text-sm font-display font-bold truncate">
                Live Shop Chat • {booking.bookingCode}
              </h3>
            </div>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              {isOwner
                ? `${booking.customerName} • ${booking.vehicleDetails?.year || ''} ${
                    booking.vehicleDetails?.make || ''
                  } ${booking.vehicleDetails?.model || ''}`
                : `${booking.workshopName} • ${booking.bayAssigned || 'Service Bay'}`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                isSocketConnected
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              <Wifi className="w-3 h-3" />
              <span>{isSocketConnected ? 'Live' : 'Offline'}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close live chat drawer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Summary Strip */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
          <span>
            Status:{' '}
            <strong className="uppercase text-slate-900">
              {String(booking.status || '').replace('_', ' ')}
            </strong>
          </span>
          <span className="font-mono">
            {booking.scheduledDate} • {booking.timeSlot}
          </span>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10 space-y-2">
              <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-slate-800">
                Real-Time Work Order Channel Ready
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Send a live update between the Customer Portal and Business Hub Portal.
                Messages appear instantaneously across connected tabs.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isSelf =
                String(msg.senderId) === String(currentUser?._id) ||
                msg.senderRole === currentUser?.role;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-[10px] text-slate-500">
                    {msg.senderRole === 'business_owner' ? (
                      <Wrench className="w-3 h-3 text-indigo-600" />
                    ) : (
                      <User className="w-3 h-3 text-blue-600" />
                    )}
                    <span className="font-semibold text-slate-700">{msg.senderName}</span>
                    <span>•</span>
                    <span>
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-subtle ${
                      isSelf
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Replies */}
        <div className="px-4 py-2 border-t border-slate-200 bg-white flex flex-wrap gap-1.5">
          {quickReplies.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => sendMessage(preset)}
              className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[11px] text-slate-700 transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Type a live message..."
            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!draftText.trim()}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
