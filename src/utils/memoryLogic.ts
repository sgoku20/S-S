import type {
  CharacterPose,
  CouplePoseMetrics,
  FavoritePlace,
  MemoryCategory,
  MemoryDraft,
  MemoryStory,
  MemoryValidationErrors,
  SortOrder,
} from '../types/memory';

export const MEMORY_CATEGORIES: MemoryCategory[] = [
  'Firsts',
  'Adventures',
  'Cozy Days',
  'Milestones',
];

export interface RelationshipDuration {
  totalDays: number;
  years: number;
  months: number;
  days: number;
  isValid: boolean;
}

/**
 * Safely parses a YYYY-MM-DD date string in local midnight terms without
 * timezone off-by-one shifts.
 */
export function parseLocalDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function calculateDaysTogether(
  startDateStr: string,
  now: Date = new Date(),
): RelationshipDuration {
  const start = parseLocalDate(startDateStr);
  if (!start) {
    return { totalDays: 0, years: 0, months: 0, days: 0, isValid: false };
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - start.getTime();
  if (diffMs < 0) {
    return { totalDays: 0, years: 0, months: 0, days: 0, isValid: true };
  }

  const totalDays = Math.floor(diffMs / 86_400_000);

  let years = today.getFullYear() - start.getFullYear();
  let months = today.getMonth() - start.getMonth();
  let days = today.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(
      today.getFullYear(),
      today.getMonth(),
      0,
    ).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return { totalDays, years, months, days, isValid: true };
}

export interface ExactRelationshipDuration {
  totalDays: number;
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isValid: boolean;
}

/**
 * Computes exact elapsed calendar years, months, days, hours, minutes, and
 * seconds since startDateStr (local midnight).
 */
export function calculateExactDuration(
  startDateStr: string,
  now: Date = new Date(),
): ExactRelationshipDuration {
  const start = parseLocalDate(startDateStr);
  if (!start) {
    return {
      totalDays: 0,
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isValid: false,
    };
  }

  const diffMs = now.getTime() - start.getTime();
  if (diffMs < 0) {
    return {
      totalDays: 0,
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isValid: true,
    };
  }

  const totalDays = Math.floor(diffMs / 86_400_000);
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthLastDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      0,
    ).getDate();
    days += prevMonthLastDay;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    totalDays,
    years,
    months,
    days,
    hours: now.getHours(),
    minutes: now.getMinutes(),
    seconds: now.getSeconds(),
    isValid: true,
  };
}

export function formatReadableDate(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) {
    return dateStr;
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function filterAndSortMemories(
  memories: MemoryStory[],
  category: MemoryCategory | 'All',
  sortOrder: SortOrder,
): MemoryStory[] {
  const filtered =
    category === 'All'
      ? [...memories]
      : memories.filter((item) => item.category === category);

  filtered.sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) {
      return sortOrder === 'chronological' ? cmp : -cmp;
    }
    return sortOrder === 'chronological'
      ? a.chapterNumber - b.chapterNumber
      : b.chapterNumber - a.chapterNumber;
  });

  return filtered;
}

export function validateMemoryDraft(draft: MemoryDraft): MemoryValidationErrors {
  const errors: MemoryValidationErrors = {};

  if (!draft.title || draft.title.trim().length < 2) {
    errors.title = 'Please give this memory a short title (at least 2 characters).';
  }
  if (!parseLocalDate(draft.date)) {
    errors.date = 'Please pick a valid date (YYYY-MM-DD).';
  }
  if (!draft.location || draft.location.trim().length < 2) {
    errors.location = 'Please add where this memory happened.';
  }
  if (!draft.body || draft.body.trim().length < 12) {
    errors.body = 'Write at least a sentence or two about what happened (12+ characters).';
  }

  return errors;
}

export function hasValidationErrors(errors: MemoryValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function nextChapterNumber(memories: MemoryStory[]): number {
  if (memories.length === 0) return 1;
  return Math.max(...memories.map((m) => m.chapterNumber)) + 1;
}

export function suggestNextChapterDate(memories: MemoryStory[]): string {
  const newest = filterAndSortMemories(memories, 'All', 'newest')[0];
  const parsed = newest ? parseLocalDate(newest.date) : null;
  if (!parsed) {
    return '2026-05-12';
  }
  const targetYear = parsed.getMonth() === 11 ? parsed.getFullYear() + 1 : parsed.getFullYear();
  const targetMonth = (parsed.getMonth() + 1) % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const targetDay = Math.min(parsed.getDate(), maxDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
}

export function derivePlacesFromMemories(memories: MemoryStory[]): FavoritePlace[] {
  const seen = new Set<string>();
  const places: FavoritePlace[] = [];
  const ordered = filterAndSortMemories(memories, 'All', 'chronological');

  for (const m of ordered) {
    const trimmed = m.location.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    places.push({
      id: `place-${m.id}`,
      name: trimmed,
      note: m.monthLabel ? `${m.monthLabel} · ${m.title}` : m.title,
    });
  }
  return places;
}

export function computeTimelineStats(
  memories: MemoryStory[],
  startDateStr: string,
  now: Date = new Date(),
) {
  const duration = calculateDaysTogether(startDateStr, now);
  const uniquePlaces = new Set(
    memories.map((m) => m.location.trim().toLowerCase()).filter(Boolean),
  );
  const sortedNewest = filterAndSortMemories(memories, 'All', 'newest');
  const latestMemory = sortedNewest[0] ?? null;

  return {
    totalDays: duration.totalDays,
    years: duration.years,
    months: duration.months,
    storyCount: memories.length,
    placesCount: uniquePlaces.size,
    latestTitle: latestMemory ? latestMemory.title : 'Write your first chapter',
    latestDate: latestMemory ? formatReadableDate(latestMemory.date) : '',
  };
}

/**
 * Deterministic pose kinematics shared between the 2D SVG and 3D Three.js
 * couple characters so both views feel like the same joyful duo.
 */
export function getCharacterPoseMetrics(
  pose: CharacterPose,
  timeSeconds: number,
): CouplePoseMetrics {
  const breath = Math.sin(timeSeconds * 2.2);
  const waveOsc = Math.sin(timeSeconds * 5.2);

  if (pose === 'hold-hands') {
    const gentleSway = Math.sin(timeSeconds * 1.9);
    return {
      waveSwing: 0,
      holdBlend: 1,
      jumpLift: Math.max(0, Math.sin(timeSeconds * 2.4)) * 0.08,
      walkStride: 0,
      headTiltA: 0.12 + gentleSway * 0.04,
      headTiltB: -0.12 + gentleSway * 0.04,
      armARightDeg: -56 + gentleSway * 3,
      armALeftDeg: 14 + breath * 3,
      armBLeftDeg: 56 - gentleSway * 3,
      armBRightDeg: -14 - breath * 3,
      bodySwayDeg: gentleSway * 2.4,
      heartsActive: true,
    };
  }

  if (pose === 'walk') {
    const stride = Math.sin(timeSeconds * 4.4);
    const bounce = Math.abs(stride);
    return {
      waveSwing: 0,
      holdBlend: 0.92,
      jumpLift: bounce * 0.24,
      walkStride: stride,
      headTiltA: stride * 0.05 + 0.05,
      headTiltB: -stride * 0.05 - 0.05,
      armARightDeg: -54 + stride * 6,
      armALeftDeg: 18 - stride * 24,
      armBLeftDeg: 54 - stride * 6,
      armBRightDeg: -18 + stride * 24,
      bodySwayDeg: stride * 3.2,
      heartsActive: true,
    };
  }

  if (pose === 'jump') {
    const phase = (timeSeconds * 2.1) % (Math.PI * 2);
    const hop = Math.max(0, Math.sin(phase));
    const lift = hop * hop;
    return {
      waveSwing: Math.sin(timeSeconds * 7),
      holdBlend: 0.35,
      jumpLift: lift,
      walkStride: 0,
      headTiltA: -0.06 + Math.sin(timeSeconds * 4) * 0.06,
      headTiltB: 0.06 - Math.sin(timeSeconds * 4) * 0.06,
      armARightDeg: -142 - lift * 20,
      armALeftDeg: 146 + lift * 16,
      armBLeftDeg: 142 + lift * 20,
      armBRightDeg: -146 - lift * 16,
      bodySwayDeg: Math.sin(timeSeconds * 4.2) * 3.5,
      heartsActive: true,
    };
  }

  // Default: cheerful wave hello (arms clearly raised outward beside shoulders)
  return {
    waveSwing: waveOsc,
    holdBlend: 0.12,
    jumpLift: Math.max(0, breath) * 0.08,
    walkStride: 0,
    headTiltA: -0.05 + breath * 0.03,
    headTiltB: 0.05 - breath * 0.03,
    armARightDeg: -16 + breath * 3,
    armALeftDeg: 118 + waveOsc * 18,
    armBLeftDeg: 16 - breath * 3,
    armBRightDeg: -118 - waveOsc * 18,
    bodySwayDeg: breath * 1.8,
    heartsActive: false,
  };
}

export interface ParsedVideoSource {
  kind: 'embed' | 'direct' | 'invalid';
  src?: string;
}

/**
 * Safely classifies a pasted video link into a YouTube/Vimeo embed URL, a
 * direct https video file URL, or invalid. Rejects unsafe schemes.
 */
export function parseVideoSource(rawUrl: string): ParsedVideoSource {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { kind: 'invalid' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'invalid' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'invalid' };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  // YouTube (youtube.com/watch?v=, youtu.be/, youtube.com/shorts/, youtube.com/embed/)
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    const vParam = parsed.searchParams.get('v');
    const pathMatch = parsed.pathname.match(/^\/(?:shorts|embed)\/([A-Za-z0-9_-]{6,})/);
    const id = vParam || pathMatch?.[1];
    if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) {
      return { kind: 'embed', src: `https://www.youtube.com/embed/${id}` };
    }
    return { kind: 'invalid' };
  }
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\//, '').split('/')[0];
    if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) {
      return { kind: 'embed', src: `https://www.youtube.com/embed/${id}` };
    }
    return { kind: 'invalid' };
  }

  // Vimeo (vimeo.com/<id>)
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = parsed.pathname.match(/(?:\/video)?\/(\d{5,})/);
    if (match) {
      return { kind: 'embed', src: `https://player.vimeo.com/video/${match[1]}` };
    }
    return { kind: 'invalid' };
  }

  // Direct video file URL (.mp4, .webm, .ogg, .mov)
  if (/\.(mp4|webm|ogg|mov)(?:\?|$)/i.test(parsed.pathname + parsed.search)) {
    return { kind: 'direct', src: parsed.toString() };
  }

  return { kind: 'invalid' };
}
