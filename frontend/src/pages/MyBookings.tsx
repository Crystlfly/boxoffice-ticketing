import { Calendar, Download, QrCode, Search, Ticket, Wallet } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiClient, getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { BookingItem } from '../types';

type PassFilterTab = 'all' | 'upcoming' | 'past_cancelled';

function formatMonthHeader(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleString('en-US', { month: 'long' }).toUpperCase()} ${d.getFullYear()}`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatShortRef(id: string | number): string {
  const str = String(id ?? '');
  return str.length > 6
    ? `BK-${str.slice(-4).toUpperCase()}`
    : `BK-${str.padStart(4, '0').toUpperCase()}`;
}

function getPassCount(booking: BookingItem): number {
  return Number((booking as BookingItem & { tickets?: number }).tickets ?? booking.ticketCount ?? 1);
}

export function MyBookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<PassFilterTab>('all');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get<{ bookings: BookingItem[] }>('/bookings/me');
      setBookings(res.data.bookings);
      if (res.data.bookings.length > 0) {
        setSelectedBookingId((prev) => prev ?? res.data.bookings[0].id);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load bookings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleCancel = async (booking: BookingItem) => {
    setCancellingId(booking.id);
    setFeedback(null);
    try {
      const res = await apiClient.post<{ booking: BookingItem }>(`/bookings/${booking.id}/cancel`);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id ? { ...item, status: res.data.booking.status } : item
        )
      );
      setFeedback({
        type: 'success',
        message: `Cancelled pass ${formatShortRef(booking.id)} for ${booking.event.name}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Failed to cancel booking'),
      });
    } finally {
      setCancellingId(null);
    }
  };

  const now = new Date();

  const summary = useMemo(() => {
    const active = bookings.filter((b) => b.status === 'CONFIRMED');
    const total = active.reduce((acc, b) => acc + Number(b.totalPrice), 0);
    return { count: active.length, total };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      const eventDate = new Date(b.event.dateTime);
      const isUpcoming = b.status === 'CONFIRMED' && eventDate > now;

      if (activeTab === 'upcoming' && !isUpcoming) return false;
      if (activeTab === 'past_cancelled' && isUpcoming) return false;

      if (q) {
        const ref = formatShortRef(b.id).toLowerCase();
        const matches =
          b.event.name.toLowerCase().includes(q) ||
          b.event.venue.toLowerCase().includes(q) ||
          String(b.id).toLowerCase().includes(q) ||
          ref.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [bookings, searchQuery, activeTab, now]);

  const groupedByMonth = useMemo(() => {
    const groups: { month: string; items: BookingItem[] }[] = [];
    for (const b of filteredBookings) {
      const monthLabel = formatMonthHeader(b.event.dateTime);
      const existing = groups.find((g) => g.month === monthLabel);
      if (existing) {
        existing.items.push(b);
      } else {
        groups.push({ month: monthLabel, items: [b] });
      }
    }
    return groups;
  }, [filteredBookings]);

  const selectedBooking = useMemo(
    () =>
      filteredBookings.find((b) => b.id === selectedBookingId) ??
      bookings.find((b) => b.id === selectedBookingId) ??
      filteredBookings[0] ??
      null,
    [filteredBookings, bookings, selectedBookingId]
  );

  return (
    <main className="max-w-[1240px] mx-auto px-8 sm:px-12 lg:px-20 py-10">
      {/* Header & Filter Bar */}
      <div className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#D4AF37] mb-2">
          Pass Ledger
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#FAFAFA]">
          My Bookings
        </h1>
      </div>

      <div className="bg-[#111114] border border-[#27272A] rounded-lg p-3 mb-8 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event, venue, or BK-XXXX..."
              className="w-full pl-9 pr-3 py-2 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] placeholder-[#52525B] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="inline-flex rounded-md border border-[#27272A] bg-[#09090B] p-0.5">
            {(
              [
                { id: 'all', label: 'All Passes' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'past_cancelled', label: 'Past & Cancelled' },
              ] as { id: PassFilterTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="font-mono text-xs text-[#A1A1AA] px-2 whitespace-nowrap">
          {summary.count} active {summary.count === 1 ? 'pass' : 'passes'} • $
          {summary.total.toFixed(2)} total
        </div>
      </div>

      {feedback && (
        <div
          className={`mb-6 p-3.5 rounded-md border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
              : 'bg-red-950/40 border-red-900/60 text-red-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {error && (
        <div className="mb-6 p-3.5 rounded-md bg-red-950/40 border border-red-900/60 text-red-300 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-32 bg-[#111114] border border-[#27272A] rounded-lg animate-pulse"
              />
            ))}
          </div>
          <div className="lg:col-span-4 h-96 bg-[#111114] border border-[#27272A] rounded-lg animate-pulse" />
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-[#111114] border border-[#27272A] rounded-lg p-14 text-center">
          <Ticket className="w-8 h-8 mx-auto text-[#D4AF37] mb-3 opacity-80" />
          <p className="font-serif text-xl text-[#FAFAFA]">No passes found</p>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Reserve tickets from the Events playbill to see your passes here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left: 68% Pass List */}
          <div className="w-full lg:w-[68%] space-y-8">
            {groupedByMonth.map((group) => (
              <section key={group.month}>
                <div className="flex items-center gap-4 mb-3">
                  <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#A1A1AA] shrink-0">
                    {group.month}
                  </h2>
                  <div className="h-px flex-1 bg-[#27272A]" />
                </div>

                <div className="space-y-3">
                  {group.items.map((booking) => {
                    const eventDate = new Date(booking.event.dateTime);
                    const canCancel = booking.status === 'CONFIRMED' && eventDate > now;
                    const isSelected = selectedBooking?.id === booking.id;

                    return (
                      <article
                        key={booking.id}
                        className={`border rounded-lg bg-[#111114] p-4 transition-colors ${
                          isSelected
                            ? 'border-[#D4AF37]/60'
                            : 'border-[#27272A] hover:border-[#3F3F46]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-start gap-4 min-w-0">
                            <div className="hidden sm:flex w-14 h-11 rounded bg-[#18181B] border border-[#27272A] items-center justify-center shrink-0">
                              <Calendar className="w-4 h-4 text-[#D4AF37]" />
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#09090B] border border-[#27272A] text-[#A1A1AA]">
                                  REF: {formatShortRef(booking.id)}
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA]">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      booking.status === 'CONFIRMED'
                                        ? 'bg-[#10B981]'
                                        : 'bg-red-500/80'
                                    }`}
                                  />
                                  {booking.status}
                                </span>
                              </div>

                              <h3 className="font-serif text-lg font-medium text-[#FAFAFA] truncate">
                                {booking.event.name}
                              </h3>
                              <p className="text-xs text-[#A1A1AA] mt-0.5 truncate">
                                {booking.event.venue} <span className="mx-1 text-[#52525B]">•</span>{' '}
                                {booking.event.category} <span className="mx-1 text-[#52525B]">•</span>{' '}
                                <span className="font-mono">{formatDateTime(booking.event.dateTime)}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            <span className="font-mono text-xs px-2.5 py-1 rounded bg-[#09090B] border border-[#27272A] text-[#FAFAFA]">
                              {getPassCount(booking)} {getPassCount(booking) === 1 ? 'Pass' : 'Passes'} • $
                              {Number(booking.totalPrice).toFixed(2)}
                            </span>

                            <div className="flex items-center gap-3">
                              {canCancel && (
                                <button
                                  type="button"
                                  disabled={cancellingId === booking.id}
                                  onClick={() => handleCancel(booking)}
                                  className="text-xs text-red-400 hover:text-red-300 disabled:opacity-50 cursor-pointer"
                                >
                                  {cancellingId === booking.id ? 'Cancelling...' : 'Cancel'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedBookingId(booking.id)}
                                className="text-xs font-medium text-[#D4AF37] hover:underline cursor-pointer"
                              >
                                View Pass →
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {/* Right: 32% Sticky Pass Details Inspector */}
          {selectedBooking && (
            <aside
              id="printable-pass"
              className="w-full lg:w-[32%] lg:sticky lg:top-24 bg-[#111114] border border-[#27272A] rounded-lg overflow-hidden"
            >
              <div className="h-1 w-full bg-[#D4AF37]" />

              <div className="p-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs text-[#D4AF37]">
                      {formatShortRef(selectedBooking.id)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA]">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selectedBooking.status === 'CONFIRMED' ? 'bg-[#10B981]' : 'bg-red-500/80'
                        }`}
                      />
                      {selectedBooking.status}
                    </span>
                  </div>

                  <h2 className="font-serif text-2xl font-semibold text-[#FAFAFA] leading-snug">
                    {selectedBooking.event.name}
                  </h2>
                  <p className="text-sm text-[#A1A1AA] mt-1">{selectedBooking.event.venue}</p>
                  <p className="font-mono text-xs text-[#A1A1AA] mt-1">
                    {formatDateTime(selectedBooking.event.dateTime)}
                  </p>
                </div>

                {/* Clean QR / Venue Scan Box */}
                <div className="bg-[#09090B] border border-[#27272A] rounded-lg p-5 flex flex-col items-center justify-center text-center">
                  <div className="w-24 h-24 rounded border border-[#27272A] bg-[#111114] flex items-center justify-center mb-3">
                    <QrCode className="w-14 h-14 text-[#FAFAFA]" />
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-[#A1A1AA]">
                    Present at Venue Gate
                  </span>
                  <span className="font-mono text-xs text-[#D4AF37] mt-1">
                    {selectedBooking.event.eventCode}
                  </span>
                </div>

                {/* Metadata Ledger */}
                <div className="border-t border-[#27272A] pt-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Holder</span>
                    <span className="text-[#FAFAFA] font-medium">{user?.name ?? 'Guest'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Seats</span>
                    <span className="font-mono text-[#FAFAFA]">
                      {getPassCount(selectedBooking)}{' '}
                      {getPassCount(selectedBooking) === 1 ? 'Pass' : 'Passes'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Total Paid</span>
                    <span className="font-mono font-semibold text-[#FAFAFA]">
                      ${Number(selectedBooking.totalPrice).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Inspector Actions */}
                <div className="no-print pt-2 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md border border-[#D4AF37] text-[#D4AF37] hover:bg-[#D4AF37]/10 text-sm font-medium transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Pass</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFeedback({
                        type: 'success',
                        message: `Pass ${formatShortRef(selectedBooking.id)} ready for mobile wallet.`,
                      })
                    }
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-[#FAFAFA] text-sm font-medium transition-colors cursor-pointer"
                  >
                    <Wallet className="w-4 h-4 text-[#A1A1AA]" />
                    <span>Add to Wallet</span>
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
