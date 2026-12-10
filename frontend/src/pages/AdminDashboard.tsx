import { Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiClient, getErrorMessage } from '../api/client';
import type { EventItem } from '../types';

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

export function AdminDashboard() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [seatsModalEvent, setSeatsModalEvent] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('10');
  const [seatsError, setSeatsError] = useState('');
  const [addingSeats, setAddingSeats] = useState(false);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setBannerError('');
    try {
      const res = await apiClient.get<{ events: EventItem[] }>('/events');
      setEvents(res.data.events);
    } catch (err) {
      setBannerError(getErrorMessage(err, 'Failed to load events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (event: EventItem) => {
    setEditingEvent(event);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toLocalDateTimeInput(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      totalSeats: String(event.totalSeats),
    });
    setFormError('');
    setModalOpen(true);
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
      setModalOpen(false);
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
        seatsToAdd: Number(seatsToAdd),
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
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141413]">
            Admin Box Office
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Create events, adjust capacity, and manage box-office inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#E04F33] hover:bg-[#C63E24] text-[#FFFFFF] text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Event</span>
        </button>
      </div>

      {bannerError && (
        <div className="mb-6 p-3.5 bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-sm">
          {bannerError}
        </div>
      )}

      {bannerSuccess && (
        <div className="mb-6 p-3.5 bg-[#ECFDF5] border border-[#6EE7B7] text-[#065F46] text-sm">
          {bannerSuccess}
        </div>
      )}

      <div className="bg-[#FFFFFF] border border-[#E2DDD5] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2DDD5] bg-[#F7F5F0]">
              <th className="py-3 px-4 text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                Code
              </th>
              <th className="py-3 px-4 text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                Event
              </th>
              <th className="py-3 px-4 text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                Date & Time
              </th>
              <th className="py-3 px-4 text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                Price
              </th>
              <th className="py-3 px-4 text-[11px] font-mono uppercase tracking-wider text-[#57534E]">
                Seats
              </th>
              <th className="py-3 px-4 text-[11px] font-mono uppercase tracking-wider text-[#57534E] text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2DDD5]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-sm text-[#57534E]">
                  Loading events...
                </td>
              </tr>
            ) : events.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-sm text-[#57534E]">
                  No events found. Create your first event to get started.
                </td>
              </tr>
            ) : (
              events.map((event) => (
                <tr key={event.id} className="hover:bg-[#F7F5F0]/50">
                  <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#141413]">
                    {event.eventCode}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-sm text-[#141413]">{event.name}</div>
                    <div className="text-xs text-[#57534E]">
                      {event.category} · {event.venue}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#57534E]">
                    {new Date(event.dateTime).toLocaleString('en-US', {
                      month: 'short',
                      day: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-sm text-[#141413]">
                    ${Number(event.ticketPrice).toFixed(2)}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#141413]">
                    {event.seatsAvailable} / {event.totalSeats}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSeatsModalEvent(event);
                          setSeatsToAdd('10');
                          setSeatsError('');
                        }}
                        title="Add seats"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-[#E2DDD5] bg-[#FFFFFF] hover:bg-[#F7F5F0] text-[#141413] cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>+Seats</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(event)}
                        title="Edit event"
                        className="p-1.5 border border-[#E2DDD5] bg-[#FFFFFF] hover:bg-[#F7F5F0] text-[#141413] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(event)}
                        title="Delete event"
                        className="p-1.5 border border-[#E2DDD5] bg-[#FFFFFF] hover:bg-[#FEF2F2] hover:border-[#FCA5A5] hover:text-[#991B1B] text-[#141413] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Event Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#141413]/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#E2DDD5]">
            <div className="px-6 py-4 border-b border-dashed border-[#E2DDD5] flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#141413]">
                {editingEvent ? `Edit ${editingEvent.eventCode}` : 'Create New Event'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#57534E] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-sm">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                    Event Code
                  </label>
                  <input
                    type="text"
                    required
                    value={form.eventCode}
                    onChange={(e) => setForm((f) => ({ ...f, eventCode: e.target.value }))}
                    placeholder="EVT-101"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="Concert"
                    className="w-full px-3 py-2 text-sm border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                  Event Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Midnight Jazz Quartet"
                  className="w-full px-3 py-2 text-sm border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                  Venue
                </label>
                <input
                  type="text"
                  required
                  value={form.venue}
                  onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
                  placeholder="Symphony Hall"
                  className="w-full px-3 py-2 text-sm border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                    Ticket Price ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.ticketPrice}
                    onChange={(e) => setForm((f) => ({ ...f, ticketPrice: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                    Total Seats
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.totalSeats}
                    onChange={(e) => setForm((f) => ({ ...f, totalSeats: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                    Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.dateTime}
                    onChange={(e) => setForm((f) => ({ ...f, dateTime: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#E2DDD5] bg-[#FFFFFF] text-[#141413] hover:bg-[#F7F5F0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold bg-[#E04F33] hover:bg-[#C63E24] disabled:opacity-60 text-[#FFFFFF] cursor-pointer"
                >
                  {submitting ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick-Add Seats Modal */}
      {seatsModalEvent && (
        <div className="fixed inset-0 z-50 bg-[#141413]/40 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#FFFFFF] border border-[#E2DDD5]">
            <div className="px-6 py-4 border-b border-dashed border-[#E2DDD5] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#141413]">
                Add Seats · {seatsModalEvent.eventCode}
              </h2>
              <button
                type="button"
                onClick={() => setSeatsModalEvent(null)}
                className="p-1 text-[#57534E] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSeats} className="p-6 space-y-4">
              {seatsError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-sm">
                  {seatsError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[#57534E] mb-1">
                  Seats to Add
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={seatsToAdd}
                  onChange={(e) => setSeatsToAdd(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#E2DDD5] focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSeatsModalEvent(null)}
                  className="px-4 py-2 text-sm font-medium border border-[#E2DDD5] bg-[#FFFFFF] text-[#141413] hover:bg-[#F7F5F0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSeats}
                  className="px-4 py-2 text-sm font-semibold bg-[#E04F33] hover:bg-[#C63E24] disabled:opacity-60 text-[#FFFFFF] cursor-pointer"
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
