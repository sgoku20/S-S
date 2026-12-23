import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { FavoritePlace } from '../types/memory';
import { calculateExactDuration, formatReadableDate } from '../utils/memoryLogic';

interface JourneySummaryRowProps {
  startDate: string;
  storyCount: number;
  places: FavoritePlace[];
  onAddPlace: (name: string, note?: string) => void;
  onUpdatePlace: (id: string, name: string, note?: string) => void;
  onDeletePlace: (id: string) => void;
}

type ExpandedPanel = 'none' | 'timer' | 'places';

const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

export const JourneySummaryRow: React.FC<JourneySummaryRowProps> = ({
  startDate,
  storyCount,
  places,
  onAddPlace,
  onUpdatePlace,
  onDeletePlace,
}) => {
  const [expanded, setExpanded] = useState<ExpandedPanel>('none');
  const [now, setNow] = useState<Date>(() => new Date());

  // Add place form state
  const [newPlaceName, setNewPlaceName] = useState('');
  const [newPlaceNote, setNewPlaceNote] = useState('');
  const [placeError, setPlaceError] = useState<string | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNote, setEditNote] = useState('');

  useEffect(() => {
    if (expanded !== 'timer') return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [expanded]);

  const duration = calculateExactDuration(startDate, now);

  const togglePanel = (panel: 'timer' | 'places') => {
    setExpanded((prev) => (prev === panel ? 'none' : panel));
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaceName.trim();
    if (trimmed.length < 2) {
      setPlaceError('Enter a place name (at least 2 characters).');
      return;
    }
    setPlaceError(null);
    onAddPlace(trimmed, newPlaceNote.trim() || undefined);
    setNewPlaceName('');
    setNewPlaceNote('');
  };

  const beginEdit = (place: FavoritePlace) => {
    setEditingId(place.id);
    setEditName(place.name);
    setEditNote(place.note ?? '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditNote('');
  };

  const commitEdit = (id: string) => {
    const trimmed = editName.trim();
    if (trimmed.length < 2) return;
    onUpdatePlace(id, trimmed, editNote.trim() || undefined);
    cancelEdit();
  };

  const timeSegments = [
    { label: 'Years', value: pad2(duration.years) },
    { label: 'Months', value: pad2(duration.months) },
    { label: 'Days', value: pad2(duration.days) },
    { label: 'Hours', value: pad2(duration.hours) },
    { label: 'Mins', value: pad2(duration.minutes) },
    { label: 'Secs', value: pad2(duration.seconds) },
  ];

  return (
    <div className="mt-10 pt-8 border-t border-line">
      {/* Clean 3-Column Summary Row (Latest Month removed) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {/* Column 1: Days Together + View more full live timer */}
        <div className="flex flex-col items-start">
          <p className="text-xs text-muted mb-1">Days Together</p>
          <p className="font-display text-3xl sm:text-4xl font-semibold text-ink tabular-nums">
            {duration.totalDays.toLocaleString()}
          </p>
          <p className="text-xs text-muted mt-1 tabular-nums">
            {duration.years} {duration.years === 1 ? 'year' : 'years'} · {duration.months}{' '}
            {duration.months === 1 ? 'month' : 'months'}
          </p>
          <button
            type="button"
            onClick={() => togglePanel('timer')}
            aria-expanded={expanded === 'timer'}
            data-testid="toggle-timer-view-more"
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-coral hover:text-coral-hover transition-colors cursor-pointer"
          >
            {expanded === 'timer' ? 'Hide countdown' : 'View more'}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                expanded === 'timer' ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Column 2: Months Written (updates live as chapters are added/removed) */}
        <div className="flex flex-col items-start">
          <p className="text-xs text-muted mb-1">Months Written</p>
          <p
            className="font-display text-3xl sm:text-4xl font-semibold text-ink tabular-nums"
            data-testid="stat-story-count"
          >
            {storyCount}
          </p>
          <p className="text-xs text-muted mt-1 tabular-nums">
            {storyCount === 0
              ? 'Write your first chapter'
              : storyCount === 1
                ? '1 monthly story saved'
                : `${storyCount} monthly stories saved`}
          </p>
        </div>

        {/* Column 3: Favorite Places + View more editable list */}
        <div className="flex flex-col items-start">
          <p className="text-xs text-muted mb-1">Favorite Places</p>
          <p
            className="font-display text-3xl sm:text-4xl font-semibold text-ink tabular-nums"
            data-testid="stat-places-count"
          >
            {places.length}
          </p>
          <p className="text-xs text-muted mt-1">
            {places.length === 1 ? '1 spot saved together' : 'Spots saved together'}
          </p>
          <button
            type="button"
            onClick={() => togglePanel('places')}
            aria-expanded={expanded === 'places'}
            data-testid="toggle-places-view-more"
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-coral hover:text-coral-hover transition-colors cursor-pointer"
          >
            {expanded === 'places' ? 'Hide places' : 'View more'}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                expanded === 'places' ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Expandable Detail Panels */}
      <AnimatePresence initial={false} mode="wait">
        {expanded === 'timer' && (
          <motion.div
            key="timer-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            data-testid="full-countdown-panel"
            className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <h2 className="text-base sm:text-lg font-semibold text-ink">
                Every Moment Together
              </h2>
              <p className="text-xs text-muted tabular-nums">
                Counting live since {formatReadableDate(startDate)}
              </p>
            </div>

            <div
              className="flex flex-wrap items-center justify-between sm:justify-start gap-y-4 gap-x-2 sm:gap-x-3"
              aria-live="polite"
            >
              {timeSegments.map((seg, idx) => (
                <React.Fragment key={seg.label}>
                  <div className="min-w-[54px] sm:min-w-[70px]">
                    <p className="font-display text-2xl sm:text-4xl font-semibold text-ink tabular-nums leading-none">
                      {seg.value}
                    </p>
                    <p className="text-[11px] font-medium text-muted mt-1.5 uppercase tracking-wider">
                      {seg.label}
                    </p>
                  </div>
                  {idx < timeSegments.length - 1 && (
                    <span
                      className="font-display text-xl sm:text-3xl font-semibold text-coral -mt-5 select-none"
                      aria-hidden="true"
                    >
                      :
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </motion.div>
        )}

        {expanded === 'places' && (
          <motion.div
            key="places-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            data-testid="favorite-places-panel"
            className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs space-y-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-coral shrink-0" />
                <h2 className="text-base sm:text-lg font-semibold text-ink">
                  Places We&rsquo;ve Been
                </h2>
              </div>
              <p className="text-xs text-muted">
                Add new place names or edit existing memories anytime
              </p>
            </div>

            {/* Add New Place Inline Form */}
            <form
              onSubmit={handleAddSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
            >
              <input
                type="text"
                value={newPlaceName}
                onChange={(e) => {
                  setNewPlaceName(e.target.value);
                  if (placeError) setPlaceError(null);
                }}
                placeholder="Add a place name (e.g., Marine Drive)"
                aria-label="New favorite place name"
                className="flex-1 rounded-lg border border-line bg-paper px-3.5 py-2 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-coral/35"
              />
              <input
                type="text"
                value={newPlaceNote}
                onChange={(e) => setNewPlaceNote(e.target.value)}
                placeholder="Short note (optional)"
                aria-label="Optional note about this place"
                className="sm:w-56 rounded-lg border border-line bg-paper px-3.5 py-2 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-coral/35"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Place
              </button>
            </form>
            {placeError && (
              <p className="text-xs text-coral -mt-2" role="alert">
                {placeError}
              </p>
            )}

            {/* Editable Places List */}
            {places.length === 0 ? (
              <p className="text-sm text-muted py-2">
                No places added yet. Type a favorite spot above to start your list.
              </p>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {places.map((place) => {
                  const isEditing = editingId === place.id;
                  return (
                    <li
                      key={place.id}
                      className="rounded-xl border border-line bg-paper/75 px-3.5 py-3 flex flex-col gap-2"
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitEdit(place.id);
                              } else if (e.key === 'Escape') {
                                cancelEdit();
                              }
                            }}
                            aria-label="Edit place name"
                            autoFocus
                            className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-coral/35"
                          />
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitEdit(place.id);
                              } else if (e.key === 'Escape') {
                                cancelEdit();
                              }
                            }}
                            placeholder="Optional note"
                            aria-label="Edit place note"
                            className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-muted focus:outline-none focus:ring-2 focus:ring-coral/35"
                          />
                          <div className="flex items-center justify-end gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={cancelEdit}
                              aria-label="Cancel editing place"
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-muted hover:text-ink rounded-md cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => commitEdit(place.id)}
                              aria-label={`Save place ${editName || place.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-coral hover:bg-coral-hover rounded-md cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink break-words">
                              {place.name}
                            </p>
                            {place.note && (
                              <p className="text-xs text-muted mt-0.5 break-words">
                                {place.note}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => beginEdit(place)}
                              aria-label={`Edit place ${place.name}`}
                              className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-wash-sky transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePlace(place.id)}
                              aria-label={`Delete place ${place.name}`}
                              className="p-1.5 rounded-md text-muted hover:text-coral hover:bg-wash-blush transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
