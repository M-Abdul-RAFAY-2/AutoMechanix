import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Send, MessageSquare, Wifi, Wrench, User, AlertCircle } from 'lucide-react';
import { connectSocket, getSocket, joinSocketRoom, leaveSocketRoom } from './socketClient';
import { apiRequest } from './apiClient';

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

const mergeMessages = (existing = [], incoming = []) => {
  const next = [...existing];
  incoming.forEach((msg) => {
    if (!msg || !msg.id) return;
    const matchIdx = next.findIndex(
      (m) =>
        m.id === msg.id ||
        (msg.clientTempId &&
          (m.id === msg.clientTempId || m.clientTempId === msg.clientTempId))
    );
    if (matchIdx !== -1) {
      next[matchIdx] = { ...msg, pending: false };
    } else {
      next.push({ ...msg, pending: false });
    }
  });
  return next;
};

export default function BookingChatDrawer({
  isOpen,
  onClose,
  booking,
  currentUser,
  isSocketConnected = false,
}) {
  const [messages, setMessages] = useState([]);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [liveConnected, setLiveConnected] = useState(Boolean(isSocketConnected));
  const messagesEndRef = useRef(null);

  const bookingId = booking?._id ? String(booking._id) : '';
  const isOwner = currentUser?.role === 'business_owner';

  const reconcileMessage = useCallback((tempId, serverMsg) => {
    if (!serverMsg) return;
    setMessages((prev) => {
      const idx = prev.findIndex(
        (m) =>
          m.id === serverMsg.id ||
          m.id === tempId ||
          (tempId && m.clientTempId === tempId)
      );
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = { ...serverMsg, pending: false };
        return copy;
      }
      return [...prev, { ...serverMsg, pending: false }];
    });
  }, []);

  useEffect(() => {
    setLiveConnected(Boolean(isSocketConnected));
  }, [isSocketConnected]);

  useEffect(() => {
    if (!isOpen || !bookingId) return undefined;

    let active = true;
    setMessages([]);
    setSendError('');

    const fetchHistoryFromRest = () =>
      apiRequest(`/bookings/${bookingId}/messages`)
        .then((res) => {
          if (!active) return;
          if (Array.isArray(res?.messages)) {
            setMessages((prev) => mergeMessages(prev, res.messages));
          }
        })
        .catch(() => {});

    fetchHistoryFromRest();

    const socket =
      (typeof connectSocket === 'function'
        ? connectSocket({
            userId: currentUser?._id ? String(currentUser._id) : '',
            workshopId: isOwner && currentUser?._id ? String(currentUser._id) : '',
          })
        : null) || (typeof getSocket === 'function' ? getSocket() : null);

    if (!socket) {
      setLiveConnected(false);
      return () => {
        active = false;
      };
    }

    setLiveConnected(Boolean(socket.connected || isSocketConnected));

    const handleHistory = (payload) => {
      if (String(payload?.bookingId) === bookingId && Array.isArray(payload.messages)) {
        setMessages((prev) => mergeMessages(prev, payload.messages));
      }
    };

    const handleIncomingMessage = (msg) => {
      if (String(msg?.bookingId) !== bookingId) return;
      setMessages((prev) => mergeMessages(prev, [msg]));
    };

    const joinPayload = {
      bookingId,
      workshopId: booking?.workshop ? String(booking.workshop) : '',
      userId: currentUser?._id ? String(currentUser._id) : '',
    };

    const handleConnect = () => {
      if (!active) return;
      setLiveConnected(true);
      socket.emit?.('room:join', joinPayload);
    };

    const handleDisconnect = () => {
      if (!active) return;
      setLiveConnected(false);
    };

    socket.on('booking:messages:history', handleHistory);
    socket.on('booking:message', handleIncomingMessage);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    const cancelPendingJoin = joinSocketRoom(joinPayload);

    return () => {
      active = false;
      cancelPendingJoin?.();
      socket.off('booking:messages:history', handleHistory);
      socket.off('booking:message', handleIncomingMessage);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      leaveSocketRoom({ bookingId });
    };
  }, [isOpen, bookingId, booking?.workshop, currentUser?._id, isOwner, isSocketConnected]);

  // Fallback sync when WebSocket is disconnected so chat stays functional
  useEffect(() => {
    if (!isOpen || !bookingId || liveConnected) return undefined;
    const intervalId = setInterval(() => {
      apiRequest(`/bookings/${bookingId}/messages`)
        .then((res) => {
          if (Array.isArray(res?.messages)) {
            setMessages((prev) => mergeMessages(prev, res.messages));
          }
        })
        .catch(() => {});
    }, 3000);
    return () => clearInterval(intervalId);
  }, [isOpen, bookingId, liveConnected]);

  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  if (!isOpen || !booking) return null;

  const sendMessage = async (textToSend) => {
    const cleanText = String(textToSend || '').trim();
    if (!cleanText || sending) return;

    const senderName = isOwner
      ? booking.workshopName || currentUser?.name || 'Workshop Hub'
      : currentUser?.name || booking.customerName || 'Customer';
    const senderRole = isOwner ? 'business_owner' : 'customer';
    const clientTempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticMsg = {
      id: clientTempId,
      clientTempId,
      bookingId,
      bookingCode: booking.bookingCode || '',
      workshopId: booking.workshop ? String(booking.workshop) : '',
      customerId: booking.customer ? String(booking.customer) : '',
      senderId: currentUser?._id ? String(currentUser._id) : '',
      senderName,
      senderRole,
      text: cleanText,
      timestamp: new Date().toISOString(),
      pending: true,
    };

    setSendError('');
    setMessages((prev) => [...prev, optimisticMsg]);
    setDraftText('');

    const sendViaRest = async () => {
      const res = await apiRequest(`/bookings/${bookingId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          text: cleanText,
          senderName,
          clientTempId,
        }),
      });
      if (res?.message) {
        reconcileMessage(clientTempId, res.message);
      }
      return res;
    };

    const socket =
      (typeof getSocket === 'function' ? getSocket() : null) ||
      (typeof connectSocket === 'function'
        ? connectSocket({
            userId: currentUser?._id ? String(currentUser._id) : '',
            workshopId: isOwner && currentUser?._id ? String(currentUser._id) : '',
          })
        : null);

    if (socket && socket.connected) {
      setSending(true);
      let settled = false;
      let ackTimer = null;

      const fallbackToRest = () => {
        if (settled) return;
        settled = true;
        sendViaRest()
          .catch((err) => {
            setMessages((prev) => prev.filter((m) => m.id !== clientTempId));
            setDraftText(cleanText);
            setSendError(err?.message || 'Unable to send message. Please try again.');
          })
          .finally(() => setSending(false));
      };

      ackTimer = setTimeout(fallbackToRest, 2500);

      try {
        socket.emit(
          'booking:message',
          {
            bookingId,
            bookingCode: booking.bookingCode,
            workshopId: booking.workshop ? String(booking.workshop) : '',
            customerId: booking.customer ? String(booking.customer) : '',
            senderId: currentUser?._id ? String(currentUser._id) : '',
            senderName,
            senderRole,
            text: cleanText,
            clientTempId,
          },
          (ack) => {
            clearTimeout(ackTimer);
            if (settled) return;
            settled = true;
            if (ack?.ok && ack.message) {
              reconcileMessage(clientTempId, ack.message);
              setSending(false);
            } else {
              sendViaRest()
                .catch((err) => {
                  setMessages((prev) => prev.filter((m) => m.id !== clientTempId));
                  setDraftText(cleanText);
                  setSendError(
                    ack?.message || err?.message || 'Unable to send message. Please try again.'
                  );
                })
                .finally(() => setSending(false));
            }
          }
        );
      } catch {
        clearTimeout(ackTimer);
        fallbackToRest();
      }
      return;
    }

    setSending(true);
    try {
      await sendViaRest();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== clientTempId));
      setDraftText(cleanText);
      setSendError(err?.message || 'Unable to send message. Please try again.');
    } finally {
      setSending(false);
    }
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
                liveConnected
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
              }`}
            >
              <Wifi className="w-3 h-3" />
              <span>{liveConnected ? 'Live' : 'Syncing'}</span>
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
                Messages are delivered in real time and saved to this work order.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isSelf =
                (Boolean(msg.senderId) &&
                  Boolean(currentUser?._id) &&
                  String(msg.senderId) === String(currentUser._id)) ||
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
                      {msg.pending
                        ? 'Sending...'
                        : new Date(msg.timestamp).toLocaleTimeString([], {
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
                    } ${msg.pending ? 'opacity-80' : ''}`}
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

        {/* Send Error Banner */}
        {sendError && (
          <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 text-rose-700 text-[11px] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{sendError}</span>
          </div>
        )}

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
            disabled={!draftText.trim() || sending}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Sending' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
