import express, { type Express, type Request, type Response } from 'express';
import {
  createMemory,
  createNote,
  createPlace,
  deleteImageRecord,
  deleteMemory,
  deleteNote,
  deletePlace,
  deleteVideoRecord,
  getDatabaseHealth,
  getImageRecord,
  getSharedState,
  getVideoRecord,
  incrementVisitCount,
  resetToStarterStories,
  saveImageRecord,
  saveVideoRecord,
  updateMemory,
  updateNote,
  updatePlace,
  updateThemeMode,
  upsertProfile,
} from '../db/storybook.ts';
import { getStorageDiagnostics } from '../db/mongo.ts';
import type {
  CharacterPose,
  CoupleProfile,
  FemaleOutfitStyle,
  LoveNote,
  MemoryCategory,
  MemoryDraft,
  ThemeMode,
} from '../types/memory.ts';
import { parseVideoSource } from '../utils/memoryLogic.ts';

const VALID_CATEGORIES = new Set<MemoryCategory>(['Firsts', 'Adventures', 'Cozy Days', 'Milestones']);
const VALID_POSES = new Set<CharacterPose>(['wave', 'hold-hands', 'walk', 'jump']);
const VALID_THEMES = new Set<ThemeMode>(['light', 'dark', 'aurora']);
const VALID_TINTS = new Set<LoveNote['tint']>(['rose', 'sky', 'butter', 'mint']);
const VALID_AUTHORS = new Set<LoveNote['author']>(['partnerA', 'partnerB']);
const VALID_OUTFIT_STYLES = new Set<FemaleOutfitStyle>(['dress', 'gown']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

// Vercel serverless functions cap request bodies around 4.5 MB.
const IS_VERCEL = Boolean(process.env['VERCEL']);
const MAX_VIDEO_BYTES = IS_VERCEL ? Math.floor(3.5 * 1024 * 1024) : 15 * 1024 * 1024;
const RAW_VIDEO_BODY_LIMIT = IS_VERCEL ? '4mb' : '16mb';
const MAX_VIDEO_MB_LABEL = IS_VERCEL ? '3.5 MB' : '15 MB';
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function isSafeImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length === 0) return false;
  if (value.length > 2_000_000) return false;
  return (
    value.startsWith('/api/images/') ||
    value.startsWith('data:image/') ||
    value.startsWith('/src/assets/') ||
    value.startsWith('https://') ||
    value.startsWith('http://')
  );
}

function asTrimmedString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLen) return null;
  return trimmed;
}

function asOptionalString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, maxLen);
}

function validateProfilePayload(raw: unknown): CoupleProfile | string {
  if (!raw || typeof raw !== 'object') return 'Invalid profile payload.';
  const obj = raw as Record<string, unknown>;
  const partnerAName = asTrimmedString(obj.partnerAName, 60);
  const partnerBName = asTrimmedString(obj.partnerBName, 60);
  const startDate = asTrimmedString(obj.startDate, 20);
  const headline = asTrimmedString(obj.headline, 180);
  const tagline = asTrimmedString(obj.tagline, 360);

  if (!partnerAName || !partnerBName) return 'Both partner names are required.';
  if (!startDate || !DATE_RE.test(startDate)) return 'Please provide a valid start date (YYYY-MM-DD).';
  if (!headline) return 'Headline is required.';
  if (!tagline) return 'Tagline is required.';

  const colorFields = [
    'partnerAHair',
    'partnerBHair',
    'partnerAOutfit',
    'partnerBOutfit',
    'partnerASkin',
    'partnerBSkin',
  ] as const;

  for (const field of colorFields) {
    const val = obj[field];
    if (typeof val !== 'string' || !HEX_COLOR_RE.test(val)) {
      return `Invalid color format for ${field}.`;
    }
  }

  const styleRaw = obj.partnerBOutfitStyle;
  const partnerBOutfitStyle: FemaleOutfitStyle =
    typeof styleRaw === 'string' && VALID_OUTFIT_STYLES.has(styleRaw as FemaleOutfitStyle)
      ? (styleRaw as FemaleOutfitStyle)
      : 'dress';

  return {
    partnerAName,
    partnerBName,
    partnerAHair: obj.partnerAHair as string,
    partnerBHair: obj.partnerBHair as string,
    partnerAOutfit: obj.partnerAOutfit as string,
    partnerBOutfit: obj.partnerBOutfit as string,
    partnerBOutfitStyle,
    partnerASkin: obj.partnerASkin as string,
    partnerBSkin: obj.partnerBSkin as string,
    startDate,
    headline,
    tagline,
  };
}

function validateMemoryDraftPayload(raw: unknown): MemoryDraft | string {
  if (!raw || typeof raw !== 'object') return 'Invalid story payload.';
  const obj = raw as Record<string, unknown>;
  const title = asTrimmedString(obj.title, 140);
  const date = asTrimmedString(obj.date, 20);
  const location = asTrimmedString(obj.location, 140);
  const body = asTrimmedString(obj.body, 20_000);
  const category = obj.category;
  const moodPose = obj.moodPose;

  if (!title) return 'Please add a story title.';
  if (!date || !DATE_RE.test(date)) return 'Please provide a valid date (YYYY-MM-DD).';
  if (!location) return 'Please add a location.';
  if (!body) return 'Please write the story text.';
  if (typeof category !== 'string' || !VALID_CATEGORIES.has(category as MemoryCategory)) {
    return 'Please select a valid category.';
  }
  if (typeof moodPose !== 'string' || !VALID_POSES.has(moodPose as CharacterPose)) {
    return 'Please select a valid character pose.';
  }

  const excerptRaw = asOptionalString(obj.excerpt, 400);
  const excerpt = excerptRaw ?? body.slice(0, 160);

  let imageUrl: string | undefined;
  if (obj.imageUrl !== undefined && obj.imageUrl !== null && obj.imageUrl !== '') {
    if (!isSafeImageUrl(obj.imageUrl)) {
      return 'Invalid image URL or image is too large.';
    }
    imageUrl = obj.imageUrl;
  }

  const videoUrl = asOptionalString(obj.videoUrl, 500);
  if (videoUrl && parseVideoSource(videoUrl).kind === 'invalid') {
    return 'Please provide a valid YouTube, Vimeo, or direct MP4/WebM video link.';
  }

  const videoId = asOptionalString(obj.videoId, 120);
  const videoName = asOptionalString(obj.videoName, 200);
  const monthLabel = asOptionalString(obj.monthLabel, 40);
  const songNote = asOptionalString(obj.songNote, 120);

  return {
    monthLabel,
    title,
    date,
    location,
    category: category as MemoryCategory,
    excerpt,
    body,
    moodPose: moodPose as CharacterPose,
    imageUrl,
    videoId: videoUrl ? undefined : videoId,
    videoName: videoUrl ? undefined : videoName,
    videoUrl,
    songNote,
  };
}

function sendServerError(res: Response, error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  res.status(500).json({ error: message });
}

async function persistInlineDataImageIfNeeded(
  imageUrl: string | undefined,
): Promise<string | undefined> {
  if (!imageUrl || !imageUrl.startsWith('data:image/')) {
    return imageUrl;
  }
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(imageUrl);
  if (!match) return imageUrl;
  const contentType = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
    throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
  }
  const data = Buffer.from(match[2], 'base64');
  if (data.length === 0) return undefined;
  if (data.length > MAX_IMAGE_BYTES) {
    throw new Error('Image is too large (max 4 MB).');
  }
  const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : contentType === 'image/gif' ? 'gif' : 'jpg';
  const imageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const saved = await saveImageRecord(imageId, `story-photo.${ext}`, contentType, data);
  return saved.url;
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  // Live database connectivity check (no secrets exposed)
  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const health = await getDatabaseHealth();
      res.json({ ok: true, ...health });
    } catch (error) {
      const rootCause =
        error instanceof Error && error.cause instanceof Error ? error.cause : error;
      const errObj = rootCause as { name?: string; code?: string | number; message?: string };
      const msg = (errObj?.message ?? '').toLowerCase();
      let reason = 'connection_failed';
      if (msg.includes('placeholder') || msg.includes('<db_password>')) reason = 'placeholder_password';
      else if (msg.includes('authentication failed') || msg.includes('bad auth') || errObj?.code === 8000) {
        reason = 'auth_failed';
      } else if (msg.includes('enotfound') || msg.includes('eai_again')) reason = 'dns_failed';
      else if (msg.includes('econnrefused')) reason = 'connection_refused';
      else if (msg.includes('tls') || msg.includes('ssl') || msg.includes('alert internal error')) {
        reason = 'tls_or_ip_blocked';
      } else if (msg.includes('server selection timed out') || msg.includes('timed out')) {
        reason = 'timeout_or_ip_blocked';
      } else if (msg.includes('invalid scheme') || msg.includes('not configured')) {
        reason = 'invalid_or_missing_uri';
      }

      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Database connection check failed.',
        reason,
        errorType: errObj?.name ?? 'Error',
        errorCode: errObj?.code ?? null,
        diagnostics: getStorageDiagnostics(),
      });
    }
  });

  // Public runtime upload limits
  app.get('/api/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      maxVideoBytes: MAX_VIDEO_BYTES,
      maxVideoLabel: MAX_VIDEO_MB_LABEL,
    });
  });

  // Public read: full shared storybook state
  app.get('/api/state', async (_req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const state = await getSharedState();
      res.json(state);
    } catch (error) {
      sendServerError(res, error, 'Could not load shared stories.');
    }
  });

  // Public increment: track visits when clicking "Let's see"
  app.post('/api/visits', async (_req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const visitCount = await incrementVisitCount();
      res.json({ visitCount });
    } catch (error) {
      sendServerError(res, error, 'Could not update visit count.');
    }
  });

  // Public image streaming from MongoDB / Cloud SQL
  app.get('/api/images/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid image ID.' });
        return;
      }
      const record = await getImageRecord(id);
      if (!record) {
        res.status(404).json({ error: 'Image not found.' });
        return;
      }
      const buf = Buffer.isBuffer(record.data) ? record.data : Buffer.from(record.data);
      const contentType = ALLOWED_IMAGE_TYPES.has(record.contentType)
        ? record.contentType
        : 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(buf.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.end(buf);
    } catch (error) {
      sendServerError(res, error, 'Could not load image.');
    }
  });

  // Open upload: store compressed image binary directly in MongoDB / Cloud SQL
  app.post(
    '/api/images',
    express.raw({ type: 'image/*', limit: '4mb' }),
    async (req: Request, res: Response) => {
      try {
        const rawType = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (!ALLOWED_IMAGE_TYPES.has(rawType)) {
          res.status(400).json({ error: 'Please upload a JPG, PNG, WebP, or GIF image.' });
          return;
        }
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Empty image file.' });
          return;
        }
        if (body.length > MAX_IMAGE_BYTES) {
          res.status(413).json({ error: 'Image is too large (max 4 MB).' });
          return;
        }
        const headerFilename = req.headers['x-image-filename'];
        const decodedName =
          typeof headerFilename === 'string'
            ? decodeURIComponent(headerFilename).slice(0, 200)
            : 'story-photo.jpg';
        const imageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const saved = await saveImageRecord(imageId, decodedName, rawType, body);
        res.status(201).json(saved);
      } catch (error) {
        sendServerError(res, error, 'Could not save uploaded image.');
      }
    },
  );

  // Open delete: remove uploaded image
  app.delete('/api/images/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid image ID.' });
        return;
      }
      await deleteImageRecord(id);
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, error, 'Could not delete image.');
    }
  });

  // Public video streaming with HTTP Range support from MongoDB / Cloud SQL
  app.get('/api/videos/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid video ID.' });
        return;
      }
      const record = await getVideoRecord(id);
      if (!record) {
        res.status(404).json({ error: 'Video not found.' });
        return;
      }

      const buf = Buffer.isBuffer(record.data) ? record.data : Buffer.from(record.data);
      const total = buf.length;
      const contentType = ALLOWED_VIDEO_TYPES.has(record.contentType)
        ? record.contentType
        : 'video/mp4';

      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Number.parseInt(match[2], 10) : total - 1;
        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        const clampedEnd = Math.min(end, total - 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${clampedEnd}/${total}`);
        res.setHeader('Content-Length', String(clampedEnd - start + 1));
        res.end(buf.subarray(start, clampedEnd + 1));
        return;
      }

      res.setHeader('Content-Length', String(total));
      res.end(buf);
    } catch (error) {
      sendServerError(res, error, 'Could not load video.');
    }
  });

  // Open upload: store raw video binary directly in MongoDB / Cloud SQL
  app.post(
    '/api/videos',
    express.raw({ type: 'video/*', limit: RAW_VIDEO_BODY_LIMIT }),
    async (req: Request, res: Response) => {
      try {
        const rawType = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (!ALLOWED_VIDEO_TYPES.has(rawType)) {
          res.status(400).json({ error: 'Please upload an MP4, WebM, MOV, or OGG video.' });
          return;
        }
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Empty video file.' });
          return;
        }
        if (body.length > MAX_VIDEO_BYTES) {
          res.status(413).json({
            error: `Please upload a video smaller than ${MAX_VIDEO_MB_LABEL}, or paste a YouTube/Vimeo link for larger clips.`,
          });
          return;
        }
        const headerFilename = req.headers['x-video-filename'];
        const decodedName =
          typeof headerFilename === 'string'
            ? decodeURIComponent(headerFilename).slice(0, 200)
            : 'story-video.mp4';
        const videoId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const saved = await saveVideoRecord(videoId, decodedName, rawType, body);
        res.status(201).json(saved);
      } catch (error) {
        sendServerError(res, error, 'Could not save uploaded video.');
      }
    },
  );

  // Open delete: remove uploaded video
  app.delete('/api/videos/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid video ID.' });
        return;
      }
      await deleteVideoRecord(id);
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, error, 'Could not delete video.');
    }
  });

  // Update couple profile (no sign-in required)
  app.put('/api/profile', async (req: Request, res: Response) => {
    try {
      const validated = validateProfilePayload(req.body);
      if (typeof validated === 'string') {
        res.status(400).json({ error: validated });
        return;
      }
      const profile = await upsertProfile(validated);
      res.json({ profile });
    } catch (error) {
      sendServerError(res, error, 'Could not save couple profile.');
    }
  });

  // Update default theme mode (no sign-in required)
  app.patch('/api/theme', async (req: Request, res: Response) => {
    try {
      const mode = req.body?.themeMode;
      if (typeof mode !== 'string' || !VALID_THEMES.has(mode as ThemeMode)) {
        res.status(400).json({ error: 'Invalid theme mode.' });
        return;
      }
      const themeMode = await updateThemeMode(mode as ThemeMode);
      res.json({ themeMode });
    } catch (error) {
      sendServerError(res, error, 'Could not save theme preference.');
    }
  });

  // Create memory story (no sign-in required)
  app.post('/api/memories', async (req: Request, res: Response) => {
    try {
      const validated = validateMemoryDraftPayload(req.body);
      if (typeof validated === 'string') {
        res.status(400).json({ error: validated });
        return;
      }
      const persistedImageUrl = await persistInlineDataImageIfNeeded(validated.imageUrl);
      const result = await createMemory({ ...validated, imageUrl: persistedImageUrl });
      res.status(201).json(result);
    } catch (error) {
      sendServerError(res, error, 'Could not create memory story.');
    }
  });

  // Update memory story (no sign-in required)
  app.put('/api/memories/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid story ID.' });
        return;
      }
      const validated = validateMemoryDraftPayload(req.body);
      if (typeof validated === 'string') {
        res.status(400).json({ error: validated });
        return;
      }
      const persistedImageUrl = await persistInlineDataImageIfNeeded(validated.imageUrl);
      const result = await updateMemory(id, { ...validated, imageUrl: persistedImageUrl });
      if (!result) {
        res.status(404).json({ error: 'Story not found.' });
        return;
      }
      res.json(result);
    } catch (error) {
      sendServerError(res, error, 'Could not update memory story.');
    }
  });

  // Delete memory story (no sign-in required)
  app.delete('/api/memories/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid story ID.' });
        return;
      }
      const deleted = await deleteMemory(id);
      if (!deleted) {
        res.status(404).json({ error: 'Story not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, error, 'Could not delete memory story.');
    }
  });

  // Add love note (no sign-in required)
  app.post('/api/notes', async (req: Request, res: Response) => {
    try {
      const obj = req.body ?? {};
      const title = asTrimmedString(obj.title, 100);
      const body = asTrimmedString(obj.body, 800);
      const dateLabel = asTrimmedString(obj.dateLabel, 40) ?? 'Today';
      const author = obj.author;
      const tint = obj.tint;

      if (!title || !body) {
        res.status(400).json({ error: 'Please include both a title and a note message.' });
        return;
      }
      if (typeof author !== 'string' || !VALID_AUTHORS.has(author as LoveNote['author'])) {
        res.status(400).json({ error: 'Invalid note author.' });
        return;
      }
      if (typeof tint !== 'string' || !VALID_TINTS.has(tint as LoveNote['tint'])) {
        res.status(400).json({ error: 'Invalid note color.' });
        return;
      }

      const note = await createNote({
        author: author as LoveNote['author'],
        title,
        body,
        dateLabel,
        tint: tint as LoveNote['tint'],
      });
      res.status(201).json({ note });
    } catch (error) {
      sendServerError(res, error, 'Could not save note.');
    }
  });

  // Edit love note (no sign-in required)
  app.put('/api/notes/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid note ID.' });
        return;
      }
      const obj = req.body ?? {};
      const title = asTrimmedString(obj.title, 100);
      const body = asTrimmedString(obj.body, 800);
      const dateLabel = asTrimmedString(obj.dateLabel, 40) ?? 'Updated';
      const author = obj.author;
      const tint = obj.tint;

      if (!title || !body) {
        res.status(400).json({ error: 'Please include both a title and a note message.' });
        return;
      }
      if (typeof author !== 'string' || !VALID_AUTHORS.has(author as LoveNote['author'])) {
        res.status(400).json({ error: 'Invalid note author.' });
        return;
      }
      if (typeof tint !== 'string' || !VALID_TINTS.has(tint as LoveNote['tint'])) {
        res.status(400).json({ error: 'Invalid note color.' });
        return;
      }

      const updated = await updateNote(id, {
        author: author as LoveNote['author'],
        title,
        body,
        dateLabel,
        tint: tint as LoveNote['tint'],
      });
      if (!updated) {
        res.status(404).json({ error: 'Note not found.' });
        return;
      }
      res.json({ note: updated });
    } catch (error) {
      sendServerError(res, error, 'Could not update note.');
    }
  });

  // Delete love note (no sign-in required)
  app.delete('/api/notes/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid note ID.' });
        return;
      }
      const deleted = await deleteNote(id);
      if (!deleted) {
        res.status(404).json({ error: 'Note not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, error, 'Could not delete note.');
    }
  });

  // Add favorite place (no sign-in required)
  app.post('/api/places', async (req: Request, res: Response) => {
    try {
      const name = asTrimmedString(req.body?.name, 120);
      const note = asOptionalString(req.body?.note, 200);
      if (!name) {
        res.status(400).json({ error: 'Please enter a place name.' });
        return;
      }
      const place = await createPlace(name, note);
      res.status(201).json({ place });
    } catch (error) {
      sendServerError(res, error, 'Could not add place.');
    }
  });

  // Update favorite place (no sign-in required)
  app.put('/api/places/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      const name = asTrimmedString(req.body?.name, 120);
      const note = asOptionalString(req.body?.note, 200);
      if (!id || !name) {
        res.status(400).json({ error: 'Place ID and name are required.' });
        return;
      }
      const place = await updatePlace(id, name, note);
      if (!place) {
        res.status(404).json({ error: 'Place not found.' });
        return;
      }
      res.json({ place });
    } catch (error) {
      sendServerError(res, error, 'Could not update place.');
    }
  });

  // Delete favorite place (no sign-in required)
  app.delete('/api/places/:id', async (req: Request, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      if (!id) {
        res.status(400).json({ error: 'Invalid place ID.' });
        return;
      }
      const deleted = await deletePlace(id);
      if (!deleted) {
        res.status(404).json({ error: 'Place not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      sendServerError(res, error, 'Could not delete place.');
    }
  });

  // Reset to starter stories (no sign-in required)
  app.post('/api/reset', async (_req: Request, res: Response) => {
    try {
      const state = await resetToStarterStories();
      res.json(state);
    } catch (error) {
      sendServerError(res, error, 'Could not reset starter stories.');
    }
  });

  return app;
}
