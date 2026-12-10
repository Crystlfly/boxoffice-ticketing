import { Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiClient, getErrorMessage } from '../api/client';
import type { BookingItem, EventItem } from '../types';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  totalSeats: string;
}

const EMPTY_FORM: EventFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: '',
  dateTime: '',
  ticketPrice: '',
  totalSeats: '',
};

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

function getTotalCapacity(ev: EventItem): number {
  const raw = (ev as EventItem & { capacity?: number }).capacity ?? ev.totalSeats ?? ev.seatsAvailable ?? 0;
  return Number(raw) || 0;
}

export function AdminDashboard() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');

  // Toolbar filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'past'>('all');

  // Slide-over drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Quick-add seats modal
  const [seatsModalEvent, setSeatsModalEvent] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('10');
  const [seatsError, setSeatsError] = useState('');
  const [addingSeats, setAddingSeats] = useState(false);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setBannerError('');
    try {
      const [eventsRes, bookingsRes] = await Promise.all([
        apiClient.get<{ events: EventItem[] }>('/events'),
        apiClient.get<{ bookings: BookingItem[] }>('/bookings/me').catch(() => ({
          data: { bookings: [] as BookingItem[] },
        })),
      ]);
      setEvents(eventsRes.data.events);
      setBookings(bookingsRes.data.bookings ?? []);
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Failed to load events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const soldByEventId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of bookings) {
      if (b.status === 'CONFIRMED') {
        const evId = String((b as BookingItem & { eventId?: string | number }).eventId ?? b.event?.id ?? '');
        const qty = Number((b as BookingItem & { tickets?: number }).tickets ?? b.ticketCount ?? 0);
        if (evId) {
          map[evId] = (map[evId] ?? 0) + qty;
        }
      }
    }
    return map;
  }, [bookings]);

  const kpis = useMemo(() => {
    const totalEvents = events.length;
    const activeBookings = events.reduce(
      (acc, ev) => acc + (soldByEventId[String(ev.id)] ?? 0),
      0
    );
    const grossRevenue = events.reduce(
      (acc, ev) => acc + (soldByEventId[String(ev.id)] ?? 0) * Number(ev.ticketPrice ?? 0),
      0
    );
    return { totalEvents, activeBookings, grossRevenue };
  }, [events, soldByEventId]);

  const categories = useMemo(() => {
    return Array.from(new Set(events.map((e) => e.category).filter(Boolean))).sort();
  }, [events]);

  const filteredEvents = useMemo(() => {
    const now = new Date();
    const q = searchQuery.trim().toLowerCase();

    return events.filter((ev) => {
      if (q) {
        const matches =
          ev.name.toLowerCase().includes(q) ||
          ev.venue.toLowerCase().includes(q) ||
          ev.eventCode.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all') {
        const isPast = new Date(ev.dateTime) <= now;
        if (statusFilter === 'upcoming' && isPast) return false;
        if (statusFilter === 'past' && !isPast) return false;
      }
      return true;
    });
  }, [events, searchQuery, categoryFilter, statusFilter]);

  const openCreateDrawer = () => {
    setEditingEvent(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEditDrawer = (event: EventItem) => {
    setEditingEvent(event);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toLocalDateTimeInput(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      totalSeats: String(Number(event.seatsAvailable ?? 0) + (soldByEventId[String(event.id)] ?? 0)),
    });
    setFormError('');
    setDrawerOpen(true);
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    setBannerError('');
    setBannerSuccess('');
    setSubmitting(true);

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      totalSeats: Number(form.totalSeats),
    };

    try {
      if (editingEvent) {
        await apiClient.put(`/events/${editingEvent.id}`, payload);
        setBannerSuccess(`Updated event "${payload.name}".`);
      } else {
        await apiClient.post('/events', payload);
        setBannerSuccess(`Created event "${payload.name}".`);
      }
      setDrawerOpen(false);
      await fetchEvents();
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to save event');
      setFormError(msg);
      setBannerError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (event: EventItem) => {
    setBannerError('');
    setBannerSuccess('');
    try {
      await apiClient.delete(`/events/${event.id}`);
      setEvents((prev) => prev.filter((item) => item.id !== event.id));
      setBannerSuccess(`Deleted event "${event.name}".`);
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Failed to delete event'));
    }
  };

  const handleAddSeats = async (e: FormEvent) => {
    e.preventDefault();
    if (!seatsModalEvent) return;
    setSeatsError('');
    setBannerError('');
    setBannerSuccess('');
    setAddingSeats(true);

    try {
      await apiClient.post(`/events/${seatsModalEvent.id}/add-seats`, {
        seats: Number(seatsToAdd),
      });
      setBannerSuccess(`Added ${seatsToAdd} seats to "${seatsModalEvent.name}".`);
      setSeatsModalEvent(null);
      await fetchEvents();
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to add seats');
      setSeatsError(msg);
      setBannerError(msg);
    } finally {
      setAddingSeats(false);
    }
  };

  return (
    <main className="max-w-[1240px] mx-auto px-8 sm:px-12 lg:px-20 py-10">
      <div className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#D4AF37] mb-2">
          Box Office Ledger
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#FAFAFA]">
          Event Management
        </h1>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-[#111114] border border-[#27272A] rounded-lg p-5">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
            Total Events
          </span>
          <span className="block font-mono text-3xl font-semibold text-[#FAFAFA] mt-2">
            {kpis.totalEvents}
          </span>
        </div>

        <div className="bg-[#111114] border border-[#27272A] rounded-lg p-5">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
            Active Bookings
          </span>
          <span className="block font-mono text-3xl font-semibold text-[#FAFAFA] mt-2">
            {kpis.activeBookings}
          </span>
        </div>

        <div className="bg-[#111114] border border-[#27272A] rounded-lg p-5">
          <span className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
            Gross Revenue
          </span>
          <span className="block font-mono text-3xl font-semibold text-[#D4AF37] mt-2">
            ${kpis.grossRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-[#111114] border border-[#27272A] rounded-lg p-3 mb-6 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, venue, code..."
              className="w-full pl-9 pr-3 py-2 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] placeholder-[#52525B] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37] cursor-pointer"
          >
            <option value="all">Category: All</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'upcoming' | 'past')}
            aria-label="Filter by status"
            className="px-3 py-2 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37] cursor-pointer"
          >
            <option value="all">Status: All</option>
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateDrawer}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] text-sm font-semibold transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ Create Event</span>
        </button>
      </div>

      {bannerError && (
        <div className="mb-6 p-3.5 rounded-md bg-red-950/40 border border-red-900/60 text-red-300 text-sm">
          {bannerError}
        </div>
      )}

      {bannerSuccess && (
        <div className="mb-6 p-3.5 rounded-md bg-emerald-950/30 border border-emerald-800/60 text-emerald-300 text-sm">
          {bannerSuccess}
        </div>
      )}

      {/* Event Management Table */}
      <div className="bg-[#111114] border border-[#27272A] rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#27272A]">
              <th className="py-3.5 px-5 font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                Event & Venue
              </th>
              <th className="py-3.5 px-5 font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                Genre
              </th>
              <th className="py-3.5 px-5 font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                Capacity / Sold
              </th>
              <th className="py-3.5 px-5 font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                Price
              </th>
              <th className="py-3.5 px-5 font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A]">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm text-[#A1A1AA]">
                  Loading events...
                </td>
              </tr>
            ) : filteredEvents.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm text-[#A1A1AA]">
                  No events match your filters.
                </td>
              </tr>
            ) : (
              filteredEvents.map((event) => {
                const sold = soldByEventId[String(event.id)] ?? 0;
                const avail = Number(event.seatsAvailable ?? 0);
                const totalCap = avail + sold;
                const pct = totalCap > 0 ? Math.min(100, (sold / totalCap) * 100) : 0;

                return (
                  <tr key={event.id} className="hover:bg-[#141417] transition-colors">
                    <td className="py-4 px-5">
                      <div className="font-serif text-base font-medium text-[#FAFAFA]">
                        {event.name}
                      </div>
                      <div className="text-xs text-[#A1A1AA] mt-0.5">
                        {event.venue} <span className="mx-1 text-[#52525B]">•</span>{' '}
                        <span className="font-mono">
                          {new Date(event.dateTime).toLocaleString('en-US', {
                            month: 'short',
                            day: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          })}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-5 text-sm text-[#A1A1AA]">{event.category}</td>

                    <td className="py-4 px-5">
                      <div className="w-40">
                        <div className="flex items-center justify-between font-mono text-xs text-[#FAFAFA] mb-1.5">
                          <span>
                            {sold} / {totalCap}
                          </span>
                          <span className="text-[#A1A1AA]">{Math.round(pct)}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#27272A] overflow-hidden">
                          <div
                            className="h-full bg-[#D4AF37] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-5 font-mono text-sm text-[#FAFAFA]">
                      ${Number(event.ticketPrice).toFixed(2)}
                    </td>

                    <td className="py-4 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSeatsModalEvent(event);
                            setSeatsToAdd('10');
                            setSeatsError('');
                          }}
                          title="Add seats"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium border border-[#27272A] bg-[#09090B] hover:border-[#D4AF37]/60 text-[#FAFAFA] cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>+Seats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDrawer(event)}
                          title="Edit event"
                          className="p-1.5 rounded border border-[#27272A] bg-[#09090B] hover:border-[#3F3F46] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(event)}
                          title="Delete event"
                          className="p-1.5 rounded border border-[#27272A] bg-[#09090B] hover:border-red-900/60 hover:text-red-400 text-[#A1A1AA] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Right-hand Slide-Over Form */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-[#111114] border-l border-[#27272A] h-full flex flex-col">
            <div className="px-6 py-5 border-b border-[#27272A] flex items-center justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#D4AF37]">
                  {editingEvent ? 'Edit Event' : 'New Event'}
                </p>
                <h2 className="font-serif text-xl font-semibold text-[#FAFAFA] mt-0.5">
                  {editingEvent ? editingEvent.name : 'Create Playbill Entry'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-6 space-y-4 overflow-y-auto flex-1">
              {formError && (
                <div className="p-3 rounded-md bg-red-950/40 border border-red-900/60 text-red-300 text-sm">
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Event Code
                </label>
                <input
                  type="text"
                  required
                  value={form.eventCode}
                  onChange={(e) => setForm((f) => ({ ...f, eventCode: e.target.value }))}
                  placeholder="EVT-101"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm font-mono text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Midnight Jazz Quartet"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Venue
                </label>
                <input
                  type="text"
                  required
                  value={form.venue}
                  onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
                  placeholder="Symphony Hall"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Genre
                </label>
                <input
                  type="text"
                  required
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="Jazz"
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Date & Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.dateTime}
                  onChange={(e) => setForm((f) => ({ ...f, dateTime: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm font-mono text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                    Total Capacity
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.totalSeats}
                    onChange={(e) => setForm((f) => ({ ...f, totalSeats: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm font-mono text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                    Ticket Price ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.ticketPrice}
                    onChange={(e) => setForm((f) => ({ ...f, ticketPrice: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm font-mono text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#27272A] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 rounded-md text-sm font-medium border border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-md text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#09090B] cursor-pointer"
                >
                  {submitting ? 'Saving...' : '+ Save Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick-Add Seats Modal */}
      {seatsModalEvent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#111114] border border-[#27272A] rounded-lg">
            <div className="px-6 py-4 border-b border-[#27272A] flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-[#FAFAFA]">
                Add Seats · {seatsModalEvent.eventCode}
              </h2>
              <button
                type="button"
                onClick={() => setSeatsModalEvent(null)}
                className="p-1 text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSeats} className="p-6 space-y-4">
              {seatsError && (
                <div className="p-3 rounded-md bg-red-950/40 border border-red-900/60 text-red-300 text-sm">
                  {seatsError}
                </div>
              )}

              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                  Seats to Add
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={seatsToAdd}
                  onChange={(e) => setSeatsToAdd(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-sm font-mono text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSeatsModalEvent(null)}
                  className="px-4 py-2 rounded-md text-sm font-medium border border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSeats}
                  className="px-4 py-2 rounded-md text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#09090B] cursor-pointer"
                >
                  {addingSeats ? 'Adding...' : 'Add Seats'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
