import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2, X } from 'lucide-react';
import type { CoupleProfile, MemoryStory, ThemeMode } from '../types/memory';
import { formatReadableDate } from '../utils/memoryLogic';
import { CoupleScene2D } from './CoupleScene2D';
import { StoryIllustration } from './StoryIllustration';
import { StoryVideoPlayer } from './StoryVideoPlayer';

interface StoryReaderModalProps {
  story: MemoryStory;
  profile: CoupleProfile;
  themeMode: ThemeMode;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  onEdit: (story: MemoryStory) => void;
  onDelete: (id: string) => void;
}

export const StoryReaderModal: React.FC<StoryReaderModalProps> = ({
  story,
  profile,
  themeMode,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  onEdit,
  onDelete,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      if (e.key === 'ArrowRight' && hasNext) onNext();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, onPrev, onNext, hasPrev, hasNext]);

  const paragraphs = story.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-story-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-line shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside reader */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-surface/95 border-b border-line px-6 py-4">
          <div className="flex items-center gap-2 text-xs text-muted min-w-0 truncate">
            <span className="tabular-nums font-semibold text-coral">
              {story.monthLabel || `Month ${String(story.chapterNumber).padStart(2, '0')}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{story.category}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatReadableDate(story.date)}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(story)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink bg-wash-sky hover:bg-sky-soft rounded-lg transition-colors whitespace-nowrap"
              aria-label={`Edit ${story.title}`}
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(story.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-coral hover:bg-coral-soft rounded-lg transition-colors whitespace-nowrap"
              aria-label={`Delete ${story.title}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-muted hover:text-ink hover:bg-wash-sky transition-colors"
              aria-label="Close story reader"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Visual Header */}
        <div className="grid grid-cols-1 md:grid-cols-12 border-b border-line">
          <div className="md:col-span-8 h-72 md:h-80 overflow-hidden bg-mat">
            <StoryIllustration story={story} />
          </div>
          <div className="md:col-span-4 h-48 md:h-80 border-t md:border-t-0 md:border-l border-line bg-wash-blush overflow-hidden">
            <CoupleScene2D profile={profile} pose={story.moodPose} compact themeMode={themeMode} />
          </div>
        </div>

        {/* Written Narrative */}
        <div className="px-6 py-8 md:px-12 md:py-10">
          <p className="text-xs text-muted mb-2">
            {story.location}
            {story.songNote ? ` · ${story.songNote}` : ''}
          </p>
          <h2
            id="reader-story-title"
            className="text-2xl md:text-4xl font-semibold tracking-tight text-ink headline-balance mb-6"
          >
            {story.title}
          </h2>
          {(story.videoId || story.videoUrl) && (
            <div className="mb-8 max-w-2xl">
              <p className="text-xs font-medium text-coral mb-2">Month Video</p>
              <StoryVideoPlayer
                videoId={story.videoId}
                videoUrl={story.videoUrl}
                videoName={story.videoName}
                title={story.title}
              />
            </div>
          )}
          <div className="space-y-4 max-w-[68ch] text-[15px] md:text-base leading-relaxed text-body-copy">
            {paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        </div>

        {/* Footer Next / Prev Controls */}
        <div className="flex items-center justify-between gap-4 border-t border-line px-6 py-4 bg-paper">
          <button
            type="button"
            onClick={onPrev}
            disabled={!hasPrev}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-line bg-surface text-ink hover:bg-wash-sky disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous Story
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!hasNext}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-line bg-surface text-ink hover:bg-wash-sky disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            Next Story
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
