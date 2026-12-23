import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { CoupleProfile, ThemeMode } from '../types/memory';
import { parseLocalDate } from '../utils/memoryLogic';
import { CoupleScene2D } from './CoupleScene2D';

interface CharacterCustomizeModalProps {
  profile: CoupleProfile;
  themeMode: ThemeMode;
  onClose: () => void;
  onSave: (nextProfile: CoupleProfile) => void;
}

const HAIR_SWATCHES = ['#2a201c', '#3c2b26', '#6b4232', '#b07842', '#1d2230'];
const OUTFIT_SWATCHES = [
  '#4272c7',
  '#e04f6d',
  '#f2c94c',
  '#3e8e7e',
  '#d9822b',
  '#7b61c9',
  '#3a4559',
];
const SKIN_SWATCHES = ['#fae0cd', '#f6d2b5', '#f2c7a5', '#d9a47f', '#b87f5a', '#8c5a3e'];

export const CharacterCustomizeModal: React.FC<CharacterCustomizeModalProps> = ({
  profile,
  themeMode,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<CoupleProfile>(profile);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.partnerAName.trim() || !draft.partnerBName.trim()) {
      setError('Please enter both names so your characters have labels.');
      return;
    }
    if (!parseLocalDate(draft.startDate)) {
      setError('Please choose a valid anniversary start date.');
      return;
    }
    onSave({
      ...draft,
      partnerAName: draft.partnerAName.trim(),
      partnerBName: draft.partnerBName.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-line shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 id="customize-modal-title" className="text-xl font-semibold text-ink">
            Customize Our Characters
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-muted hover:text-ink hover:bg-wash-sky transition-colors"
            aria-label="Close character customizer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Live Preview */}
          <div className="h-56 rounded-xl overflow-hidden border border-line bg-wash-sky">
            <CoupleScene2D profile={draft} pose="hold-hands" compact themeMode={themeMode} />
          </div>

          {error && (
            <p className="text-sm text-coral" role="alert">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Partner A */}
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-ink">Left Character</h3>
              <div>
                <label htmlFor="partner-a-name" className="block text-xs font-medium text-muted mb-1">
                  Name
                </label>
                <input
                  id="partner-a-name"
                  type="text"
                  value={draft.partnerAName}
                  onChange={(e) => setDraft({ ...draft, partnerAName: e.target.value })}
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35"
                />
              </div>
              <div>
                <span className="block text-xs font-medium text-muted mb-1.5">Outfit Color</span>
                <div className="flex flex-wrap gap-2">
                  {OUTFIT_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDraft({ ...draft, partnerAOutfit: c })}
                      aria-label={`Set left outfit color ${c}`}
                      title={c === '#f2c94c' ? 'Yellow' : undefined}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        draft.partnerAOutfit === c ? 'border-ink scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted mb-1.5">Hair Color</span>
                <div className="flex flex-wrap gap-2">
                  {HAIR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDraft({ ...draft, partnerAHair: c })}
                      aria-label={`Set left hair color ${c}`}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        draft.partnerAHair === c ? 'border-ink scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted mb-1.5">Skin Tone</span>
                <div className="flex flex-wrap gap-2">
                  {SKIN_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDraft({ ...draft, partnerASkin: c })}
                      aria-label={`Set left skin tone ${c}`}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        draft.partnerASkin === c ? 'border-ink scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Partner B */}
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-ink">Right Character</h3>
              <div>
                <label htmlFor="partner-b-name" className="block text-xs font-medium text-muted mb-1">
                  Name
                </label>
                <input
                  id="partner-b-name"
                  type="text"
                  value={draft.partnerBName}
                  onChange={(e) => setDraft({ ...draft, partnerBName: e.target.value })}
                  className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35"
                />
              </div>
              <div>
                <span className="block text-xs font-medium text-muted mb-1.5">Outfit Color</span>
                <div className="flex flex-wrap gap-2">
                  {OUTFIT_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDraft({ ...draft, partnerBOutfit: c })}
                      aria-label={`Set right outfit color ${c}`}
                      title={c === '#f2c94c' ? 'Yellow' : undefined}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        draft.partnerBOutfit === c ? 'border-ink scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted mb-1.5">Outfit Style</span>
                <div
                  role="group"
                  aria-label="Right character outfit style"
                  className="inline-flex rounded-lg border border-line bg-paper p-0.5 gap-0.5"
                >
                  {(['dress', 'gown'] as const).map((style) => {
                    const active = (draft.partnerBOutfitStyle ?? 'dress') === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDraft({ ...draft, partnerBOutfitStyle: style })}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-coral text-white shadow-xs'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        {style === 'dress' ? 'Dress' : 'Gown'}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted mb-1.5">Hair Color</span>
                <div className="flex flex-wrap gap-2">
                  {HAIR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDraft({ ...draft, partnerBHair: c })}
                      aria-label={`Set right hair color ${c}`}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        draft.partnerBHair === c ? 'border-ink scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted mb-1.5">Skin Tone</span>
                <div className="flex flex-wrap gap-2">
                  {SKIN_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDraft({ ...draft, partnerBSkin: c })}
                      aria-label={`Set right skin tone ${c}`}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        draft.partnerBSkin === c ? 'border-ink scale-110' : 'border-white shadow-sm'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-line">
            <div>
              <label htmlFor="start-date" className="block text-xs font-medium text-muted mb-1">
                Journey Start Date
              </label>
              <input
                id="start-date"
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-coral/35"
              />
            </div>
            <div>
              <label htmlFor="hero-headline" className="block text-xs font-medium text-muted mb-1">
                Hero Headline
              </label>
              <input
                id="hero-headline"
                type="text"
                value={draft.headline}
                onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-muted hover:text-ink rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors whitespace-nowrap"
            >
              Save Characters
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
