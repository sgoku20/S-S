import type {
  CoupleProfile,
  FavoritePlace,
  LoveNote,
  MemoryDraft,
  MemoryStory,
  ThemeMode,
} from '../types/memory';

export interface SharedStorybookState {
  profile: CoupleProfile;
  memories: MemoryStory[];
  notes: LoveNote[];
  places: FavoritePlace[];
  themeMode: ThemeMode;
  visitCount: number;
}

export interface AppConfig {
  maxVideoBytes: number;
  maxVideoLabel: string;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data && typeof data.error === 'string' && data.error.trim().length > 0) {
      return data.error;
    }
  } catch {
    // Ignore non-JSON error body
  }
  return fallback;
}

export async function fetchAppConfig(): Promise<AppConfig> {
  const res = await fetch('/api/config', { cache: 'no-store' });
  if (!res.ok) {
    return {
      maxVideoBytes: 15 * 1024 * 1024,
      maxVideoLabel: '15 MB',
    };
  }
  return (await res.json()) as AppConfig;
}

export async function fetchSharedState(): Promise<SharedStorybookState> {
  const res = await fetch('/api/state', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not load shared stories.'));
  }
  return (await res.json()) as SharedStorybookState;
}

export async function saveProfileRemote(profile: CoupleProfile): Promise<CoupleProfile> {
  const res = await fetch('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not save couple profile.'));
  }
  const data = (await res.json()) as { profile: CoupleProfile };
  return data.profile;
}

export async function saveThemeRemote(themeMode: ThemeMode): Promise<ThemeMode> {
  const res = await fetch('/api/theme', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ themeMode }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not save theme mood.'));
  }
  const data = (await res.json()) as { themeMode: ThemeMode };
  return data.themeMode;
}

export async function createMemoryRemote(
  draft: MemoryDraft,
): Promise<{ memory: MemoryStory; addedPlace: FavoritePlace | null }> {
  const res = await fetch('/api/memories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not save story chapter.'));
  }
  return (await res.json()) as { memory: MemoryStory; addedPlace: FavoritePlace | null };
}

export async function updateMemoryRemote(
  id: string,
  draft: MemoryDraft,
): Promise<{ memory: MemoryStory; addedPlace: FavoritePlace | null }> {
  const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not update story chapter.'));
  }
  return (await res.json()) as { memory: MemoryStory; addedPlace: FavoritePlace | null };
}

export async function deleteMemoryRemote(id: string): Promise<void> {
  const res = await fetch(`/api/memories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not delete story chapter.'));
  }
}

export async function createNoteRemote(note: Omit<LoveNote, 'id'>): Promise<LoveNote> {
  const res = await fetch('/api/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(note),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not save note.'));
  }
  const data = (await res.json()) as { note: LoveNote };
  return data.note;
}

export async function updateNoteRemote(
  id: string,
  note: Omit<LoveNote, 'id'>,
): Promise<LoveNote> {
  const res = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(note),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not update note.'));
  }
  const data = (await res.json()) as { note: LoveNote };
  return data.note;
}

export async function deleteNoteRemote(id: string): Promise<void> {
  const res = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not delete note.'));
  }
}

export async function createPlaceRemote(
  name: string,
  note?: string,
): Promise<FavoritePlace> {
  const res = await fetch('/api/places', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, note }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not add place.'));
  }
  const data = (await res.json()) as { place: FavoritePlace };
  return data.place;
}

export async function updatePlaceRemote(
  id: string,
  name: string,
  note?: string,
): Promise<FavoritePlace> {
  const res = await fetch(`/api/places/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, note }),
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not update place.'));
  }
  const data = (await res.json()) as { place: FavoritePlace };
  return data.place;
}

export async function deletePlaceRemote(id: string): Promise<void> {
  const res = await fetch(`/api/places/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not delete place.'));
  }
}

export async function uploadImageFromDataUrl(
  dataUrl: string,
  filename = 'story-photo.jpg',
): Promise<{ id: string; url: string }> {
  const blobRes = await fetch(dataUrl);
  const blob = await blobRes.blob();
  const contentType = blob.type || 'image/jpeg';
  const res = await fetch('/api/images', {
    method: 'POST',
    headers: {
      'Content-Type': contentType,
      'X-Image-Filename': encodeURIComponent(filename),
    },
    body: blob,
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not upload photo.'));
  }
  return (await res.json()) as { id: string; url: string };
}

export async function uploadVideoRemote(
  file: File,
): Promise<{ id: string; filename: string; contentType: string; sizeBytes: number }> {
  const res = await fetch('/api/videos', {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'video/mp4',
      'X-Video-Filename': encodeURIComponent(file.name),
    },
    body: file,
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not upload video.'));
  }
  return (await res.json()) as {
    id: string;
    filename: string;
    contentType: string;
    sizeBytes: number;
  };
}

export async function deleteVideoRemote(id: string): Promise<void> {
  const res = await fetch(`/api/videos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    if (res.status === 404) return;
    throw new Error(await readErrorMessage(res, 'Could not delete video.'));
  }
}

export async function resetStarterStoriesRemote(): Promise<SharedStorybookState> {
  const res = await fetch('/api/reset', {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not reset starter stories.'));
  }
  return (await res.json()) as SharedStorybookState;
}

export async function incrementVisitCountRemote(): Promise<number> {
  const res = await fetch('/api/visits', {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error(await readErrorMessage(res, 'Could not update visit count.'));
  }
  const data = (await res.json()) as { visitCount: number };
  return data.visitCount;
}
