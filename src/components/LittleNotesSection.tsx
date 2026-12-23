import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CoupleProfile, LoveNote } from '../types/memory';

interface LittleNotesSectionProps {
  notes: LoveNote[];
  profile: CoupleProfile;
  onAddNote: (note: Omit<LoveNote, 'id'>) => void;
  onDeleteNote: (id: string) => void;
}

const TINT_CLASSES: Record<LoveNote['tint'], string> = {
  rose: 'note-tint-rose',
  sky: 'note-tint-sky',
  butter: 'note-tint-butter',
  mint: 'note-tint-mint',
};

export const LittleNotesSection: React.FC<LittleNotesSectionProps> = ({
  notes,
  profile,
  onAddNote,
  onDeleteNote,
}) => {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [author, setAuthor] = useState<'partnerA' | 'partnerB'>('partnerA');
  const [tint, setTint] = useState<LoveNote['tint']>('rose');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || body.trim().length < 4) {
      setError('Please write both a short heading and a sweet note.');
      return;
    }
    const todayLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    onAddNote({
      author,
      title: title.trim(),
      body: body.trim(),
      dateLabel: `${todayLabel} Note`,
      tint,
    });
    setTitle('');
    setBody('');
    setError(null);
    setAdding(false);
  };

  return (
    <section id="notes" className="py-20 bg-wash-blush/55 border-t border-line">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium text-coral mb-2">Little Things &amp; Inside Jokes</p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink headline-balance">
              Small Notes We Keep
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 text-sm font-medium text-ink bg-surface border border-line hover:bg-wash-sky rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {adding ? 'Close Form' : 'Leave a Note'}
          </button>
        </div>

        {adding && (
          <form
            onSubmit={handleSubmit}
            className="mb-10 rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-4"
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="note-title" className="block text-xs font-medium text-muted mb-1">
                  Note Title
                </label>
                <input
                  id="note-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., Sharing the Last Fry"
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35"
                />
              </div>
              <div>
                <label htmlFor="note-author" className="block text-xs font-medium text-muted mb-1">
                  Written By
                </label>
                <select
                  id="note-author"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value as 'partnerA' | 'partnerB')}
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35"
                >
                  <option value="partnerA">{profile.partnerAName}</option>
                  <option value="partnerB">{profile.partnerBName}</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="note-body" className="block text-xs font-medium text-muted mb-1">
                Message
              </label>
              <textarea
                id="note-body"
                rows={2}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Write a tiny happy reminder..."
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35"
              />
            </div>
            {error && (
              <p className="text-xs text-coral" role="alert">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">Paper:</span>
                {(['rose', 'sky', 'butter', 'mint'] as LoveNote['tint'][]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTint(t)}
                    aria-label={`Select ${t} paper color`}
                    className={`w-6 h-6 rounded-full border ${TINT_CLASSES[t]} ${
                      tint === t ? 'ring-2 ring-ink ring-offset-1' : ''
                    }`}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors whitespace-nowrap"
              >
                Pin Note
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {notes.map((note) => {
            const authorName =
              note.author === 'partnerA' ? profile.partnerAName : profile.partnerBName;
            return (
              <article
                key={note.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 ${TINT_CLASSES[note.tint]} transition-transform duration-200 hover:-translate-y-0.5`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <p className="text-xs text-muted">
                      {authorName} · {note.dateLabel}
                    </p>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      className="text-muted/70 hover:text-coral transition-colors p-1 -m-1 rounded"
                      aria-label={`Delete note ${note.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h3 className="text-lg font-semibold text-ink mb-2">{note.title}</h3>
                  <p className="text-sm leading-relaxed text-body-copy">{note.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
