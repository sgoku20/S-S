import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  createMemory,
  createNote,
  createPlace,
  deleteMemory,
  deleteNote,
  deletePlace,
  deleteVideoRecord,
  getOrCreateUser,
  getSharedState,
  getVideoRecord,
  resetToStarterStories,
  saveVideoRecord,
  updateMemory,
  updatePlace,
  updateThemeMode,
  upsertProfile,
} from './src/db/storybook.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import type {
  CharacterPose,
  CoupleProfile,
  FemaleOutfitStyle,
  LoveNote,
  MemoryCategory,
  MemoryDraft,
  ThemeMode,
} from './src/types/memory.ts';
import { parseVideoSource } from './src/utils/memoryLogic.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_CATEGORIES = new Set<MemoryCategory>(['Firsts', 'Adventures', 'Cozy Days', 'Milestones']);
const VALID_POSES = new Set<CharacterPose>(['wave', 'hold-hands', 'walk', 'jump']);
const VALID_THEMES = new Set<ThemeMode>(['light', 'dark', 'aurora']);
const VALID_TINTS = new Set<LoveNote['tint']>(['rose', 'sky', 'butter', 'mint']);
const VALID_AUTHORS = new Set<LoveNote['author']>(['partnerA', 'partnerB']);
const VALID_OUTFIT_STYLES = new Set<FemaleOutfitStyle>(['dress', 'gown']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

function isSafeImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length === 0) return false;
  if (value.length > 2_000_000) return false;
  return (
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
      return 'Invalid image URL or image is too large (max ~1.5 MB compressed).';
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

async function resolveAppUserId(req: AuthRequest): Promise<number> {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const displayName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  const user = await getOrCreateUser(uid, email, displayName);
  return user.id;
}

function sendServerError(res: Response, error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  res.status(500).json({ error: message });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  // Larger JSON limit for compressed story photo uploads (max ~1.5MB image data URLs)
  app.use(express.json({ limit: '4mb' }));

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

  // Public read: uploaded video streaming with HTTP Range support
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

  // Protected: upload raw video binary to Cloud SQL
  app.post(
    '/api/videos',
    requireAuth,
    express.raw({ type: 'video/*', limit: '16mb' }),
    async (req: AuthRequest, res: Response) => {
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
            error: 'Please upload a video smaller than 15 MB so it saves permanently for all visitors.',
          });
          return;
        }
        const headerFilename = req.headers['x-video-filename'];
        const decodedName =
          typeof headerFilename === 'string'
            ? decodeURIComponent(headerFilename).slice(0, 200)
            : 'story-video.mp4';
        const userId = await resolveAppUserId(req);
        const videoId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const saved = await saveVideoRecord(videoId, decodedName, rawType, body, userId);
        res.status(201).json(saved);
      } catch (error) {
        sendServerError(res, error, 'Could not save uploaded video.');
      }
    },
  );

  // Protected: delete uploaded video
  app.delete('/api/videos/:id', requireAuth, async (req: AuthRequest, res: Response) => {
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

  // Protected: update couple profile
  app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const validated = validateProfilePayload(req.body);
      if (typeof validated === 'string') {
        res.status(400).json({ error: validated });
        return;
      }
      const userId = await resolveAppUserId(req);
      const profile = await upsertProfile(validated, userId);
      res.json({ profile });
    } catch (error) {
      sendServerError(res, error, 'Could not save couple profile.');
    }
  });

  // Protected: update default theme mode
  app.patch('/api/theme', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const mode = req.body?.themeMode;
      if (typeof mode !== 'string' || !VALID_THEMES.has(mode as ThemeMode)) {
        res.status(400).json({ error: 'Invalid theme mode.' });
        return;
      }
      const userId = await resolveAppUserId(req);
      const themeMode = await updateThemeMode(mode as ThemeMode, userId);
      res.json({ themeMode });
    } catch (error) {
      sendServerError(res, error, 'Could not save theme preference.');
    }
  });

  // Protected: create memory story
  app.post('/api/memories', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const validated = validateMemoryDraftPayload(req.body);
      if (typeof validated === 'string') {
        res.status(400).json({ error: validated });
        return;
      }
      const userId = await resolveAppUserId(req);
      const result = await createMemory(validated, userId);
      res.status(201).json(result);
    } catch (error) {
      sendServerError(res, error, 'Could not create memory story.');
    }
  });

  // Protected: update memory story
  app.put('/api/memories/:id', requireAuth, async (req: AuthRequest, res: Response) => {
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
      const userId = await resolveAppUserId(req);
      const result = await updateMemory(id, validated, userId);
      if (!result) {
        res.status(404).json({ error: 'Story not found.' });
        return;
      }
      res.json(result);
    } catch (error) {
      sendServerError(res, error, 'Could not update memory story.');
    }
  });

  // Protected: delete memory story
  app.delete('/api/memories/:id', requireAuth, async (req: AuthRequest, res: Response) => {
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

  // Protected: add love note
  app.post('/api/notes', requireAuth, async (req: AuthRequest, res: Response) => {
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

      const userId = await resolveAppUserId(req);
      const note = await createNote(
        {
          author: author as LoveNote['author'],
          title,
          body,
          dateLabel,
          tint: tint as LoveNote['tint'],
        },
        userId,
      );
      res.status(201).json({ note });
    } catch (error) {
      sendServerError(res, error, 'Could not save note.');
    }
  });

  // Protected: delete love note
  app.delete('/api/notes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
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

  // Protected: add favorite place
  app.post('/api/places', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const name = asTrimmedString(req.body?.name, 120);
      const note = asOptionalString(req.body?.note, 200);
      if (!name) {
        res.status(400).json({ error: 'Please enter a place name.' });
        return;
      }
      const userId = await resolveAppUserId(req);
      const place = await createPlace(name, note, userId);
      res.status(201).json({ place });
    } catch (error) {
      sendServerError(res, error, 'Could not add place.');
    }
  });

  // Protected: update favorite place
  app.put('/api/places/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = asTrimmedString(req.params.id, 120);
      const name = asTrimmedString(req.body?.name, 120);
      const note = asOptionalString(req.body?.note, 200);
      if (!id || !name) {
        res.status(400).json({ error: 'Place ID and name are required.' });
        return;
      }
      const userId = await resolveAppUserId(req);
      const place = await updatePlace(id, name, note, userId);
      if (!place) {
        res.status(404).json({ error: 'Place not found.' });
        return;
      }
      res.json({ place });
    } catch (error) {
      sendServerError(res, error, 'Could not update place.');
    }
  });

  // Protected: delete favorite place
  app.delete('/api/places/:id', requireAuth, async (req: AuthRequest, res: Response) => {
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

  // Protected: reset to starter stories
  app.post('/api/reset', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = await resolveAppUserId(req);
      const state = await resetToStarterStories(userId);
      res.json(state);
    } catch (error) {
      sendServerError(res, error, 'Could not reset starter stories.');
    }
  });

  const isProd = process.env['NODE_ENV'] === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
