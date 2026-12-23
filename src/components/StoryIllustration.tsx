import React, { useState } from 'react';
import type { MemoryStory } from '../types/memory';

interface StoryIllustrationProps {
  story: MemoryStory;
  className?: string;
}

/**
 * Renders the story photo or illustration completely uncropped (object-contain)
 * regardless of portrait, square, or panoramic aspect ratio, with a soft
 * fallback SVG vignette when no raster photo is present.
 */
export const StoryIllustration: React.FC<StoryIllustrationProps> = ({
  story,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (story.imageUrl && !failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-mat p-2 sm:p-3">
        <img
          src={story.imageUrl}
          alt={story.title}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`max-w-full max-h-full w-auto h-auto object-contain rounded-lg ${className}`}
        />
      </div>
    );
  }

  // Bespoke storybook SVG vignette (for Chapter 6 "Ordinary Mornings" or custom user stories)
  return (
    <div
      className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-[#eaf1fc] via-[#fcf7f8] to-[#fdf0d8] p-2 sm:p-3 ${className}`}
      aria-label={story.title}
    >
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid meet"
        className="max-w-full max-h-full w-full h-full rounded-lg"
        role="img"
        aria-label={story.title}
      >
        <defs>
          <linearGradient id="mornSun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff4cf" />
            <stop offset="100%" stopColor="#ffd7df" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#mornSun)" opacity="0.45" />
        {/* Window frame */}
        <rect x="115" y="42" width="170" height="170" rx="14" fill="#dcebff" stroke="#ffffff" strokeWidth="8" />
        <line x1="200" y1="42" x2="200" y2="212" stroke="#ffffff" strokeWidth="6" />
        <line x1="115" y1="128" x2="285" y2="128" stroke="#ffffff" strokeWidth="6" />
        {/* Soft Sun in window */}
        <circle cx="242" cy="88" r="24" fill="#ffe79a" />
        {/* Two Morning Clouds */}
        <ellipse cx="158" cy="96" rx="22" ry="10" fill="#ffffff" opacity="0.92" />
        <ellipse cx="174" cy="90" rx="15" ry="10" fill="#ffffff" opacity="0.92" />
        {/* Cozy Tabletop */}
        <rect x="40" y="212" width="320" height="88" rx="8" fill="#f7ebdc" />
        {/* Two Ceramic Mugs */}
        <g transform="translate(150, 178)">
          <rect x="0" y="16" width="34" height="32" rx="6" fill="#4272c7" />
          <path d="M 34 22 Q 46 24 44 36 Q 42 42 34 40" fill="none" stroke="#4272c7" strokeWidth="4" />
          <path d="M 10 8 Q 14 2 10 -4" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          <path d="M 22 6 Q 26 0 22 -6" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        </g>
        <g transform="translate(206, 178)">
          <rect x="0" y="16" width="34" height="32" rx="6" fill="#e04f6d" />
          <path d="M 34 22 Q 46 24 44 36 Q 42 42 34 40" fill="none" stroke="#e04f6d" strokeWidth="4" />
          <path d="M 12 8 Q 16 2 12 -4" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          <path d="M 24 6 Q 28 0 24 -6" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        </g>
        {/* Little Heart Above Mugs */}
        <path
          d="M 200 156 C 196 150 189 152 189 158 C 189 164 200 171 200 171 C 200 171 211 164 211 158 C 211 152 204 150 200 156 Z"
          fill="#e04f6d"
          opacity="0.85"
        />
        {/* Little Daisy Vase */}
        <g transform="translate(278, 172)">
          <ellipse cx="14" cy="44" rx="14" ry="18" fill="#dceaf7" />
          <line x1="14" y1="28" x2="6" y2="8" stroke="#6aa36c" strokeWidth="2.5" />
          <line x1="14" y1="28" x2="22" y2="12" stroke="#6aa36c" strokeWidth="2.5" />
          <circle cx="6" cy="6" r="7" fill="#ffffff" />
          <circle cx="6" cy="6" r="3" fill="#f5b841" />
          <circle cx="22" cy="10" r="6" fill="#ffd1dc" />
          <circle cx="22" cy="10" r="2.5" fill="#f5b841" />
        </g>
      </svg>
    </div>
  );
};
