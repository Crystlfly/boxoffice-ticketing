import { Calendar, Check, ChevronDown, MapPin, Minus, Plus, Search, Ticket, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiClient, getErrorMessage } from '../api/client';
import type { EventItem } from '../types';

type DateRangeFilter = 'all' | '7d' | '30d';
type SortOption = 'soonest' | 'price_asc' | 'price_desc' | 'availability';

function formatPlaybillDate(iso: string): { dayLine: string; timeLine: string } {
  const d = new Date(iso);
  const month = d.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  const day = String(d.getDate()).padStart(2, '0');
  const weekday = d.toLocaleString('en-US', { weekday: 'short' }).toUpperCase();
  const time = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return {
    dayLine: `${month} ${day} / ${weekday}`,
    timeLine: time,
  };
}

function formatMonthHeader(iso: string): string {
  const d = new Date(iso);
  const month = d.toLocaleString('en-US', { month: 'long' }).toUpperCase();
  const year = d.getFullYear();
  return `${month} ${year}`;
}

export function EventsDashboard() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Command Filter Bar state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [genrePopoverOpen, setGenrePopoverOpen] = useState(false);
  const [genreSearch, setGenreSearch] = useState('');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('soonest');

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const resetQtyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setGenrePopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedEventId(null);
        setFeedback(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const allGenres = useMemo(() => {
    const unique = Array.from(new Set(events.map((ev) => ev.category).filter(Boolean)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [events]);

  const filteredPopoverGenres = useMemo(() => {
    const q = genreSearch.trim().toLowerCase();
    if (!q) return allGenres;
    return allGenres.filter((g) => g.toLowerCase().includes(q));
  }, [allGenres, genreSearch]);

  const toggleGenre = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const filteredAndSortedEvents = useMemo(() => {
    const now = new Date();
    const q = searchQuery.trim().toLowerCase();

    const filtered = events.filter((ev) => {
      if (q) {
        const matches =
          ev.name.toLowerCase().includes(q) ||
          ev.venue.toLowerCase().includes(q) ||
          ev.category.toLowerCase().includes(q) ||
          ev.eventCode.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (selectedGenres.length > 0 && !selectedGenres.includes(ev.category)) {
        return false;
      }

      if (dateRange !== 'all') {
        const evDate = new Date(ev.dateTime);
        const diffDays = (evDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
        if (diffDays < 0) return false;
        if (dateRange === '7d' && diffDays > 7) return false;
        if (dateRange === '30d' && diffDays > 30) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.ticketPrice) - Number(b.ticketPrice);
      if (sortBy === 'price_desc') return Number(b.ticketPrice) - Number(a.ticketPrice);
      if (sortBy === 'availability') return b.seatsAvailable - a.seatsAvailable;
      return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
    });
  }, [events, searchQuery, selectedGenres, dateRange, sortBy]);

  const groupedByMonth = useMemo(() => {
    const groups: { month: string; items: EventItem[] }[] = [];
    for (const ev of filteredAndSortedEvents) {
      const monthLabel = formatMonthHeader(ev.dateTime);
      const existing = groups.find((g) => g.month === monthLabel);
      if (existing) {
        existing.items.push(ev);
      } else {
        groups.push({ month: monthLabel, items: [ev] });
      }
    }
    return groups;
  }, [filteredAndSortedEvents]);

  const getQty = (event: EventItem) => {
    const current = quantities[event.id] ?? 1;
    if (event.seatsAvailable <= 0) return 0;
    return Math.min(Math.max(1, current), event.seatsAvailable);
  };

  const updateQty = (event: EventItem, delta: number) => {
    if (resetQtyTimeoutRef.current) {
      clearTimeout(resetQtyTimeoutRef.current);
      resetQtyTimeoutRef.current = null;
    }
    const next = Math.min(Math.max(1, getQty(event) + delta), event.seatsAvailable);
    setQuantities((prev) => ({ ...prev, [event.id]: next }));
  };

  const handleBook = async (event: EventItem) => {
    const ticketCount = getQty(event);
    if (ticketCount <= 0) return;

    setBookingId(event.id);
    setFeedback(null);
    try {
      await apiClient.post(`/events/${event.id}/book`, { tickets: ticketCount });
      setFeedback({
        type: 'success',
        message: `Reserved ${ticketCount} ${ticketCount === 1 ? 'pass' : 'passes'} for ${event.name} (${event.eventCode}).`,
      });
      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? { ...item, seatsAvailable: Math.max(0, item.seatsAvailable - ticketCount) }
            : item
        )
      );
      
      if (resetQtyTimeoutRef.current) clearTimeout(resetQtyTimeoutRef.current);
      resetQtyTimeoutRef.current = setTimeout(() => {
        setQuantities((prev) => ({ ...prev, [event.id]: 1 }));
      }, 1800);

    } catch (err) {
      setFeedback({
        type: 'error',
        message: getErrorMessage(err, 'Could not complete booking'),
      });
    } finally {
      setBookingId(null);
    }
  };

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  const now = new Date();

  return (
    <main className="max-w-[1240px] mx-auto px-8 sm:px-12 lg:px-20 py-10">
      {/* Page Header */}
      <div className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#D4AF37] mb-2">
          Season Playbill
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#FAFAFA]">
          Upcoming Performances
        </h1>
      </div>

      {/* Single-Line Scalable Command Filter Bar */}
      <div className="bg-[#111114] border border-[#27272A] rounded-lg p-3 mb-10 flex flex-wrap lg:flex-nowrap items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events, artists, venues..."
            className="w-full pl-9 pr-3 py-2 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] placeholder-[#52525B] focus:outline-none focus:border-[#D4AF37] transition-colors"
          />
        </div>

        {/* Multi-Select Genres Popover */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setGenrePopoverOpen((o) => !o)}
            className="inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-md bg-[#09090B] border border-[#27272A] hover:border-[#3F3F46] text-sm text-[#FAFAFA] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              Genres ({selectedGenres.length === 0 ? 'All' : selectedGenres.length})
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
          </button>

          {genrePopoverOpen && (
            <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-[#141417] border border-[#27272A] rounded-lg shadow-2xl z-40 p-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#27272A]">
                <input
                  type="text"
                  value={genreSearch}
                  onChange={(e) => setGenreSearch(e.target.value)}
                  placeholder="Filter genres..."
                  className="flex-1 px-2.5 py-1.5 rounded bg-[#09090B] border border-[#27272A] text-xs text-[#FAFAFA] placeholder-[#52525B] focus:outline-none focus:border-[#D4AF37]"
                />
                {selectedGenres.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedGenres([])}
                    className="text-xs font-mono text-[#D4AF37] hover:underline px-1.5 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {filteredPopoverGenres.length === 0 ? (
                <p className="text-xs text-[#A1A1AA] py-3 text-center">No genres found</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                  {filteredPopoverGenres.map((genre) => {
                    const checked = selectedGenres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        onClick={() => toggleGenre(genre)}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded text-left text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#D4AF37]/15 text-[#FAFAFA] border border-[#D4AF37]/40'
                            : 'text-[#A1A1AA] hover:bg-[#1C1C21] hover:text-[#FAFAFA] border border-transparent'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#09090B]'
                              : 'border-[#3F3F46]'
                          }`}
                        >
                          {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        <span className="truncate">{genre}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Date Dropdown */}
        <select
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
          aria-label="Date range"
          className="px-3 py-2 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37] cursor-pointer"
        >
          <option value="all">Date: All</option>
          <option value="7d">Next 7 Days</option>
          <option value="30d">Next 30 Days</option>
        </select>

        {/* Sort Dropdown */}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          aria-label="Sort events"
          className="px-3 py-2 rounded-md bg-[#09090B] border border-[#27272A] text-sm text-[#FAFAFA] focus:outline-none focus:border-[#D4AF37] cursor-pointer"
        >
          <option value="soonest">Sort: Soonest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="availability">Availability</option>
        </select>

        {/* Total Count */}
        <div className="ml-auto font-mono text-xs text-[#A1A1AA] whitespace-nowrap px-2">
          {filteredAndSortedEvents.length}{' '}
          {filteredAndSortedEvents.length === 1 ? 'event' : 'events'} found
        </div>
      </div>

      {/* {feedback && (
        <div
          className={`mb-6 p-3.5 rounded-md border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
              : 'bg-red-950/40 border-red-900/60 text-red-300'
          }`}
        >
          {feedback.message}
        </div>
      )} */}

      {error && (
        <div className="mb-6 p-3.5 rounded-md bg-red-950/40 border border-red-900/60 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Chronological Playbill List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 bg-[#111114] border border-[#27272A] rounded-lg animate-pulse"
            />
          ))}
        </div>
      ) : groupedByMonth.length === 0 ? (
        <div className="bg-[#111114] border border-[#27272A] rounded-lg p-14 text-center">
          <Ticket className="w-8 h-8 mx-auto text-[#D4AF37] mb-3 opacity-80" />
          <p className="font-serif text-xl text-[#FAFAFA]">No performances match your selection</p>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Adjust your search, genre selection, or date window to view the full playbill.
          </p>
        </div>
      ) : (
        <div
          className={
            selectedEvent
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start'
              : 'w-full'
          }
        >
          {/* Left: Chronological Playbill List */}
          <div className={selectedEvent ? 'lg:col-span-7 space-y-10' : 'space-y-10'}>
            {groupedByMonth.map((group) => (
              <section key={group.month}>
                {/* Month Header */}
                <div className="flex items-center gap-4 mb-3">
                  <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#A1A1AA] shrink-0">
                    — {group.month}
                  </h2>
                  <div className="h-px flex-1 bg-[#27272A]" />
                </div>

                {/* Event Rows */}
                <div className="divide-y divide-[#27272A]">
                  {group.items.map((event) => {
                    const isSoldOut = event.seatsAvailable === 0;
                    const isSelected = selectedEvent?.id === event.id;
                    const { dayLine, timeLine } = formatPlaybillDate(event.dateTime);

                    return (
                      <article
                        key={event.id}
                        onClick={() => {
                          setFeedback(null);
                          setSelectedEventId((prev) => (prev === event.id ? null : event.id));
                        }}
                        className={`group flex items-center justify-between gap-4 py-4 px-3 -mx-3 border rounded-lg transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#D4AF37] bg-[#141310]'
                            : 'border-transparent border-b-[#27272A] hover:border-[#D4AF37]/45 hover:bg-[#141310]'
                        }`}
                      >
                        {/* Left: Date/Time + 4:3 Icon Frame + Serif Title + Venue/Genre */}
                        <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
                          <div className="w-24 sm:w-28 shrink-0 font-mono">
                            <div className="text-xs font-semibold text-[#FAFAFA] tracking-wide">
                              {dayLine}
                            </div>
                            <div className="text-xs text-[#A1A1AA] mt-0.5">{timeLine}</div>
                          </div>

                          <div className="hidden sm:flex w-16 h-12 rounded bg-[#18181B] border border-[#27272A] items-center justify-center shrink-0">
                            <Calendar className="w-4 h-4 text-[#D4AF37]" />
                          </div>

                          <div className="min-w-0">
                            <h3 className="font-serif text-lg sm:text-xl font-medium text-[#FAFAFA] truncate">
                              {event.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5 truncate">
                              {event.venue} <span className="mx-1.5 text-[#52525B]">•</span>{' '}
                              {event.category}
                            </p>
                          </div>
                        </div>

                        {/* Right: Availability + Tabular Price */}
                        <div className="flex flex-col sm:flex-row sm:items-center items-end gap-1.5 sm:gap-6 shrink-0">
                          <div className="flex items-center gap-2 text-xs font-mono">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isSoldOut ? 'bg-red-500' : 'bg-[#10B981]'
                              }`}
                            />
                            <span className={isSoldOut ? 'text-red-400' : 'text-[#A1A1AA]'}>
                              {isSoldOut ? 'Sold out' : `${event.seatsAvailable} seats left`}
                            </span>
                          </div>

                          <div className="font-mono text-base font-semibold text-[#FAFAFA] w-20 text-right">
                            ${Number(event.ticketPrice).toFixed(2)}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {/* Right: Sticky Vertical Event Details & Booking Panel */}
          {selectedEvent && (
            <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[#111114] border border-[#27272A] rounded-lg overflow-hidden">
              <div className="h-[2px] bg-[#D4AF37]" />

              {/* Header */}
              <div className="px-6 py-4 border-b border-[#27272A] flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D4AF37]">
                  EVENT DETAILS
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEventId(null);
                    setFeedback(null);
                  }}
                  className="p-1 rounded text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#18181B] transition-colors cursor-pointer"
                  aria-label="Close event details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 16:9 Banner Header */}
              <div className="aspect-video w-full bg-[#18181B] border-b border-[#27272A] relative flex flex-col items-center justify-center p-6 text-center overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-[#D4AF37]/10 via-transparent to-[#09090B]/80 pointer-events-none" />
                <Ticket className="w-8 h-8 text-[#D4AF37] mb-2 relative z-10 opacity-90" />
                <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#A1A1AA] relative z-10">
                  {selectedEvent.eventCode}
                </span>
              </div>

              {/* Body */}
              <div className="p-6 space-y-5">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D4AF37] mb-1.5">
                    {selectedEvent.category}
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#FAFAFA] leading-snug">
                    {selectedEvent.name}
                  </h2>
                </div>

                <div className="space-y-2 text-xs text-[#A1A1AA] border-y border-[#27272A] py-3.5">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                    <span className="text-[#FAFAFA]">{selectedEvent.venue}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                    <span className="font-mono">
                      {new Date(selectedEvent.dateTime).toLocaleString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      })}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Reserved seating for {selectedEvent.name} at {selectedEvent.venue}. Passes are
                  issued immediately to your ledger with a verifiable entry reference.
                </p>

                {/* Pricing & Seat Breakdown */}
                <div className="bg-[#09090B] border border-[#27272A] rounded-md p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Price per pass</span>
                    <span className="font-mono font-semibold text-[#FAFAFA]">
                      ${Number(selectedEvent.ticketPrice).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Availability</span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[#FAFAFA]">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          selectedEvent.seatsAvailable === 0 ? 'bg-red-500' : 'bg-[#10B981]'
                        }`}
                      />
                      {selectedEvent.seatsAvailable === 0
                        ? 'Sold out'
                        : `${selectedEvent.seatsAvailable} seats remaining`}
                    </span>
                  </div>
                </div>

                {/* Quantity Stepper & Confirm Booking */}
                {(() => {
                  const isPast = new Date(selectedEvent.dateTime) <= now;
                  const isSoldOut = selectedEvent.seatsAvailable === 0;
                  const isDisabled = isPast || isSoldOut || bookingId === selectedEvent.id;
                  const qty = getQty(selectedEvent);
                  const total = Number(selectedEvent.ticketPrice) * qty;

                  return (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono uppercase tracking-wider text-[#A1A1AA]">
                          Passes
                        </span>
                        <div className="inline-flex items-center rounded-md border border-[#27272A] bg-[#09090B]">
                          <button
                            type="button"
                            disabled={isPast || isSoldOut || qty <= 1}
                            onClick={() => updateQty(selectedEvent, -1)}
                            className="p-2 text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            aria-label="Decrease ticket count"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-9 text-center font-mono text-xs font-semibold text-[#FAFAFA]">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={isPast || isSoldOut || qty >= selectedEvent.seatsAvailable}
                            onClick={() => updateQty(selectedEvent, 1)}
                            className="p-2 text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            aria-label="Increase ticket count"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono text-[#A1A1AA] pt-1">
                        <span>
                          Total ({qty} {qty === 1 ? 'Pass' : 'Passes'})
                        </span>
                        <span className="text-sm font-semibold text-[#FAFAFA]">
                          ${total.toFixed(2)}
                        </span>
                      </div>

                      {feedback && (
                        <div
                          className={`p-3 rounded-md border text-xs leading-relaxed ${
                            feedback.type === 'success'
                              ? 'bg-emerald-950/35 border-emerald-800/60 text-emerald-300'
                              : 'bg-red-950/40 border-red-900/60 text-red-300'
                          }`}
                        >
                          {feedback.message}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleBook(selectedEvent)}
                        className="w-full py-2.5 px-4 rounded-md bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-40 text-[#09090B] text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        {bookingId === selectedEvent.id
                          ? 'Confirming...'
                          : isPast
                            ? 'Performance Passed'
                            : isSoldOut
                              ? 'Sold Out'
                              : 'Confirm Booking →'}
                      </button>
                    </div>
                  );
                })()}
              </div>
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
