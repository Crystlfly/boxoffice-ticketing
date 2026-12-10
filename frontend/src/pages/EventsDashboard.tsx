import { Calendar, MapPin, Minus, Plus, RotateCcw, Search, Ticket } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiClient, getErrorMessage } from '../api/client';
import type { EventItem, EventSearchParams } from '../types';

const EMPTY_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EventsDashboard() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchParams>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [bookingId, setBookingId] = useState<string | null>(null);

  const fetchAllEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get<{ events: EventItem[] }>('/events');
      setEvents(res.data.events);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllEvents();
  }, [fetchAllEvents]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setFeedback(null);

    const params: Record<string, string> = {};
    (Object.entries(filters) as [keyof EventSearchParams, string][]).forEach(([key, value]) => {
      if (value && value.trim() !== '') {
        params[key] = value.trim();
      }
    });

    try {
      if (Object.keys(params).length === 0) {
        const res = await apiClient.get<{ events: EventItem[] }>('/events');
        setEvents(res.data.events);
      } else {
        const res = await apiClient.get<{ events: EventItem[] }>('/events/search', { params });
        setEvents(res.data.events);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to search events'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setFeedback(null);
    fetchAllEvents();
  };

  const getQty = (event: EventItem) => {
    const current = quantities[event.id] ?? 1;
    if (event.seatsAvailable <= 0) return 0;
    return Math.min(Math.max(1, current), event.seatsAvailable);
  };

  const updateQty = (event: EventItem, delta: number) => {
    const next = Math.min(Math.max(1, getQty(event) + delta), event.seatsAvailable);
    setQuantities((prev) => ({ ...prev, [event.id]: next }));
  };

  const handleBook = async (event: EventItem) => {
    const ticketCount = getQty(event);
    if (ticketCount <= 0) return;

    setBookingId(event.id);
    setFeedback(null);
    try {
      await apiClient.post(`/events/${event.id}/book`, { ticketCount });
      setFeedback({
        type: 'success',
        message: `Booked ${ticketCount} ticket${ticketCount > 1 ? 's' : ''} for ${event.name} (${event.eventCode}).`,
      });
      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? { ...item, seatsAvailable: Math.max(0, item.seatsAvailable - ticketCount) }
            : item
        )
      );
      setQuantities((prev) => ({ ...prev, [event.id]: 1 }));
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Could not complete booking'),
      });
    } finally {
      setBookingId(null);
    }
  };

  const now = new Date();

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141413]">
          Box Office Events
        </h1>
        <p className="text-sm text-[#57534E] mt-1">
          Browse live performances, filter by venue or date, and reserve your passes.
        </p>
      </div>

      {/* Compact horizontal filter strip */}
      <form
        onSubmit={handleSearch}
        className="bg-[#FFFFFF] border border-[#E2DDD5] p-4 mb-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
              Name
            </label>
            <input
              type="text"
              value={filters.name}
              onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
              placeholder="Event name"
              className="w-full px-2.5 py-1.5 text-sm bg-[#FFFFFF] border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
              Venue
            </label>
            <input
              type="text"
              value={filters.venue}
              onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
              placeholder="Hall or city"
              className="w-full px-2.5 py-1.5 text-sm bg-[#FFFFFF] border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
              Category
            </label>
            <input
              type="text"
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              placeholder="Music, Theater..."
              className="w-full px-2.5 py-1.5 text-sm bg-[#FFFFFF] border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
              End Date
            </label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
              Min Price
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice}
              onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
              placeholder="0"
              className="w-full px-2.5 py-1.5 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
              Max Price
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice}
              onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
              placeholder="500"
              className="w-full px-2.5 py-1.5 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#141413] hover:bg-[#2A2A28] text-[#FFFFFF] text-sm font-medium transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Filter</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Reset filters"
              className="inline-flex items-center justify-center p-2 border border-[#E2DDD5] bg-[#FFFFFF] hover:bg-[#F7F5F0] text-[#141413] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </form>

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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 bg-[#FFFFFF] border border-[#E2DDD5] animate-pulse p-5"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E2DDD5] p-12 text-center">
          <Ticket className="w-8 h-8 mx-auto text-[#57534E] mb-3" />
          <p className="text-base font-medium text-[#141413]">No events match your criteria</p>
          <p className="text-sm text-[#57534E] mt-1">
            Try adjusting your filters or resetting to view all scheduled events.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((event) => {
            const eventDate = new Date(event.dateTime);
            const isPast = eventDate <= now;
            const isSoldOut = event.seatsAvailable === 0;
            const isDisabled = isPast || isSoldOut || bookingId === event.id;
            const qty = getQty(event);

            return (
              <article
                key={event.id}
                className="bg-[#FFFFFF] border border-[#E2DDD5] flex flex-col justify-between"
              >
                {/* Top Ticket Stub */}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 bg-[#F7F5F0] border border-[#E2DDD5] text-[#141413]">
                      {event.eventCode}
                    </span>
                    <span className="text-xs font-medium uppercase tracking-wider text-[#57534E]">
                      {event.category}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold tracking-tight text-[#141413] leading-snug">
                    {event.name}
                  </h2>

                  <div className="mt-3 space-y-1.5 text-sm text-[#57534E]">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatDateTime(event.dateTime)}</span>
                    </div>
                  </div>
                </div>

                {/* Perforated Divider */}
                <div className="border-t border-dashed border-[#E2DDD5]" />

                {/* Bottom Booking Stub */}
                <div className="p-5 bg-[#FFFFFF] flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                        Price
                      </span>
                      <span className="font-mono text-lg font-bold text-[#141413]">
                        ${Number(event.ticketPrice).toFixed(2)}
                      </span>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-block font-mono text-xs px-2.5 py-1 border ${
                          isSoldOut
                            ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                            : event.seatsAvailable <= 10
                              ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                              : 'bg-[#F7F5F0] border-[#E2DDD5] text-[#141413]'
                        }`}
                      >
                        {isSoldOut
                          ? 'SOLD OUT'
                          : `${event.seatsAvailable} / ${event.totalSeats} seats`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="inline-flex items-center border border-[#E2DDD5] bg-[#F7F5F0]">
                      <button
                        type="button"
                        disabled={isPast || isSoldOut || qty <= 1}
                        onClick={() => updateQty(event, -1)}
                        className="p-2 text-[#141413] hover:bg-[#E2DDD5]/50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        aria-label="Decrease ticket count"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center font-mono text-sm font-semibold text-[#141413]">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={isPast || isSoldOut || qty >= event.seatsAvailable}
                        onClick={() => updateQty(event, 1)}
                        className="p-2 text-[#141413] hover:bg-[#E2DDD5]/50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        aria-label="Increase ticket count"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handleBook(event)}
                      className="flex-1 py-2 px-4 bg-[#E04F33] hover:bg-[#C63E24] disabled:bg-[#E2DDD5] disabled:text-[#57534E] text-[#FFFFFF] text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {bookingId === event.id
                        ? 'Booking...'
                        : isPast
                          ? 'Event Passed'
                          : isSoldOut
                            ? 'Sold Out'
                            : 'Book'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
