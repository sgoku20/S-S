import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Video, X } from 'lucide-react';
import type {
  CharacterPose,
  MemoryCategory,
  MemoryDraft,
  MemoryStory,
  MemoryValidationErrors,
} from '../types/memory';
import { readAndCompressImage } from '../utils/imageUpload';
import {
  MEMORY_CATEGORIES,
  hasValidationErrors,
  parseVideoSource,
  validateMemoryDraft,
} from '../utils/memoryLogic';
import {
  deleteVideoRemote,
  fetchAppConfig,
  uploadImageFromDataUrl,
  uploadVideoRemote,
} from '../utils/api';
import { validateVideoFile } from '../utils/videoStore';
import { StoryVideoPlayer } from './StoryVideoPlayer';

interface StoryEditorModalProps {
  initialStory: MemoryStory | null;
  suggestedMonthNumber: number;
  suggestedDate?: string;
  onClose: () => void;
  onSave: (draft: MemoryDraft, existingId?: string) => Promise<void> | void;
}

const POSE_OPTIONS: { value: CharacterPose; label: string }[] = [
  { value: 'wave', label: 'Waving Hello' },
  { value: 'hold-hands', label: 'Holding Hands' },
  { value: 'walk', label: 'Walking Together' },
  { value: 'jump', label: 'Happy Jump' },
];

export const StoryEditorModal: React.FC<StoryEditorModalProps> = ({
  initialStory,
  suggestedMonthNumber,
  suggestedDate = '2026-05-12',
  onClose,
  onSave,
}) => {
  const [maxVideoBytes, setMaxVideoBytes] = useState(15 * 1024 * 1024);
  const [maxVideoLabel, setMaxVideoLabel] = useState('15 MB');
  const defaultMonthLabel =
    initialStory?.monthLabel ??
    `Month ${String(initialStory?.chapterNumber ?? suggestedMonthNumber).padStart(2, '0')}`;

  const [monthLabel, setMonthLabel] = useState(defaultMonthLabel);
  const [title, setTitle] = useState(initialStory?.title ?? '');
  const [date, setDate] = useState(initialStory?.date ?? suggestedDate);
  const [location, setLocation] = useState(initialStory?.location ?? '');
  const [category, setCategory] = useState<MemoryCategory>(
    initialStory?.category ?? 'Firsts',
  );
  const [moodPose, setMoodPose] = useState<CharacterPose>(
    initialStory?.moodPose ?? 'hold-hands',
  );
  const [excerpt, setExcerpt] = useState(initialStory?.excerpt ?? '');
  const [body, setBody] = useState(initialStory?.body ?? '');
  const [songNote, setSongNote] = useState(initialStory?.songNote ?? '');
  const [imageUrl, setImageUrl] = useState<string | undefined>(initialStory?.imageUrl);
  const [imageFilename, setImageFilename] = useState<string>('story-photo.jpg');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Video state (either IndexedDB file blob OR pasted external video URL)
  const [videoId, setVideoId] = useState<string | undefined>(initialStory?.videoId);
  const [videoName, setVideoName] = useState<string | undefined>(initialStory?.videoName);
  const [videoUrl, setVideoUrl] = useState(initialStory?.videoUrl ?? '');
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const [previewVideoObjUrl, setPreviewVideoObjUrl] = useState<string | undefined>(undefined);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [errors, setErrors] = useState<MemoryValidationErrors>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    fetchAppConfig()
      .then((cfg) => {
        if (!active) return;
        setMaxVideoBytes(cfg.maxVideoBytes);
        setMaxVideoLabel(cfg.maxVideoLabel);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewVideoObjUrl) {
        URL.revokeObjectURL(previewVideoObjUrl);
      }
    };
  }, [previewVideoObjUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const compressedDataUrl = await readAndCompressImage(file);
      setImageUrl(compressedDataUrl);
      setImageFilename(file.name || 'story-photo.jpg');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not upload photo.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const errMsg = validateVideoFile(file, maxVideoBytes, maxVideoLabel);
    if (errMsg) {
      setVideoError(errMsg);
      if (videoInputRef.current) videoInputRef.current.value = '';
      return;
    }
    setVideoError(null);
    if (previewVideoObjUrl) URL.revokeObjectURL(previewVideoObjUrl);
    const nextPreview = URL.createObjectURL(file);
    setPendingVideoFile(file);
    setPreviewVideoObjUrl(nextPreview);
    setVideoName(file.name);
    setVideoUrl('');
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handleRemoveVideo = () => {
    if (previewVideoObjUrl) URL.revokeObjectURL(previewVideoObjUrl);
    setPreviewVideoObjUrl(undefined);
    setPendingVideoFile(null);
    setVideoId(undefined);
    setVideoName(undefined);
    setVideoUrl('');
    setVideoError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedVideoUrl = videoUrl.trim();
    if (trimmedVideoUrl && parseVideoSource(trimmedVideoUrl).kind === 'invalid') {
      setVideoError('Please paste a valid YouTube, Vimeo, or direct .mp4 / .webm link.');
      return;
    }

    const baseDraft: MemoryDraft = {
      monthLabel: monthLabel.trim() || defaultMonthLabel,
      title: title.trim(),
      date: date.trim(),
      location: location.trim(),
      category,
      moodPose,
      excerpt: excerpt.trim() || body.trim().slice(0, 140),
      body: body.trim(),
      imageUrl,
      videoId,
      videoName,
      videoUrl: trimmedVideoUrl || undefined,
      songNote: songNote.trim() || undefined,
    };

    const nextErrors = validateMemoryDraft(baseDraft);
    if (hasValidationErrors(nextErrors)) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setVideoError(null);
    setUploadError(null);
    try {
      let nextImageUrl = imageUrl;
      if (nextImageUrl && nextImageUrl.startsWith('data:image/')) {
        const uploadedImage = await uploadImageFromDataUrl(nextImageUrl, imageFilename);
        nextImageUrl = uploadedImage.url;
      }

      let nextVideoId = videoId;
      let nextVideoName = videoName;

      if (pendingVideoFile) {
        const uploaded = await uploadVideoRemote(pendingVideoFile);
        if (initialStory?.videoId && initialStory.videoId !== uploaded.id) {
          void deleteVideoRemote(initialStory.videoId);
        }
        nextVideoId = uploaded.id;
        nextVideoName = uploaded.filename;
      }

      await onSave(
        {
          ...baseDraft,
          imageUrl: nextImageUrl,
          videoId: trimmedVideoUrl ? undefined : nextVideoId,
          videoName: trimmedVideoUrl ? undefined : nextVideoName,
          videoUrl: trimmedVideoUrl || undefined,
        },
        initialStory?.id,
      );
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Could not save the story right now.',
      );
      setSaving(false);
    }
  };

  const hasAnyVideo = Boolean(
    previewVideoObjUrl ||
      videoId ||
      (videoUrl.trim() && parseVideoSource(videoUrl.trim()).kind !== 'invalid'),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-line shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 id="editor-modal-title" className="text-xl font-semibold text-ink">
            {initialStory ? `Edit ${defaultMonthLabel}` : 'Add a Month Story'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-muted hover:text-ink hover:bg-wash-sky transition-colors"
            aria-label="Close memory editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          {/* Visitor Photo Upload Area */}
          <div>
            <span className="block text-sm font-medium text-ink mb-2">
              Month Photo
            </span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <div className="w-full sm:w-48 h-36 shrink-0 overflow-hidden rounded-xl border border-line bg-mat flex items-center justify-center p-1.5">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Uploaded month preview"
                    className="max-w-full max-h-full w-auto h-auto object-contain rounded"
                  />
                ) : (
                  <div className="text-center px-3 text-xs text-muted">
                    No custom photo yet
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2.5 flex-1">
                <p className="text-xs text-muted leading-relaxed">
                  Upload any photo from your phone or computer to replace this month&rsquo;s illustration. Photos are resized automatically and saved permanently for all visitors.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    id="story-photo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  <label
                    htmlFor="story-photo-upload"
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-ink bg-wash-sky hover:bg-sky-soft rounded-lg cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <ImagePlus className="w-4 h-4" />
                    {uploading ? 'Processing photo...' : imageUrl ? 'Change Photo' : 'Upload Photo'}
                  </label>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl(undefined)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-coral hover:bg-coral-soft rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove Photo
                    </button>
                  )}
                </div>
                {uploadError && (
                  <p className="text-xs text-coral" role="alert">
                    {uploadError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Visitor Video Upload / Link Area */}
          <div className="pt-4 border-t border-line space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-sm font-medium text-ink">
                Month Video (optional)
              </span>
              {hasAnyVideo && (
                <button
                  type="button"
                  onClick={handleRemoveVideo}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-coral hover:bg-coral-soft rounded-lg transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Video
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={videoInputRef}
                id="story-video-upload"
                type="file"
                accept="video/*"
                onChange={handleVideoFileChange}
                className="sr-only"
              />
              <label
                htmlFor="story-video-upload"
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-ink bg-wash-blush hover:bg-coral-soft rounded-lg cursor-pointer transition-colors whitespace-nowrap"
              >
                <Video className="w-4 h-4 text-coral" />
                {videoId || previewVideoObjUrl ? 'Change Video File' : 'Upload Video'}
              </label>
              <span className="text-xs text-muted">
                MP4, WebM, MOV, or OGG up to {maxVideoLabel} · shared for all visitors
              </span>
            </div>

            <div>
              <label htmlFor="story-video-url" className="block text-xs font-medium text-muted mb-1">
                Or paste a YouTube, Vimeo, or direct .mp4 link
              </label>
              <input
                id="story-video-url"
                type="url"
                value={videoUrl}
                onChange={(e) => {
                  const next = e.target.value;
                  setVideoUrl(next);
                  if (next.trim()) {
                    if (previewVideoObjUrl) URL.revokeObjectURL(previewVideoObjUrl);
                    setPreviewVideoObjUrl(undefined);
                    setPendingVideoFile(null);
                    setVideoId(undefined);
                    setVideoName(undefined);
                  }
                  if (videoError) setVideoError(null);
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full rounded-lg border border-line bg-paper px-3.5 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
              />
            </div>

            {videoError && (
              <p className="text-xs text-coral" role="alert">
                {videoError}
              </p>
            )}

            {hasAnyVideo && (
              <StoryVideoPlayer
                videoId={videoId}
                videoUrl={videoUrl.trim() || undefined}
                videoName={videoName}
                title={title || defaultMonthLabel}
                previewObjectUrl={previewVideoObjUrl}
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-line">
            <div>
              <label htmlFor="story-month-label" className="block text-sm font-medium text-ink mb-1.5">
                Month Label
              </label>
              <input
                id="story-month-label"
                type="text"
                value={monthLabel}
                onChange={(e) => setMonthLabel(e.target.value)}
                placeholder="e.g., Month 07"
                className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="story-title" className="block text-sm font-medium text-ink mb-1.5">
                Story Title
              </label>
              <input
                id="story-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                }}
                placeholder="e.g., Ice Cream After the Rain"
                className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
              />
              {errors.title && (
                <p className="mt-1.5 text-xs text-coral" role="alert">
                  {errors.title}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="story-date" className="block text-sm font-medium text-ink mb-1.5">
                Date
              </label>
              <input
                id="story-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
              />
              {errors.date && (
                <p className="mt-1.5 text-xs text-coral" role="alert">
                  {errors.date}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="story-location" className="block text-sm font-medium text-ink mb-1.5">
                Place
              </label>
              <input
                id="story-location"
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  if (errors.location) setErrors((prev) => ({ ...prev, location: undefined }));
                }}
                placeholder="e.g., Lakeside Park"
                className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
              />
              {errors.location && (
                <p className="mt-1.5 text-xs text-coral" role="alert">
                  {errors.location}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="story-category" className="block text-sm font-medium text-ink mb-1.5">
                Story Kind
              </label>
              <select
                id="story-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
              >
                {MEMORY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="story-pose" className="block text-sm font-medium text-ink mb-1.5">
                Character Pose
              </label>
              <select
                id="story-pose"
                value={moodPose}
                onChange={(e) => setMoodPose(e.target.value as CharacterPose)}
                className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
              >
                {POSE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="story-excerpt" className="block text-sm font-medium text-ink mb-1.5">
              Short Teaser (optional)
            </label>
            <input
              id="story-excerpt"
              type="text"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="A one-line summary for this month's card"
              className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
            />
          </div>

          <div>
            <label htmlFor="story-body" className="block text-sm font-medium text-ink mb-1.5">
              This Month&rsquo;s Story
            </label>
            <textarea
              id="story-body"
              rows={5}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (errors.body) setErrors((prev) => ({ ...prev, body: undefined }));
              }}
              placeholder="Write down the little details, laughs, and moments from this month together..."
              className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink leading-relaxed focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
            />
            {errors.body && (
              <p className="mt-1.5 text-xs text-coral" role="alert">
                {errors.body}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="story-song" className="block text-sm font-medium text-ink mb-1.5">
              Soundtrack Note (optional)
            </label>
            <input
              id="story-song"
              type="text"
              value={songNote}
              onChange={(e) => setSongNote(e.target.value)}
              placeholder="e.g., Playing: Golden Hour"
              className="w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral"
            />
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
              disabled={uploading || saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-coral hover:bg-coral-hover disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {saving ? 'Saving...' : initialStory ? 'Save Changes' : 'Save Month'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
