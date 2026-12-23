import React, { useEffect, useState } from 'react';
import { getVideoBlob } from '../utils/videoStore';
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
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (previewObjectUrl || !videoId) {
      setBlobUrl(null);
      setMissing(false);
      setLoading(false);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setMissing(false);

    getVideoBlob(videoId).then((blob) => {
      if (!active) return;
      if (blob) {
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      } else {
        setMissing(true);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [videoId, previewObjectUrl]);

  const directLocalSrc = previewObjectUrl || blobUrl;

  if (directLocalSrc) {
    return (
      <div className={`overflow-hidden rounded-xl border border-line bg-[#111520] ${className}`}>
        <video
          src={directLocalSrc}
          controls
          playsInline
          preload="metadata"
          aria-label={`Video for ${title}`}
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

  if (loading) {
    return (
      <div
        className={`rounded-xl border border-line bg-wash-sky px-4 py-8 text-center text-xs text-muted ${className}`}
      >
        Loading video...
      </div>
    );
  }

  if (missing) {
    return (
      <div
        className={`rounded-xl border border-line bg-wash-blush px-4 py-6 text-center text-xs text-muted ${className}`}
      >
        This local video isn&rsquo;t stored in this browser anymore. Click Edit to upload it again.
      </div>
    );
  }

  return null;
};
