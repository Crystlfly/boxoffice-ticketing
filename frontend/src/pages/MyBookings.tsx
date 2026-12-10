import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient, getErrorMessage } from '../api/client';
import type { BookingItem } from '../types';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MyBookings() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get<{ bookings: BookingItem[] }>('/bookings/me');
      setBookings(res.data.bookings);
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
        prev.map((item) => (item.id === booking.id ? { ...item, status: res.data.booking.status } : item))
      );
      setFeedback({
        type: 'success',
        message: `Cancelled booking for ${booking.event.name}.`,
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

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141413]">
          My Bookings
        </h1>
        <p className="text-sm text-[#57534E] mt-1">
          Your confirmed passes and reservation history.
        </p>
      </div>

      {feedback && (
        <div
          className={`mb-6 p-3.5 border text-sm ${
            feedback.type === 'success'
              ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {error && (
        <div className="mb-6 p-3.5 bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-40 bg-[#FFFFFF] border border-[#E2DDD5] animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E2DDD5] p-12 text-center">
          <Ticket className="w-8 h-8 mx-auto text-[#57534E] mb-3" />
          <p className="text-base font-medium text-[#141413]">No bookings yet</p>
          <p className="text-sm text-[#57534E] mt-1">
            Reserve tickets from the Events page to see your passes here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventDate = new Date(booking.event.dateTime);
            const canCancel = booking.status === 'CONFIRMED' && eventDate > now;

            return (
              <article
                key={booking.id}
                className="bg-[#FFFFFF] border border-[#E2DDD5]"
              >
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5 mb-2">
                      <span className="font-mono text-xs font-semibold px-2 py-0.5 bg-[#F7F5F0] border border-[#E2DDD5] text-[#141413]">
                        {booking.event.eventCode}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold px-2 py-0.5 border ${
                          booking.status === 'CONFIRMED'
                            ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
                            : 'bg-[#F7F5F0] border-[#E2DDD5] text-[#57534E]'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold tracking-tight text-[#141413]">
                      {booking.event.name}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#57534E]">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        {booking.event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDateTime(booking.event.dateTime)}
                      </span>
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0">
                    <span className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                      Total Paid
                    </span>
                    <span className="font-mono text-xl font-bold text-[#141413]">
                      ${Number(booking.totalPrice).toFixed(2)}
                    </span>
                    <span className="block font-mono text-xs text-[#57534E] mt-0.5">
                      {booking.ticketCount} ticket{booking.ticketCount > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                <div className="border-t border-dashed border-[#E2DDD5]" />

                <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFFFF]">
                  <span className="font-mono text-xs text-[#57534E]">
                    Booked on {formatDateTime(booking.bookedAt)}
                  </span>

                  <button
                    type="button"
                    disabled={!canCancel || cancellingId === booking.id}
                    onClick={() => handleCancel(booking)}
                    className="px-4 py-1.5 text-sm font-medium border border-[#E2DDD5] bg-[#FFFFFF] text-[#141413] hover:bg-[#FEF2F2] hover:border-[#FCA5A5] hover:text-[#991B1B] disabled:opacity-45 disabled:hover:bg-[#FFFFFF] disabled:hover:border-[#E2DDD5] disabled:hover:text-[#141413] transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
