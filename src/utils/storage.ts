import { DEFAULT_COUPLE_PROFILE, INITIAL_LOVE_NOTES, INITIAL_MEMORIES } from '../data/seedData';
import type {
  CoupleProfile,
  FavoritePlace,
  LoveNote,
  MemoryStory,
  ThemeMode,
} from '../types/memory';
import { derivePlacesFromMemories } from './memoryLogic';

const KEYS = {
  memories: 'our-little-orbit-memories-v2',
  profile: 'our-little-orbit-profile-v1',
  notes: 'our-little-orbit-notes-v1',
  places: 'our-little-orbit-places-v1',
  theme: 'our-little-orbit-theme-v1',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function loadMemories(): MemoryStory[] {
  const stored = safeRead<MemoryStory[] | null>(KEYS.memories, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_MEMORIES;
}

export function saveMemories(memories: MemoryStory[]): void {
  safeWrite(KEYS.memories, memories);
}

export function loadProfile(): CoupleProfile {
  const stored = safeRead<Partial<CoupleProfile> | null>(KEYS.profile, null);
  if (!stored || typeof stored !== 'object') return DEFAULT_COUPLE_PROFILE;
  const merged = { ...DEFAULT_COUPLE_PROFILE, ...stored };
  if (merged.partnerAName === 'Aarav' && merged.partnerBName === 'Meera') {
    merged.partnerAName = DEFAULT_COUPLE_PROFILE.partnerAName;
    merged.partnerBName = DEFAULT_COUPLE_PROFILE.partnerBName;
  }
  if (merged.startDate === '2024-03-14') {
    merged.startDate = DEFAULT_COUPLE_PROFILE.startDate;
  }
  return merged;
}

export function saveProfile(profile: CoupleProfile): void {
  safeWrite(KEYS.profile, profile);
}

export function loadNotes(): LoveNote[] {
  const stored = safeRead<LoveNote[] | null>(KEYS.notes, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : INITIAL_LOVE_NOTES;
}

export function saveNotes(notes: LoveNote[]): void {
  safeWrite(KEYS.notes, notes);
}

export function loadPlaces(memories: MemoryStory[]): FavoritePlace[] {
  const stored = safeRead<FavoritePlace[] | null>(KEYS.places, null);
  if (Array.isArray(stored)) {
    return stored.filter(
      (p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim().length > 0,
    );
  }
  return derivePlacesFromMemories(memories);
}

export function savePlaces(places: FavoritePlace[]): void {
  safeWrite(KEYS.places, places);
}

export function loadThemeMode(): ThemeMode {
  const stored = safeRead<string>(KEYS.theme, 'light');
  if (stored === 'dark' || stored === 'aurora' || stored === 'light') {
    return stored;
  }
  return 'light';
}

export function saveThemeMode(mode: ThemeMode): void {
  safeWrite(KEYS.theme, mode);
}
