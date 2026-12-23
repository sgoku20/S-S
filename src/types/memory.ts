export type MemoryCategory = 'Firsts' | 'Adventures' | 'Cozy Days' | 'Milestones';

export type CharacterPose = 'wave' | 'hold-hands' | 'walk' | 'jump';

export type SceneMode = '3d' | '2d';

export type SortOrder = 'chronological' | 'newest';

export type ThemeMode = 'light' | 'dark' | 'aurora';

export type FemaleOutfitStyle = 'dress' | 'gown';

export interface MemoryStory {
  id: string;
  chapterNumber: number;
  monthLabel?: string; // e.g. "Month 01"
  title: string;
  date: string; // YYYY-MM-DD
  location: string;
  category: MemoryCategory;
  excerpt: string;
  body: string;
  imageUrl?: string;
  videoId?: string; // IndexedDB key for visitor-uploaded video file
  videoName?: string;
  videoUrl?: string; // Optional external video link (YouTube, Vimeo, or direct MP4/WebM)
  illustrationKey?: 'mornings' | 'picnic' | 'stargazing';
  moodPose: CharacterPose;
  songNote?: string;
}

export interface MemoryDraft {
  monthLabel?: string;
  title: string;
  date: string;
  location: string;
  category: MemoryCategory;
  excerpt: string;
  body: string;
  moodPose: CharacterPose;
  imageUrl?: string;
  videoId?: string;
  videoName?: string;
  videoUrl?: string;
  songNote?: string;
}

export interface LoveNote {
  id: string;
  author: 'partnerA' | 'partnerB';
  title: string;
  body: string;
  dateLabel: string;
  tint: 'rose' | 'sky' | 'butter' | 'mint';
}

export interface FavoritePlace {
  id: string;
  name: string;
  note?: string;
}

export interface CoupleProfile {
  partnerAName: string;
  partnerBName: string;
  partnerAHair: string;
  partnerBHair: string;
  partnerAOutfit: string;
  partnerBOutfit: string;
  partnerBOutfitStyle?: FemaleOutfitStyle;
  partnerASkin: string;
  partnerBSkin: string;
  startDate: string; // YYYY-MM-DD
  headline: string;
  tagline: string;
}

export interface MemoryValidationErrors {
  title?: string;
  date?: string;
  location?: string;
  body?: string;
}

export interface CouplePoseMetrics {
  /** -1..1 oscillation for waving hand */
  waveSwing: number;
  /** 0 (standing slightly apart) .. 1 (clasped close together) */
  holdBlend: number;
  /** Vertical bounce offset in normalized units (0..1) */
  jumpLift: number;
  /** Gentle walking stride cycle (-1..1) */
  walkStride: number;
  /** Subtle head tilt in radians */
  headTiltA: number;
  headTiltB: number;
  /** Right arm angle for Partner A (who is on the left) in degrees */
  armARightDeg: number;
  /** Left arm angle for Partner A in degrees */
  armALeftDeg: number;
  /** Left arm angle for Partner B (who is on the right) in degrees */
  armBLeftDeg: number;
  /** Right arm angle for Partner B in degrees */
  armBRightDeg: number;
  /** Body sway angle in degrees */
  bodySwayDeg: number;
  /** Whether floating hearts should gently bloom */
  heartsActive: boolean;
}
