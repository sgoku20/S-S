import assert from 'node:assert/strict';
import test from 'node:test';
import type { MemoryStory } from '../types/memory';
import {
  calculateDaysTogether,
  calculateExactDuration,
  computeTimelineStats,
  derivePlacesFromMemories,
  filterAndSortMemories,
  getCharacterPoseMetrics,
  hasValidationErrors,
  nextChapterNumber,
  parseLocalDate,
  parseVideoSource,
  suggestNextChapterDate,
  validateMemoryDraft,
} from './memoryLogic';

const SAMPLE_MEMORIES: MemoryStory[] = [
  {
    id: 'm1',
    chapterNumber: 1,
    title: 'Bus Stop Umbrella',
    date: '2024-03-14',
    location: 'Bhubaneswar',
    category: 'Firsts',
    excerpt: 'Shared one umbrella.',
    body: 'We laughed through the whole spring downpour waiting for the late bus.',
    moodPose: 'hold-hands',
  },
  {
    id: 'm2',
    chapterNumber: 2,
    title: 'Sunset Pier',
    date: '2024-08-22',
    location: 'Puri',
    category: 'Adventures',
    excerpt: 'Bicycles by the water.',
    body: 'Rode down to the quiet pier and stayed until the peach sky faded.',
    moodPose: 'walk',
  },
  {
    id: 'm3',
    chapterNumber: 3,
    title: 'Sunday Pancakes',
    date: '2024-05-05',
    location: 'Bhubaneswar',
    category: 'Cozy Days',
    excerpt: 'Slightly burnt stack.',
    body: 'The first pancake failed gloriously, and the rest turned out golden.',
    moodPose: 'wave',
  },
];

test('parseLocalDate validates real calendar dates and rejects invalid ones', () => {
  const valid = parseLocalDate('2024-02-29');
  assert.ok(valid);
  assert.equal(valid?.getFullYear(), 2024);
  assert.equal(valid?.getMonth(), 1);
  assert.equal(valid?.getDate(), 29);

  assert.equal(parseLocalDate('2023-02-29'), null);
  assert.equal(parseLocalDate('not-a-date'), null);
});

test('calculateDaysTogether computes exact days and handles future or invalid dates', () => {
  const now = new Date(2025, 2, 14); // March 14, 2025
  const exactYear = calculateDaysTogether('2024-03-14', now);
  assert.equal(exactYear.isValid, true);
  assert.equal(exactYear.totalDays, 365);
  assert.equal(exactYear.years, 1);
  assert.equal(exactYear.months, 0);
  assert.equal(exactYear.days, 0);

  const future = calculateDaysTogether('2026-01-01', now);
  assert.equal(future.isValid, true);
  assert.equal(future.totalDays, 0);

  const invalid = calculateDaysTogether('bad-date', now);
  assert.equal(invalid.isValid, false);
});

test('filterAndSortMemories filters by category and sorts in both directions', () => {
  const chrono = filterAndSortMemories(SAMPLE_MEMORIES, 'All', 'chronological');
  assert.deepEqual(
    chrono.map((m) => m.id),
    ['m1', 'm3', 'm2'],
  );

  const newest = filterAndSortMemories(SAMPLE_MEMORIES, 'All', 'newest');
  assert.deepEqual(
    newest.map((m) => m.id),
    ['m2', 'm3', 'm1'],
  );

  const firsts = filterAndSortMemories(SAMPLE_MEMORIES, 'Firsts', 'chronological');
  assert.deepEqual(
    firsts.map((m) => m.id),
    ['m1'],
  );
});

test('validateMemoryDraft catches missing required fields and accepts valid input', () => {
  const invalid = validateMemoryDraft({
    title: ' ',
    date: '2024-13-99',
    location: 'A',
    category: 'Firsts',
    excerpt: '',
    body: 'too short',
    moodPose: 'wave',
  });
  assert.equal(hasValidationErrors(invalid), true);
  assert.ok(invalid.title);
  assert.ok(invalid.date);
  assert.ok(invalid.location);
  assert.ok(invalid.body);

  const valid = validateMemoryDraft({
    title: 'Evening Walk',
    date: '2025-01-10',
    location: 'City Park',
    category: 'Cozy Days',
    excerpt: 'Warm tea.',
    body: 'We walked under the yellow lamps sharing warm ginger tea and stories.',
    moodPose: 'hold-hands',
  });
  assert.equal(hasValidationErrors(valid), false);
});

test('computeTimelineStats counts unique places and identifies latest chapter', () => {
  const stats = computeTimelineStats(
    SAMPLE_MEMORIES,
    '2024-03-14',
    new Date(2024, 3, 14),
  );
  assert.equal(stats.totalDays, 31);
  assert.equal(stats.storyCount, 3);
  assert.equal(stats.placesCount, 2);
  assert.equal(stats.latestTitle, 'Sunset Pier');
  assert.equal(nextChapterNumber(SAMPLE_MEMORIES), 4);
});

test('getCharacterPoseMetrics differentiates wave, hold-hands, walk, and jump poses', () => {
  const wave = getCharacterPoseMetrics('wave', 0.4);
  const hold = getCharacterPoseMetrics('hold-hands', 0.4);
  const walk = getCharacterPoseMetrics('walk', 0.4);
  const jump = getCharacterPoseMetrics('jump', Math.PI / 4.2);

  assert.equal(wave.holdBlend < 0.25, true);
  assert.equal(wave.heartsActive, false);
  assert.equal(hold.holdBlend, 1);
  assert.equal(hold.heartsActive, true);
  assert.notEqual(walk.walkStride, 0);
  assert.equal(jump.jumpLift > 0.5, true);
});

test('parseVideoSource safely handles YouTube, Vimeo, direct MP4, and unsafe links', () => {
  assert.deepEqual(
    parseVideoSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    { kind: 'embed', src: 'https://www.youtube.com/embed/dQw4w9WgXcQ' },
  );
  assert.deepEqual(
    parseVideoSource('https://youtu.be/abcDEF123'),
    { kind: 'embed', src: 'https://www.youtube.com/embed/abcDEF123' },
  );
  assert.deepEqual(
    parseVideoSource('https://vimeo.com/12345678'),
    { kind: 'embed', src: 'https://player.vimeo.com/video/12345678' },
  );
  assert.deepEqual(
    parseVideoSource('https://example.com/clips/sunset.mp4'),
    { kind: 'direct', src: 'https://example.com/clips/sunset.mp4' },
  );
  assert.equal(parseVideoSource('javascript:alert(1)').kind, 'invalid');
  assert.equal(parseVideoSource('https://example.com/not-a-video').kind, 'invalid');
});

test('calculateExactDuration returns live years, months, days, hours, minutes, and seconds', () => {
  const now = new Date(2026, 4, 20, 14, 35, 42); // May 20, 2026 14:35:42
  const dur = calculateExactDuration('2024-03-14', now);
  assert.equal(dur.isValid, true);
  assert.equal(dur.years, 2);
  assert.equal(dur.months, 2);
  assert.equal(dur.days, 6);
  assert.equal(dur.hours, 14);
  assert.equal(dur.minutes, 35);
  assert.equal(dur.seconds, 42);
});

test('suggestNextChapterDate advances cleanly by one month including December rollover', () => {
  assert.equal(suggestNextChapterDate(SAMPLE_MEMORIES), '2024-09-22');
  assert.equal(
    suggestNextChapterDate([
      {
        ...SAMPLE_MEMORIES[0],
        date: '2024-12-31',
      },
    ]),
    '2025-01-31',
  );
});

test('derivePlacesFromMemories extracts unique places in chronological order', () => {
  const places = derivePlacesFromMemories(SAMPLE_MEMORIES);
  assert.deepEqual(
    places.map((p) => p.name),
    ['Bhubaneswar', 'Puri'],
  );
});
