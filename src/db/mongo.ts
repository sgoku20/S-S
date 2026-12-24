import { Binary, MongoClient, type Db } from 'mongodb';
import { DEFAULT_COUPLE_PROFILE, INITIAL_LOVE_NOTES, INITIAL_MEMORIES } from '../data/seedData.ts';
import type {
  CoupleProfile,
  FavoritePlace,
  LoveNote,
  MemoryDraft,
  MemoryStory,
  ThemeMode,
} from '../types/memory.ts';
import { derivePlacesFromMemories } from '../utils/memoryLogic.ts';

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

interface SiteMetaDoc {
  _id: number;
  seeded: number;
  visitCount?: number;
  updatedAt: Date;
}

interface ProfileDoc extends CoupleProfile {
  _id: number;
  themeMode: ThemeMode;
  updatedAt: Date;
}

interface MemoryDoc extends Omit<MemoryStory, 'id'> {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
}

interface NoteDoc extends Omit<LoveNote, 'id'> {
  _id: string;
  createdAt: Date;
}

interface PlaceDoc extends Omit<FavoritePlace, 'id'> {
  _id: string;
  createdAt: Date;
}

interface VideoDoc {
  _id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  data: Binary;
  createdAt: Date;
}

interface ImageDoc {
  _id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  data: Binary;
  createdAt: Date;
}

function extractImageId(imageUrl?: string): string | null {
  if (!imageUrl || !imageUrl.startsWith('/api/images/')) return null;
  const raw = imageUrl.slice('/api/images/'.length).split('?')[0].trim();
  return raw || null;
}

export interface SharedStorybookState {
  profile: CoupleProfile;
  memories: MemoryStory[];
  notes: LoveNote[];
  places: FavoritePlace[];
  themeMode: ThemeMode;
  visitCount: number;
}

function hasPlaceholderPassword(uri: string): boolean {
  return uri.includes('<db_password>') || uri.includes('<password>');
}

function resolveMongoPassword(uri: string): string {
  const password = process.env['MONGODB_PASSWORD']?.trim();
  if (!password || !hasPlaceholderPassword(uri)) {
    return uri;
  }
  const encoded = encodeURIComponent(password);
  return uri.replace('<db_password>', encoded).replace('<password>', encoded);
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getMongoUri(): string | null {
  const rawExplicit = process.env['MONGODB_URI'];
  const explicit = rawExplicit ? stripOuterQuotes(rawExplicit) : '';
  if (explicit && (explicit.startsWith('mongodb://') || explicit.startsWith('mongodb+srv://'))) {
    return resolveMongoPassword(explicit);
  }
  const rawDbUrl = process.env['DATABASE_URL'];
  const dbUrl = rawDbUrl ? stripOuterQuotes(rawDbUrl) : '';
  if (dbUrl && (dbUrl.startsWith('mongodb://') || dbUrl.startsWith('mongodb+srv://'))) {
    return resolveMongoPassword(dbUrl);
  }
  return null;
}

export function getStorageDiagnostics(): {
  selectedBackend: 'mongodb' | 'postgres';
  hasMongoUri: boolean;
  mongoUriScheme: 'mongodb://' | 'mongodb+srv://' | 'invalid' | 'none';
  hasMongoPasswordVar: boolean;
  mongoUriHasPlaceholder: boolean;
  hasDatabaseUrl: boolean;
  hasSqlHost: boolean;
} {
  const rawMongo = process.env['MONGODB_URI'] ? stripOuterQuotes(process.env['MONGODB_URI']) : '';
  const rawDbUrl = process.env['DATABASE_URL'] ? stripOuterQuotes(process.env['DATABASE_URL']) : '';
  const effective = rawMongo || rawDbUrl;
  let mongoUriScheme: 'mongodb://' | 'mongodb+srv://' | 'invalid' | 'none' = 'none';
  if (effective) {
    if (effective.startsWith('mongodb+srv://')) mongoUriScheme = 'mongodb+srv://';
    else if (effective.startsWith('mongodb://')) mongoUriScheme = 'mongodb://';
    else mongoUriScheme = 'invalid';
  }
  return {
    selectedBackend: shouldUseMongo() ? 'mongodb' : 'postgres',
    hasMongoUri: Boolean(rawMongo),
    mongoUriScheme,
    hasMongoPasswordVar: Boolean(process.env['MONGODB_PASSWORD']?.trim()),
    mongoUriHasPlaceholder: Boolean(rawMongo && hasPlaceholderPassword(rawMongo)),
    hasDatabaseUrl: Boolean(rawDbUrl),
    hasSqlHost: Boolean(process.env['SQL_HOST']?.trim()),
  };
}

export function shouldUseMongo(): boolean {
  if (process.env['USE_MONGODB'] === 'false') return false;
  const uri = getMongoUri();
  if (!uri) return false;
  if (process.env['USE_MONGODB'] === 'true') return true;
  // Use MongoDB whenever a real (non-placeholder) URI is configured.
  if (process.env['MONGODB_URI']?.trim() && !hasPlaceholderPassword(uri)) {
    return true;
  }
  return !process.env['SQL_HOST']?.trim();
}

function getMongoDbName(uri: string): string {
  const explicit = process.env['MONGODB_DB_NAME']?.trim();
  if (explicit) return explicit;
  // Handles both mongodb+srv:// and comma-separated multi-host mongodb:// replica set URIs.
  const withoutScheme = uri.replace(/^mongodb(?:\+srv)?:\/\//i, '');
  const slashIndex = withoutScheme.indexOf('/');
  if (slashIndex !== -1) {
    const pathPart = withoutScheme.slice(slashIndex + 1).split('?')[0].trim();
    if (pathPart) return decodeURIComponent(pathPart);
  }
  return 'our_little_orbit';
}

function wrapMongoError(context: string, error: unknown): Error {
  console.error(`MongoDB error (${context}):`, error);
  if (
    error instanceof Error &&
    (error.message.includes('MONGODB_URI') ||
      error.message.includes('MONGODB_PASSWORD') ||
      error.message.includes('<db_password>'))
  ) {
    return error;
  }
  return new Error('Could not reach shared storybook storage. Please try again.', {
    cause: error,
  });
}

function binaryToBuffer(raw: Binary | Buffer | Uint8Array): Buffer {
  if (raw instanceof Binary) {
    return Buffer.from(raw.buffer.subarray(0, raw.position));
  }
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
}

async function getMongoDb(): Promise<Db> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error('MONGODB_URI is not configured.');
  }
  if (hasPlaceholderPassword(uri)) {
    throw new Error(
      'MONGODB_URI still contains the <db_password> placeholder. Replace it with your real password or set MONGODB_PASSWORD in your environment variables.',
    );
  }
  if (!global._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: process.env['VERCEL'] ? 5 : 10,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
    global._mongoClientPromise = client.connect().catch((err) => {
      global._mongoClientPromise = undefined;
      throw err;
    });
  }
  const client = await global._mongoClientPromise;
  return client.db(getMongoDbName(uri));
}

function docToProfile(doc?: ProfileDoc | null): CoupleProfile {
  if (!doc) return DEFAULT_COUPLE_PROFILE;
  return {
    partnerAName: doc.partnerAName,
    partnerBName: doc.partnerBName,
    partnerAHair: doc.partnerAHair,
    partnerBHair: doc.partnerBHair,
    partnerAOutfit: doc.partnerAOutfit,
    partnerBOutfit: doc.partnerBOutfit,
    partnerBOutfitStyle: doc.partnerBOutfitStyle === 'gown' ? 'gown' : 'dress',
    partnerASkin: doc.partnerASkin,
    partnerBSkin: doc.partnerBSkin,
    startDate: doc.startDate,
    headline: doc.headline,
    tagline: doc.tagline,
  };
}

function docToTheme(doc?: ProfileDoc | null): ThemeMode {
  if (!doc) return 'light';
  return doc.themeMode === 'dark' || doc.themeMode === 'aurora' ? doc.themeMode : 'light';
}

function docToMemory(doc: MemoryDoc): MemoryStory {
  return {
    id: doc._id,
    chapterNumber: doc.chapterNumber,
    monthLabel: doc.monthLabel,
    title: doc.title,
    date: doc.date,
    location: doc.location,
    category: doc.category,
    excerpt: doc.excerpt,
    body: doc.body,
    imageUrl: doc.imageUrl,
    videoId: doc.videoId,
    videoName: doc.videoName,
    videoUrl: doc.videoUrl,
    illustrationKey: doc.illustrationKey,
    moodPose: doc.moodPose,
    songNote: doc.songNote,
  };
}

function docToNote(doc: NoteDoc): LoveNote {
  return {
    id: doc._id,
    author: doc.author === 'partnerB' ? 'partnerB' : 'partnerA',
    title: doc.title,
    body: doc.body,
    dateLabel: doc.dateLabel,
    tint: ['rose', 'sky', 'butter', 'mint'].includes(doc.tint) ? doc.tint : 'rose',
  };
}

function docToPlace(doc: PlaceDoc): FavoritePlace {
  return {
    id: doc._id,
    name: doc.name,
    note: doc.note,
  };
}

export async function mongoEnsureSeeded(): Promise<void> {
  try {
    const db = await getMongoDb();
    const meta = db.collection<SiteMetaDoc>('site_meta');
    const existing = await meta.findOne({ _id: 1 });
    if (existing) return;

    try {
      await meta.insertOne({ _id: 1, seeded: 1, updatedAt: new Date() });
    } catch {
      // Another concurrent request already inserted the sentinel
      return;
    }

    const now = new Date();
    await db.collection<ProfileDoc>('couple_profiles').updateOne(
      { _id: 1 },
      {
        $setOnInsert: {
          ...DEFAULT_COUPLE_PROFILE,
          partnerBOutfitStyle: DEFAULT_COUPLE_PROFILE.partnerBOutfitStyle ?? 'dress',
          themeMode: 'light',
          updatedAt: now,
        },
      },
      { upsert: true },
    );

    if (INITIAL_MEMORIES.length > 0) {
      await db.collection<MemoryDoc>('memories').insertMany(
        INITIAL_MEMORIES.map((m) => {
          const { id, ...rest } = m;
          return { _id: id, ...rest, createdAt: now, updatedAt: now };
        }),
        { ordered: false },
      ).catch(() => {});
    }

    if (INITIAL_LOVE_NOTES.length > 0) {
      await db.collection<NoteDoc>('love_notes').insertMany(
        INITIAL_LOVE_NOTES.map((n) => {
          const { id, ...rest } = n;
          return { _id: id, ...rest, createdAt: now };
        }),
        { ordered: false },
      ).catch(() => {});
    }

    const derivedPlaces = derivePlacesFromMemories(INITIAL_MEMORIES);
    if (derivedPlaces.length > 0) {
      await db.collection<PlaceDoc>('favorite_places').insertMany(
        derivedPlaces.map((p) => {
          const { id, ...rest } = p;
          return { _id: id, ...rest, createdAt: now };
        }),
        { ordered: false },
      ).catch(() => {});
    }
  } catch (error) {
    throw wrapMongoError('ensureSeeded', error);
  }
}

export async function mongoGetSharedState(): Promise<SharedStorybookState> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const [metaDoc, profileDoc, memoryDocs, noteDocs, placeDocs] = await Promise.all([
      db.collection<SiteMetaDoc>('site_meta').findOne({ _id: 1 }),
      db.collection<ProfileDoc>('couple_profiles').findOne({ _id: 1 }),
      db
        .collection<MemoryDoc>('memories')
        .find()
        .sort({ chapterNumber: 1, createdAt: 1 })
        .toArray(),
      db.collection<NoteDoc>('love_notes').find().sort({ createdAt: -1 }).toArray(),
      db.collection<PlaceDoc>('favorite_places').find().sort({ createdAt: -1 }).toArray(),
    ]);

    return {
      profile: docToProfile(profileDoc),
      memories: memoryDocs.map(docToMemory),
      notes: noteDocs.map(docToNote),
      places: placeDocs.map(docToPlace),
      themeMode: docToTheme(profileDoc),
      visitCount: typeof metaDoc?.visitCount === 'number' ? metaDoc.visitCount : 0,
    };
  } catch (error) {
    throw wrapMongoError('getSharedState', error);
  }
}

export async function mongoIncrementVisitCount(): Promise<number> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const updated = await db.collection<SiteMetaDoc>('site_meta').findOneAndUpdate(
      { _id: 1 },
      {
        $inc: { visitCount: 1 },
        $set: { updatedAt: new Date() },
        $setOnInsert: { seeded: 1 },
      },
      { upsert: true, returnDocument: 'after' },
    );
    return typeof updated?.visitCount === 'number' ? updated.visitCount : 1;
  } catch (error) {
    throw wrapMongoError('incrementVisitCount', error);
  }
}

async function ensurePlaceRecordedMongo(
  db: Db,
  locationName: string,
  note: string,
): Promise<FavoritePlace | null> {
  const trimmed = locationName.trim();
  if (!trimmed) return null;
  const col = db.collection<PlaceDoc>('favorite_places');
  const existing = await col.find().toArray();
  if (existing.some((p) => p.name.trim().toLowerCase() === trimmed.toLowerCase())) {
    return null;
  }
  const newPlaceId = `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const doc: PlaceDoc = {
    _id: newPlaceId,
    name: trimmed,
    note,
    createdAt: new Date(),
  };
  await col.insertOne(doc);
  return docToPlace(doc);
}

export async function mongoUpsertProfile(profile: CoupleProfile): Promise<CoupleProfile> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    await db.collection<ProfileDoc>('couple_profiles').updateOne(
      { _id: 1 },
      {
        $set: {
          ...profile,
          partnerBOutfitStyle: profile.partnerBOutfitStyle ?? 'dress',
          updatedAt: new Date(),
        },
        $setOnInsert: {
          themeMode: 'light',
        },
      },
      { upsert: true },
    );
    const updated = await db.collection<ProfileDoc>('couple_profiles').findOne({ _id: 1 });
    return docToProfile(updated);
  } catch (error) {
    throw wrapMongoError('upsertProfile', error);
  }
}

export async function mongoUpdateThemeMode(themeMode: ThemeMode): Promise<ThemeMode> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    await db.collection<ProfileDoc>('couple_profiles').updateOne(
      { _id: 1 },
      { $set: { themeMode, updatedAt: new Date() } },
    );
    return themeMode;
  } catch (error) {
    throw wrapMongoError('updateThemeMode', error);
  }
}

export async function mongoCreateMemory(
  draft: MemoryDraft,
): Promise<{ memory: MemoryStory; addedPlace: FavoritePlace | null }> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const col = db.collection<MemoryDoc>('memories');
    const latest = await col.find().sort({ chapterNumber: -1 }).limit(1).toArray();
    const chapterNumber = (latest[0]?.chapterNumber ?? 0) + 1;
    const monthLabel =
      draft.monthLabel?.trim() || `Month ${String(chapterNumber).padStart(2, '0')}`;
    const id = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date();
    const doc: MemoryDoc = {
      _id: id,
      chapterNumber,
      monthLabel,
      title: draft.title,
      date: draft.date,
      location: draft.location,
      category: draft.category,
      excerpt: draft.excerpt,
      body: draft.body,
      imageUrl: draft.imageUrl,
      videoId: draft.videoId,
      videoName: draft.videoName,
      videoUrl: draft.videoUrl,
      illustrationKey: 'mornings',
      moodPose: draft.moodPose,
      songNote: draft.songNote,
      createdAt: now,
      updatedAt: now,
    };
    await col.insertOne(doc);

    const addedPlace = await ensurePlaceRecordedMongo(
      db,
      draft.location,
      `${monthLabel} · ${draft.title}`,
    );

    return { memory: docToMemory(doc), addedPlace };
  } catch (error) {
    throw wrapMongoError('createMemory', error);
  }
}

export async function mongoUpdateMemory(
  id: string,
  draft: MemoryDraft,
): Promise<{ memory: MemoryStory; addedPlace: FavoritePlace | null } | null> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const col = db.collection<MemoryDoc>('memories');
    const existing = await col.findOne({ _id: id });
    if (!existing) return null;

    const prevVideoId = existing.videoId;
    const prevImageId = extractImageId(existing.imageUrl);
    const nextImageId = extractImageId(draft.imageUrl);
    const updatedDoc: MemoryDoc = {
      ...existing,
      monthLabel: draft.monthLabel ?? existing.monthLabel,
      title: draft.title,
      date: draft.date,
      location: draft.location,
      category: draft.category,
      excerpt: draft.excerpt,
      body: draft.body,
      imageUrl: draft.imageUrl,
      videoId: draft.videoId,
      videoName: draft.videoName,
      videoUrl: draft.videoUrl,
      moodPose: draft.moodPose,
      songNote: draft.songNote,
      updatedAt: new Date(),
    };
    await col.replaceOne({ _id: id }, updatedDoc);

    if (prevVideoId && prevVideoId !== (draft.videoId ?? undefined)) {
      await db.collection<VideoDoc>('uploaded_videos').deleteOne({ _id: prevVideoId });
    }
    if (prevImageId && prevImageId !== nextImageId) {
      await db.collection<ImageDoc>('uploaded_images').deleteOne({ _id: prevImageId });
    }

    const addedPlace = await ensurePlaceRecordedMongo(
      db,
      draft.location,
      draft.monthLabel ? `${draft.monthLabel} · ${draft.title}` : draft.title,
    );

    return { memory: docToMemory(updatedDoc), addedPlace };
  } catch (error) {
    throw wrapMongoError('updateMemory', error);
  }
}

export async function mongoDeleteMemory(id: string): Promise<boolean> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const col = db.collection<MemoryDoc>('memories');
    const existing = await col.findOne({ _id: id });
    if (!existing) return false;
    await col.deleteOne({ _id: id });
    if (existing.videoId) {
      await db.collection<VideoDoc>('uploaded_videos').deleteOne({ _id: existing.videoId });
    }
    const imageId = extractImageId(existing.imageUrl);
    if (imageId) {
      await db.collection<ImageDoc>('uploaded_images').deleteOne({ _id: imageId });
    }
    return true;
  } catch (error) {
    throw wrapMongoError('deleteMemory', error);
  }
}

export async function mongoCreateNote(note: Omit<LoveNote, 'id'>): Promise<LoveNote> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const doc: NoteDoc = {
      _id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...note,
      createdAt: new Date(),
    };
    await db.collection<NoteDoc>('love_notes').insertOne(doc);
    return docToNote(doc);
  } catch (error) {
    throw wrapMongoError('createNote', error);
  }
}

export async function mongoUpdateNote(
  id: string,
  note: Omit<LoveNote, 'id'>,
): Promise<LoveNote | null> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const result = await db.collection<NoteDoc>('love_notes').findOneAndUpdate(
      { _id: id },
      {
        $set: {
          author: note.author,
          title: note.title,
          body: note.body,
          dateLabel: note.dateLabel,
          tint: note.tint,
        },
      },
      { returnDocument: 'after' },
    );
    return result ? docToNote(result) : null;
  } catch (error) {
    throw wrapMongoError('updateNote', error);
  }
}

export async function mongoDeleteNote(id: string): Promise<boolean> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const result = await db.collection<NoteDoc>('love_notes').deleteOne({ _id: id });
    return result.deletedCount > 0;
  } catch (error) {
    throw wrapMongoError('deleteNote', error);
  }
}

export async function mongoCreatePlace(
  name: string,
  note: string | undefined,
): Promise<FavoritePlace> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const doc: PlaceDoc = {
      _id: `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      note,
      createdAt: new Date(),
    };
    await db.collection<PlaceDoc>('favorite_places').insertOne(doc);
    return docToPlace(doc);
  } catch (error) {
    throw wrapMongoError('createPlace', error);
  }
}

export async function mongoUpdatePlace(
  id: string,
  name: string,
  note: string | undefined,
): Promise<FavoritePlace | null> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const result = await db.collection<PlaceDoc>('favorite_places').findOneAndUpdate(
      { _id: id },
      { $set: { name, note } },
      { returnDocument: 'after' },
    );
    return result ? docToPlace(result) : null;
  } catch (error) {
    throw wrapMongoError('updatePlace', error);
  }
}

export async function mongoDeletePlace(id: string): Promise<boolean> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const result = await db.collection<PlaceDoc>('favorite_places').deleteOne({ _id: id });
    return result.deletedCount > 0;
  } catch (error) {
    throw wrapMongoError('deletePlace', error);
  }
}

export async function mongoSaveVideoRecord(
  id: string,
  filename: string,
  contentType: string,
  data: Buffer,
): Promise<{ id: string; filename: string; contentType: string; sizeBytes: number }> {
  try {
    const db = await getMongoDb();
    await db.collection<VideoDoc>('uploaded_videos').insertOne({
      _id: id,
      filename,
      contentType,
      sizeBytes: data.length,
      data: new Binary(data),
      createdAt: new Date(),
    });
    return { id, filename, contentType, sizeBytes: data.length };
  } catch (error) {
    throw wrapMongoError('saveVideoRecord', error);
  }
}

export async function mongoGetVideoRecord(id: string) {
  try {
    const db = await getMongoDb();
    const doc = await db.collection<VideoDoc>('uploaded_videos').findOne({ _id: id });
    if (!doc) return null;
    const buffer = binaryToBuffer(doc.data);
    return {
      id: doc._id,
      filename: doc.filename,
      contentType: doc.contentType,
      sizeBytes: doc.sizeBytes,
      data: buffer,
    };
  } catch (error) {
    throw wrapMongoError('getVideoRecord', error);
  }
}

export async function mongoDeleteVideoRecord(id: string): Promise<boolean> {
  try {
    const db = await getMongoDb();
    const result = await db.collection<VideoDoc>('uploaded_videos').deleteOne({ _id: id });
    return result.deletedCount > 0;
  } catch (error) {
    throw wrapMongoError('deleteVideoRecord', error);
  }
}

export async function mongoSaveImageRecord(
  id: string,
  filename: string,
  contentType: string,
  data: Buffer,
): Promise<{ id: string; url: string; filename: string; contentType: string; sizeBytes: number }> {
  try {
    const db = await getMongoDb();
    await db.collection<ImageDoc>('uploaded_images').insertOne({
      _id: id,
      filename,
      contentType,
      sizeBytes: data.length,
      data: new Binary(data),
      createdAt: new Date(),
    });
    return {
      id,
      url: `/api/images/${encodeURIComponent(id)}`,
      filename,
      contentType,
      sizeBytes: data.length,
    };
  } catch (error) {
    throw wrapMongoError('saveImageRecord', error);
  }
}

export async function mongoGetImageRecord(id: string) {
  try {
    const db = await getMongoDb();
    const doc = await db.collection<ImageDoc>('uploaded_images').findOne({ _id: id });
    if (!doc) return null;
    const buffer = binaryToBuffer(doc.data);
    return {
      id: doc._id,
      filename: doc.filename,
      contentType: doc.contentType,
      sizeBytes: doc.sizeBytes,
      data: buffer,
    };
  } catch (error) {
    throw wrapMongoError('getImageRecord', error);
  }
}

export async function mongoDeleteImageRecord(id: string): Promise<boolean> {
  try {
    const db = await getMongoDb();
    const result = await db.collection<ImageDoc>('uploaded_images').deleteOne({ _id: id });
    return result.deletedCount > 0;
  } catch (error) {
    throw wrapMongoError('deleteImageRecord', error);
  }
}

export async function mongoResetToStarterStories(): Promise<SharedStorybookState> {
  try {
    const db = await getMongoDb();
    const now = new Date();
    await Promise.all([
      db.collection('memories').deleteMany({}),
      db.collection('love_notes').deleteMany({}),
      db.collection('favorite_places').deleteMany({}),
      db.collection('uploaded_videos').deleteMany({}),
      db.collection('uploaded_images').deleteMany({}),
    ]);

    await db.collection<SiteMetaDoc>('site_meta').updateOne(
      { _id: 1 },
      { $set: { seeded: 1, updatedAt: now } },
      { upsert: true },
    );

    await db.collection<ProfileDoc>('couple_profiles').updateOne(
      { _id: 1 },
      {
        $set: {
          ...DEFAULT_COUPLE_PROFILE,
          partnerBOutfitStyle: DEFAULT_COUPLE_PROFILE.partnerBOutfitStyle ?? 'dress',
          themeMode: 'light',
          updatedAt: now,
        },
      },
      { upsert: true },
    );

    await db.collection<MemoryDoc>('memories').insertMany(
      INITIAL_MEMORIES.map((m) => {
        const { id, ...rest } = m;
        return { _id: id, ...rest, createdAt: now, updatedAt: now };
      }),
    );

    await db.collection<NoteDoc>('love_notes').insertMany(
      INITIAL_LOVE_NOTES.map((n) => {
        const { id, ...rest } = n;
        return { _id: id, ...rest, createdAt: now };
      }),
    );

    const derivedPlaces = derivePlacesFromMemories(INITIAL_MEMORIES);
    await db.collection<PlaceDoc>('favorite_places').insertMany(
      derivedPlaces.map((p) => {
        const { id, ...rest } = p;
        return { _id: id, ...rest, createdAt: now };
      }),
    );

    return await mongoGetSharedState();
  } catch (error) {
    throw wrapMongoError('resetToStarterStories', error);
  }
}

export async function mongoGetHealth(): Promise<{
  backend: 'mongodb';
  counts: { memories: number; notes: number; places: number; images: number; videos: number };
}> {
  await mongoEnsureSeeded();
  try {
    const db = await getMongoDb();
    const [memoriesCount, notesCount, placesCount, imagesCount, videosCount] = await Promise.all([
      db.collection('memories').countDocuments(),
      db.collection('love_notes').countDocuments(),
      db.collection('favorite_places').countDocuments(),
      db.collection('uploaded_images').countDocuments(),
      db.collection('uploaded_videos').countDocuments(),
    ]);
    return {
      backend: 'mongodb',
      counts: {
        memories: memoriesCount,
        notes: notesCount,
        places: placesCount,
        images: imagesCount,
        videos: videosCount,
      },
    };
  } catch (error) {
    throw wrapMongoError('healthCheck', error);
  }
}
