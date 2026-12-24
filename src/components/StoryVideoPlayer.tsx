import React, { useEffect, useState } from 'react';
import { parseVideoSource } from '../utils/memoryLogic';

interface StoryVideoPlayerProps {
  videoId?: string;
  videoUrl?: string;
  videoName?: string;
  title: string;
  /** Optional direct object URL when previewing an unsaved upload in the editor */
  previewObjectUrl?: string;
  className?: string;
}

export const StoryVideoPlayer: React.FC<StoryVideoPlayerProps> = ({
  videoId,
  videoUrl,
  videoName,
  title,
  previewObjectUrl,
  className = '',
}) => {
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setLoadFailed(false);
  }, [videoId, previewObjectUrl, videoUrl]);

  const directSrc = previewObjectUrl || (videoId ? `/api/videos/${encodeURIComponent(videoId)}` : null);

  if (directSrc && !loadFailed) {
    return (
      <div className={`overflow-hidden rounded-xl border border-line bg-[#111520] ${className}`}>
        <video
          src={directSrc}
          controls
          playsInline
          preload="metadata"
          aria-label={`Video for ${title}`}
          onError={() => setLoadFailed(true)}
          className="w-full max-h-[380px] block bg-black"
        />
        {videoName && (
          <p className="px-3.5 py-2 text-xs text-white/80 bg-[#1a2030] truncate">
            {videoName}
          </p>
        )}
      </div>
    );
  }

  if (videoUrl) {
    const parsed = parseVideoSource(videoUrl);
    if (parsed.kind === 'embed' && parsed.src) {
      return (
        <div
          className={`overflow-hidden rounded-xl border border-line bg-black aspect-video ${className}`}
        >
          <iframe
            src={parsed.src}
            title={`Video for ${title}`}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      );
    }
    if (parsed.kind === 'direct' && parsed.src) {
      return (
        <div className={`overflow-hidden rounded-xl border border-line bg-black ${className}`}>
          <video
            src={parsed.src}
            controls
            playsInline
            preload="metadata"
            aria-label={`Video for ${title}`}
            className="w-full max-h-[380px] block bg-black"
          />
        </div>
      );
    }
  }

  if (loadFailed && videoId) {
    return (
      <div
        className={`rounded-xl border border-line bg-wash-blush px-4 py-6 text-center text-xs text-muted ${className}`}
      >
        This uploaded video could not be loaded right now. Click Edit to upload it again.
      </div>
    );
  }

  return null;
};
