import { asc, count, desc, eq, sql } from 'drizzle-orm';
import { DEFAULT_COUPLE_PROFILE, INITIAL_LOVE_NOTES, INITIAL_MEMORIES } from '../data/seedData.ts';
import type {
  CharacterPose,
  CoupleProfile,
  FavoritePlace,
  FemaleOutfitStyle,
  LoveNote,
  MemoryCategory,
  MemoryDraft,
  MemoryStory,
  ThemeMode,
} from '../types/memory.ts';
import { derivePlacesFromMemories } from '../utils/memoryLogic.ts';
import { getDb } from './index.ts';
import {
  mongoCreateMemory,
  mongoCreateNote,
  mongoCreatePlace,
  mongoDeleteImageRecord,
  mongoDeleteMemory,
  mongoDeleteNote,
  mongoDeletePlace,
  mongoDeleteVideoRecord,
  mongoEnsureSeeded,
  mongoGetHealth,
  mongoGetImageRecord,
  mongoGetSharedState,
  mongoGetVideoRecord,
  mongoIncrementVisitCount,
  mongoResetToStarterStories,
  mongoSaveImageRecord,
  mongoSaveVideoRecord,
  mongoUpdateMemory,
  mongoUpdateNote,
  mongoUpdatePlace,
  mongoUpdateThemeMode,
  mongoUpsertProfile,
  shouldUseMongo,
} from './mongo.ts';
import {
  coupleProfiles,
  favoritePlaces,
  loveNotes,
  memories,
  siteMeta,
  uploadedImages,
  uploadedVideos,
} from './schema.ts';

function extractImageId(imageUrl?: string | null): string | null {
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

function wrapDbError(context: string, error: unknown): Error {
  console.error(`Database error (${context}):`, error);
  return new Error('Could not reach shared storybook storage. Please try again.', {
    cause: error,
  });
}

function rowToProfile(row: typeof coupleProfiles.$inferSelect): CoupleProfile {
  return {
    partnerAName: row.partnerAName,
    partnerBName: row.partnerBName,
    partnerAHair: row.partnerAHair,
    partnerBHair: row.partnerBHair,
    partnerAOutfit: row.partnerAOutfit,
    partnerBOutfit: row.partnerBOutfit,
    partnerBOutfitStyle: (row.partnerBOutfitStyle === 'gown' ? 'gown' : 'dress') as FemaleOutfitStyle,
    partnerASkin: row.partnerASkin,
    partnerBSkin: row.partnerBSkin,
    startDate: row.startDate,
    headline: row.headline,
    tagline: row.tagline,
  };
}

function rowToTheme(row?: typeof coupleProfiles.$inferSelect): ThemeMode {
  if (!row) return 'light';
  return row.themeMode === 'dark' || row.themeMode === 'aurora' ? row.themeMode : 'light';
}

function rowToMemory(row: typeof memories.$inferSelect): MemoryStory {
  return {
    id: row.id,
    chapterNumber: row.chapterNumber,
    monthLabel: row.monthLabel ?? undefined,
    title: row.title,
    date: row.date,
    location: row.location,
    category: row.category as MemoryCategory,
    excerpt: row.excerpt,
    body: row.body,
    imageUrl: row.imageUrl ?? undefined,
    videoId: row.videoId ?? undefined,
    videoName: row.videoName ?? undefined,
    videoUrl: row.videoUrl ?? undefined,
    illustrationKey: (row.illustrationKey as MemoryStory['illustrationKey']) ?? undefined,
    moodPose: row.moodPose as CharacterPose,
    songNote: row.songNote ?? undefined,
  };
}

function rowToNote(row: typeof loveNotes.$inferSelect): LoveNote {
  return {
    id: row.id,
    author: row.author === 'partnerB' ? 'partnerB' : 'partnerA',
    title: row.title,
    body: row.body,
    dateLabel: row.dateLabel,
    tint: (['rose', 'sky', 'butter', 'mint'].includes(row.tint)
      ? row.tint
      : 'rose') as LoveNote['tint'],
  };
}

function rowToPlace(row: typeof favoritePlaces.$inferSelect): FavoritePlace {
  return {
    id: row.id,
    name: row.name,
    note: row.note ?? undefined,
  };
}

export async function ensureSeeded(): Promise<void> {
  if (shouldUseMongo()) return mongoEnsureSeeded();
  try {
    const db = getDb();
    const existing = await db.select().from(siteMeta).where(eq(siteMeta.id, 1)).limit(1);
    if (existing.length > 0) return;

    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(siteMeta)
        .values({ id: 1, seeded: 1 })
        .onConflictDoNothing()
        .returning();
      if (inserted.length === 0) return;

      await tx
        .insert(coupleProfiles)
        .values({
          id: 1,
          partnerAName: DEFAULT_COUPLE_PROFILE.partnerAName,
          partnerBName: DEFAULT_COUPLE_PROFILE.partnerBName,
          partnerAHair: DEFAULT_COUPLE_PROFILE.partnerAHair,
          partnerBHair: DEFAULT_COUPLE_PROFILE.partnerBHair,
          partnerAOutfit: DEFAULT_COUPLE_PROFILE.partnerAOutfit,
          partnerBOutfit: DEFAULT_COUPLE_PROFILE.partnerBOutfit,
          partnerBOutfitStyle: DEFAULT_COUPLE_PROFILE.partnerBOutfitStyle ?? 'dress',
          partnerASkin: DEFAULT_COUPLE_PROFILE.partnerASkin,
          partnerBSkin: DEFAULT_COUPLE_PROFILE.partnerBSkin,
          startDate: DEFAULT_COUPLE_PROFILE.startDate,
          headline: DEFAULT_COUPLE_PROFILE.headline,
          tagline: DEFAULT_COUPLE_PROFILE.tagline,
          themeMode: 'light',
        })
        .onConflictDoNothing();

      for (const mem of INITIAL_MEMORIES) {
        await tx
          .insert(memories)
          .values({
            id: mem.id,
            chapterNumber: mem.chapterNumber,
            monthLabel: mem.monthLabel ?? null,
            title: mem.title,
            date: mem.date,
            location: mem.location,
            category: mem.category,
            excerpt: mem.excerpt,
            body: mem.body,
            imageUrl: mem.imageUrl ?? null,
            videoId: mem.videoId ?? null,
            videoName: mem.videoName ?? null,
            videoUrl: mem.videoUrl ?? null,
            illustrationKey: mem.illustrationKey ?? null,
            moodPose: mem.moodPose,
            songNote: mem.songNote ?? null,
          })
          .onConflictDoNothing();
      }

      for (const note of INITIAL_LOVE_NOTES) {
        await tx
          .insert(loveNotes)
          .values({
            id: note.id,
            author: note.author,
            title: note.title,
            body: note.body,
            dateLabel: note.dateLabel,
            tint: note.tint,
          })
          .onConflictDoNothing();
      }

      const derivedPlaces = derivePlacesFromMemories(INITIAL_MEMORIES);
      for (const place of derivedPlaces) {
        await tx
          .insert(favoritePlaces)
          .values({
            id: place.id,
            name: place.name,
            note: place.note ?? null,
          })
          .onConflictDoNothing();
      }
    });
  } catch (error) {
    throw wrapDbError('ensureSeeded', error);
  }
}

export async function getSharedState(): Promise<SharedStorybookState> {
  if (shouldUseMongo()) return mongoGetSharedState();
  await ensureSeeded();
  try {
    const db = getDb();
    const [metaRows, profileRows, memoryRows, noteRows, placeRows] = await Promise.all([
      db.select({ visitCount: siteMeta.visitCount }).from(siteMeta).where(eq(siteMeta.id, 1)).limit(1),
      db.select().from(coupleProfiles).where(eq(coupleProfiles.id, 1)).limit(1),
      db.select().from(memories).orderBy(asc(memories.chapterNumber), asc(memories.createdAt)),
      db.select().from(loveNotes).orderBy(desc(loveNotes.createdAt)),
      db.select().from(favoritePlaces).orderBy(desc(favoritePlaces.createdAt)),
    ]);

    const profileRow = profileRows[0];
    return {
      profile: profileRow ? rowToProfile(profileRow) : DEFAULT_COUPLE_PROFILE,
      memories: memoryRows.map(rowToMemory),
      notes: noteRows.map(rowToNote),
      places: placeRows.map(rowToPlace),
      themeMode: rowToTheme(profileRow),
      visitCount: Number(metaRows[0]?.visitCount ?? 0),
    };
  } catch (error) {
    throw wrapDbError('getSharedState', error);
  }
}

export async function incrementVisitCount(): Promise<number> {
  if (shouldUseMongo()) return mongoIncrementVisitCount();
  await ensureSeeded();
  try {
    const db = getDb();
    const [updated] = await db
      .insert(siteMeta)
      .values({ id: 1, seeded: 1, visitCount: 1, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: siteMeta.id,
        set: {
          visitCount: sql`${siteMeta.visitCount} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning({ visitCount: siteMeta.visitCount });
    return Number(updated?.visitCount ?? 1);
  } catch (error) {
    throw wrapDbError('incrementVisitCount', error);
  }
}

async function ensurePlaceRecordedTx(
  tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],
  locationName: string,
  note: string,
): Promise<FavoritePlace | null> {
  const trimmed = locationName.trim();
  if (!trimmed) return null;
  const all = await tx.select().from(favoritePlaces);
  if (all.some((p) => p.name.trim().toLowerCase() === trimmed.toLowerCase())) {
    return null;
  }
  const newPlaceId = `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const [inserted] = await tx
    .insert(favoritePlaces)
    .values({
      id: newPlaceId,
      name: trimmed,
      note,
    })
    .returning();
  return rowToPlace(inserted);
}

export async function upsertProfile(profile: CoupleProfile): Promise<CoupleProfile> {
  if (shouldUseMongo()) return mongoUpsertProfile(profile);
  await ensureSeeded();
  try {
    const db = getDb();
    const [row] = await db
      .insert(coupleProfiles)
      .values({
        id: 1,
        partnerAName: profile.partnerAName,
        partnerBName: profile.partnerBName,
        partnerAHair: profile.partnerAHair,
        partnerBHair: profile.partnerBHair,
        partnerAOutfit: profile.partnerAOutfit,
        partnerBOutfit: profile.partnerBOutfit,
        partnerBOutfitStyle: profile.partnerBOutfitStyle ?? 'dress',
        partnerASkin: profile.partnerASkin,
        partnerBSkin: profile.partnerBSkin,
        startDate: profile.startDate,
        headline: profile.headline,
        tagline: profile.tagline,
        themeMode: 'light',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: coupleProfiles.id,
        set: {
          partnerAName: profile.partnerAName,
          partnerBName: profile.partnerBName,
          partnerAHair: profile.partnerAHair,
          partnerBHair: profile.partnerBHair,
          partnerAOutfit: profile.partnerAOutfit,
          partnerBOutfit: profile.partnerBOutfit,
          partnerBOutfitStyle: profile.partnerBOutfitStyle ?? 'dress',
          partnerASkin: profile.partnerASkin,
          partnerBSkin: profile.partnerBSkin,
          startDate: profile.startDate,
          headline: profile.headline,
          tagline: profile.tagline,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rowToProfile(row);
  } catch (error) {
    throw wrapDbError('upsertProfile', error);
  }
}

export async function updateThemeMode(themeMode: ThemeMode): Promise<ThemeMode> {
  if (shouldUseMongo()) return mongoUpdateThemeMode(themeMode);
  await ensureSeeded();
  try {
    const db = getDb();
    const [row] = await db
      .update(coupleProfiles)
      .set({ themeMode, updatedAt: new Date() })
      .where(eq(coupleProfiles.id, 1))
      .returning();
    return rowToTheme(row);
  } catch (error) {
    throw wrapDbError('updateThemeMode', error);
  }
}

export async function createMemory(
  draft: MemoryDraft,
): Promise<{ memory: MemoryStory; addedPlace: FavoritePlace | null }> {
  if (shouldUseMongo()) return mongoCreateMemory(draft);
  await ensureSeeded();
  try {
    const db = getDb();
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({ chapterNumber: memories.chapterNumber })
        .from(memories);
      const maxChapter = existingRows.reduce(
        (max, r) => (r.chapterNumber > max ? r.chapterNumber : max),
        0,
      );
      const chapterNumber = maxChapter + 1;
      const monthLabel =
        draft.monthLabel?.trim() || `Month ${String(chapterNumber).padStart(2, '0')}`;
      const id = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const [inserted] = await tx
        .insert(memories)
        .values({
          id,
          chapterNumber,
          monthLabel,
          title: draft.title,
          date: draft.date,
          location: draft.location,
          category: draft.category,
          excerpt: draft.excerpt,
          body: draft.body,
          imageUrl: draft.imageUrl ?? null,
          videoId: draft.videoId ?? null,
          videoName: draft.videoName ?? null,
          videoUrl: draft.videoUrl ?? null,
          illustrationKey: 'mornings',
          moodPose: draft.moodPose,
          songNote: draft.songNote ?? null,
          updatedAt: new Date(),
        })
        .returning();

      const addedPlace = await ensurePlaceRecordedTx(
        tx,
        draft.location,
        `${monthLabel} · ${draft.title}`,
      );

      return { memory: rowToMemory(inserted), addedPlace };
    });
  } catch (error) {
    throw wrapDbError('createMemory', error);
  }
}

export async function updateMemory(
  id: string,
  draft: MemoryDraft,
): Promise<{ memory: MemoryStory; addedPlace: FavoritePlace | null } | null> {
  if (shouldUseMongo()) return mongoUpdateMemory(id, draft);
  await ensureSeeded();
  try {
    const db = getDb();
    return await db.transaction(async (tx) => {
      const existing = await tx.select().from(memories).where(eq(memories.id, id)).limit(1);
      if (existing.length === 0) return null;

      const prevVideoId = existing[0].videoId;
      const prevImageId = extractImageId(existing[0].imageUrl);
      const nextImageId = extractImageId(draft.imageUrl);
      const [updated] = await tx
        .update(memories)
        .set({
          monthLabel: draft.monthLabel ?? existing[0].monthLabel,
          title: draft.title,
          date: draft.date,
          location: draft.location,
          category: draft.category,
          excerpt: draft.excerpt,
          body: draft.body,
          imageUrl: draft.imageUrl ?? null,
          videoId: draft.videoId ?? null,
          videoName: draft.videoName ?? null,
          videoUrl: draft.videoUrl ?? null,
          moodPose: draft.moodPose,
          songNote: draft.songNote ?? null,
          updatedAt: new Date(),
        })
        .where(eq(memories.id, id))
        .returning();

      if (prevVideoId && prevVideoId !== (draft.videoId ?? null)) {
        await tx.delete(uploadedVideos).where(eq(uploadedVideos.id, prevVideoId));
      }
      if (prevImageId && prevImageId !== nextImageId) {
        await tx.delete(uploadedImages).where(eq(uploadedImages.id, prevImageId));
      }

      const addedPlace = await ensurePlaceRecordedTx(
        tx,
        draft.location,
        draft.monthLabel ? `${draft.monthLabel} · ${draft.title}` : draft.title,
      );

      return { memory: rowToMemory(updated), addedPlace };
    });
  } catch (error) {
    throw wrapDbError('updateMemory', error);
  }
}

export async function deleteMemory(id: string): Promise<boolean> {
  if (shouldUseMongo()) return mongoDeleteMemory(id);
  await ensureSeeded();
  try {
    const db = getDb();
    return await db.transaction(async (tx) => {
      const existing = await tx.select().from(memories).where(eq(memories.id, id)).limit(1);
      if (existing.length === 0) return false;
      const videoId = existing[0].videoId;
      const imageId = extractImageId(existing[0].imageUrl);
      await tx.delete(memories).where(eq(memories.id, id));
      if (videoId) {
        await tx.delete(uploadedVideos).where(eq(uploadedVideos.id, videoId));
      }
      if (imageId) {
        await tx.delete(uploadedImages).where(eq(uploadedImages.id, imageId));
      }
      return true;
    });
  } catch (error) {
    throw wrapDbError('deleteMemory', error);
  }
}

export async function createNote(note: Omit<LoveNote, 'id'>): Promise<LoveNote> {
  if (shouldUseMongo()) return mongoCreateNote(note);
  await ensureSeeded();
  try {
    const db = getDb();
    const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const [inserted] = await db
      .insert(loveNotes)
      .values({
        id,
        author: note.author,
        title: note.title,
        body: note.body,
        dateLabel: note.dateLabel,
        tint: note.tint,
      })
      .returning();
    return rowToNote(inserted);
  } catch (error) {
    throw wrapDbError('createNote', error);
  }
}

export async function updateNote(
  id: string,
  note: Omit<LoveNote, 'id'>,
): Promise<LoveNote | null> {
  if (shouldUseMongo()) return mongoUpdateNote(id, note);
  await ensureSeeded();
  try {
    const db = getDb();
    const [updated] = await db
      .update(loveNotes)
      .set({
        author: note.author,
        title: note.title,
        body: note.body,
        dateLabel: note.dateLabel,
        tint: note.tint,
      })
      .where(eq(loveNotes.id, id))
      .returning();
    return updated ? rowToNote(updated) : null;
  } catch (error) {
    throw wrapDbError('updateNote', error);
  }
}

export async function deleteNote(id: string): Promise<boolean> {
  if (shouldUseMongo()) return mongoDeleteNote(id);
  await ensureSeeded();
  try {
    const db = getDb();
    const deleted = await db.delete(loveNotes).where(eq(loveNotes.id, id)).returning();
    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('deleteNote', error);
  }
}

export async function createPlace(
  name: string,
  note: string | undefined,
): Promise<FavoritePlace> {
  if (shouldUseMongo()) return mongoCreatePlace(name, note);
  await ensureSeeded();
  try {
    const db = getDb();
    const id = `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const [inserted] = await db
      .insert(favoritePlaces)
      .values({
        id,
        name,
        note: note ?? null,
      })
      .returning();
    return rowToPlace(inserted);
  } catch (error) {
    throw wrapDbError('createPlace', error);
  }
}

export async function updatePlace(
  id: string,
  name: string,
  note: string | undefined,
): Promise<FavoritePlace | null> {
  if (shouldUseMongo()) return mongoUpdatePlace(id, name, note);
  await ensureSeeded();
  try {
    const db = getDb();
    const [updated] = await db
      .update(favoritePlaces)
      .set({
        name,
        note: note ?? null,
      })
      .where(eq(favoritePlaces.id, id))
      .returning();
    return updated ? rowToPlace(updated) : null;
  } catch (error) {
    throw wrapDbError('updatePlace', error);
  }
}

export async function deletePlace(id: string): Promise<boolean> {
  if (shouldUseMongo()) return mongoDeletePlace(id);
  await ensureSeeded();
  try {
    const db = getDb();
    const deleted = await db
      .delete(favoritePlaces)
      .where(eq(favoritePlaces.id, id))
      .returning();
    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('deletePlace', error);
  }
}

export async function saveVideoRecord(
  id: string,
  filename: string,
  contentType: string,
  data: Buffer,
): Promise<{ id: string; filename: string; contentType: string; sizeBytes: number }> {
  if (shouldUseMongo()) return mongoSaveVideoRecord(id, filename, contentType, data);
  try {
    const db = getDb();
    const [inserted] = await db
      .insert(uploadedVideos)
      .values({
        id,
        filename,
        contentType,
        sizeBytes: data.length,
        data,
      })
      .returning({
        id: uploadedVideos.id,
        filename: uploadedVideos.filename,
        contentType: uploadedVideos.contentType,
        sizeBytes: uploadedVideos.sizeBytes,
      });
    return inserted;
  } catch (error) {
    throw wrapDbError('saveVideoRecord', error);
  }
}

export async function getVideoRecord(id: string) {
  if (shouldUseMongo()) return mongoGetVideoRecord(id);
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(uploadedVideos)
      .where(eq(uploadedVideos.id, id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    throw wrapDbError('getVideoRecord', error);
  }
}

export async function deleteVideoRecord(id: string): Promise<boolean> {
  if (shouldUseMongo()) return mongoDeleteVideoRecord(id);
  try {
    const db = getDb();
    const deleted = await db
      .delete(uploadedVideos)
      .where(eq(uploadedVideos.id, id))
      .returning({ id: uploadedVideos.id });
    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('deleteVideoRecord', error);
  }
}

export async function saveImageRecord(
  id: string,
  filename: string,
  contentType: string,
  data: Buffer,
): Promise<{ id: string; url: string; filename: string; contentType: string; sizeBytes: number }> {
  if (shouldUseMongo()) return mongoSaveImageRecord(id, filename, contentType, data);
  try {
    const db = getDb();
    const [inserted] = await db
      .insert(uploadedImages)
      .values({
        id,
        filename,
        contentType,
        sizeBytes: data.length,
        data,
      })
      .returning({
        id: uploadedImages.id,
        filename: uploadedImages.filename,
        contentType: uploadedImages.contentType,
        sizeBytes: uploadedImages.sizeBytes,
      });
    return {
      ...inserted,
      url: `/api/images/${encodeURIComponent(inserted.id)}`,
    };
  } catch (error) {
    throw wrapDbError('saveImageRecord', error);
  }
}

export async function getImageRecord(id: string) {
  if (shouldUseMongo()) return mongoGetImageRecord(id);
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(uploadedImages)
      .where(eq(uploadedImages.id, id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    throw wrapDbError('getImageRecord', error);
  }
}

export async function deleteImageRecord(id: string): Promise<boolean> {
  if (shouldUseMongo()) return mongoDeleteImageRecord(id);
  try {
    const db = getDb();
    const deleted = await db
      .delete(uploadedImages)
      .where(eq(uploadedImages.id, id))
      .returning({ id: uploadedImages.id });
    return deleted.length > 0;
  } catch (error) {
    throw wrapDbError('deleteImageRecord', error);
  }
}

export async function resetToStarterStories(): Promise<SharedStorybookState> {
  if (shouldUseMongo()) return mongoResetToStarterStories();
  try {
    const db = getDb();
    await db.transaction(async (tx) => {
      await tx.delete(memories);
      await tx.delete(loveNotes);
      await tx.delete(favoritePlaces);
      await tx.delete(uploadedVideos);
      await tx.delete(uploadedImages);

      await tx
        .insert(siteMeta)
        .values({ id: 1, seeded: 1, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: siteMeta.id,
          set: { seeded: 1, updatedAt: new Date() },
        });

      await tx
        .insert(coupleProfiles)
        .values({
          id: 1,
          partnerAName: DEFAULT_COUPLE_PROFILE.partnerAName,
          partnerBName: DEFAULT_COUPLE_PROFILE.partnerBName,
          partnerAHair: DEFAULT_COUPLE_PROFILE.partnerAHair,
          partnerBHair: DEFAULT_COUPLE_PROFILE.partnerBHair,
          partnerAOutfit: DEFAULT_COUPLE_PROFILE.partnerAOutfit,
          partnerBOutfit: DEFAULT_COUPLE_PROFILE.partnerBOutfit,
          partnerBOutfitStyle: DEFAULT_COUPLE_PROFILE.partnerBOutfitStyle ?? 'dress',
          partnerASkin: DEFAULT_COUPLE_PROFILE.partnerASkin,
          partnerBSkin: DEFAULT_COUPLE_PROFILE.partnerBSkin,
          startDate: DEFAULT_COUPLE_PROFILE.startDate,
          headline: DEFAULT_COUPLE_PROFILE.headline,
          tagline: DEFAULT_COUPLE_PROFILE.tagline,
          themeMode: 'light',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: coupleProfiles.id,
          set: {
            partnerAName: DEFAULT_COUPLE_PROFILE.partnerAName,
            partnerBName: DEFAULT_COUPLE_PROFILE.partnerBName,
            partnerAHair: DEFAULT_COUPLE_PROFILE.partnerAHair,
            partnerBHair: DEFAULT_COUPLE_PROFILE.partnerBHair,
            partnerAOutfit: DEFAULT_COUPLE_PROFILE.partnerAOutfit,
            partnerBOutfit: DEFAULT_COUPLE_PROFILE.partnerBOutfit,
            partnerBOutfitStyle: DEFAULT_COUPLE_PROFILE.partnerBOutfitStyle ?? 'dress',
            partnerASkin: DEFAULT_COUPLE_PROFILE.partnerASkin,
            partnerBSkin: DEFAULT_COUPLE_PROFILE.partnerBSkin,
            startDate: DEFAULT_COUPLE_PROFILE.startDate,
            headline: DEFAULT_COUPLE_PROFILE.headline,
            tagline: DEFAULT_COUPLE_PROFILE.tagline,
            themeMode: 'light',
            updatedAt: new Date(),
          },
        });

      for (const mem of INITIAL_MEMORIES) {
        await tx.insert(memories).values({
          id: mem.id,
          chapterNumber: mem.chapterNumber,
          monthLabel: mem.monthLabel ?? null,
          title: mem.title,
          date: mem.date,
          location: mem.location,
          category: mem.category,
          excerpt: mem.excerpt,
          body: mem.body,
          imageUrl: mem.imageUrl ?? null,
          videoId: null,
          videoName: null,
          videoUrl: null,
          illustrationKey: mem.illustrationKey ?? null,
          moodPose: mem.moodPose,
          songNote: mem.songNote ?? null,
        });
      }

      for (const note of INITIAL_LOVE_NOTES) {
        await tx.insert(loveNotes).values({
          id: note.id,
          author: note.author,
          title: note.title,
          body: note.body,
          dateLabel: note.dateLabel,
          tint: note.tint,
        });
      }

      const derivedPlaces = derivePlacesFromMemories(INITIAL_MEMORIES);
      for (const place of derivedPlaces) {
        await tx.insert(favoritePlaces).values({
          id: place.id,
          name: place.name,
          note: place.note ?? null,
        });
      }
    });

    return await getSharedState();
  } catch (error) {
    throw wrapDbError('resetToStarterStories', error);
  }
}

export async function getDatabaseHealth(): Promise<{
  backend: 'mongodb' | 'postgres';
  counts: { memories: number; notes: number; places: number; images: number; videos: number };
}> {
  if (shouldUseMongo()) return mongoGetHealth();
  await ensureSeeded();
  try {
    const db = getDb();
    const [memRows, noteRows, placeRows, imgRows, vidRows] = await Promise.all([
      db.select({ value: count() }).from(memories),
      db.select({ value: count() }).from(loveNotes),
      db.select({ value: count() }).from(favoritePlaces),
      db.select({ value: count() }).from(uploadedImages),
      db.select({ value: count() }).from(uploadedVideos),
    ]);
    return {
      backend: 'postgres',
      counts: {
        memories: Number(memRows[0]?.value ?? 0),
        notes: Number(noteRows[0]?.value ?? 0),
        places: Number(placeRows[0]?.value ?? 0),
        images: Number(imgRows[0]?.value ?? 0),
        videos: Number(vidRows[0]?.value ?? 0),
      },
    };
  } catch (error) {
    throw wrapDbError('healthCheck', error);
  }
}
