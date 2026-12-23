import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Pencil } from 'lucide-react';
import type { MemoryStory } from '../types/memory';
import { formatReadableDate } from '../utils/memoryLogic';
import { StoryIllustration } from './StoryIllustration';

interface MemoryCardProps {
  story: MemoryStory;
  index: number;
  onOpen: (story: MemoryStory) => void;
  onEdit: (story: MemoryStory) => void;
}

const POSE_LABELS: Record<MemoryStory['moodPose'], string> = {
  wave: 'Waving hello',
  'hold-hands': 'Holding hands',
  walk: 'Strolling together',
  jump: 'Celebrating',
};

export const MemoryCard: React.FC<MemoryCardProps> = ({ story, index, onOpen, onEdit }) => {
  const isReversed = index % 2 === 1;
  const label = story.monthLabel || `Month ${String(story.chapterNumber).padStart(2, '0')}`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-6 lg:gap-8 rounded-2xl bg-surface/95 border border-line p-4 sm:p-5 transition-shadow hover:shadow-md"
    >
      {/* Illustration Column — full uncropped photo fit for any aspect ratio */}
      <div
        className={`lg:col-span-6 overflow-hidden rounded-xl bg-mat h-[280px] sm:h-[340px] lg:h-[360px] flex items-center justify-center ${
          isReversed ? 'lg:order-2' : 'lg:order-1'
        }`}
      >
        <StoryIllustration
          story={story}
          className="transition-transform duration-500 hover:scale-[1.015]"
        />
      </div>

      {/* Editorial Story Column */}
      <div
        className={`lg:col-span-6 flex flex-col justify-center px-1 sm:px-3 py-2 ${
          isReversed ? 'lg:order-1' : 'lg:order-2'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted mb-3">
          <span className="tabular-nums font-semibold text-coral">
            {label}
          </span>
          <span aria-hidden="true">·</span>
          <span>{story.category}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatReadableDate(story.date)}</span>
        </div>

        <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink headline-balance mb-3">
          {story.title}
        </h3>

        <p className="text-[15px] leading-relaxed text-body-copy max-w-[54ch] mb-4">
          {story.excerpt}
        </p>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted mb-6">
          <span>{story.location}</span>
          <span aria-hidden="true">·</span>
          <span>{POSE_LABELS[story.moodPose]}</span>
          {(story.videoId || story.videoUrl) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-coral font-medium">Includes video</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onOpen(story)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-ink bg-wash-sky hover:bg-sky-soft rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40"
            aria-label={`Read story: ${story.title}`}
          >
            Read Month
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(story)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-muted hover:text-ink bg-surface border border-line hover:bg-wash-sky rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/40"
            aria-label={`Edit ${label} and upload photo or video`}
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit &amp; Media
          </button>
        </div>
      </div>
    </motion.article>
  );
};
