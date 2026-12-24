import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ArrowDown,
  BookPlus,
  Footprints,
  Hand,
  HeartHandshake,
  Menu,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { AmbientMotionLights } from './components/AmbientMotionLights';
import { CharacterCustomizeModal } from './components/CharacterCustomizeModal';
import { CoupleScene2D } from './components/CoupleScene2D';
import { CoupleScene3D } from './components/CoupleScene3D';
import { IntroSplash } from './components/IntroSplash';
import { JourneySummaryRow } from './components/JourneySummaryRow';
import { LittleNotesSection } from './components/LittleNotesSection';
import { MemoryCard } from './components/MemoryCard';
import { StoryEditorModal } from './components/StoryEditorModal';
import { StoryReaderModal } from './components/StoryReaderModal';
import { ThemeModeToggle } from './components/ThemeModeToggle';
import { DEFAULT_COUPLE_PROFILE, INITIAL_LOVE_NOTES, INITIAL_MEMORIES } from './data/seedData';
import type {
  CharacterPose,
  CoupleProfile,
  FavoritePlace,
  LoveNote,
  MemoryDraft,
  MemoryStory,
  SceneMode,
  SortOrder,
  ThemeMode,
} from './types/memory';
import {
  derivePlacesFromMemories,
  filterAndSortMemories,
  formatReadableDate,
  nextChapterNumber,
  suggestNextChapterDate,
} from './utils/memoryLogic';
import {
  loadMemories,
  loadNotes,
  loadPlaces,
  loadProfile,
  loadThemeMode,
  saveMemories,
  saveNotes,
  savePlaces,
  saveProfile,
  saveThemeMode,
} from './utils/storage';
import { deleteVideoBlob } from './utils/videoStore';

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'aurora', label: 'Aurora', icon: Sparkles },
];

const POSE_BUTTONS: { id: CharacterPose; label: string; icon: typeof Hand }[] = [
  { id: 'wave', label: 'Wave', icon: Hand },
  { id: 'hold-hands', label: 'Hold Hands', icon: HeartHandshake },
  { id: 'walk', label: 'Walk', icon: Footprints },
  { id: 'jump', label: 'Jump', icon: Smile },
];

export default function App() {
  const [memories, setMemories] = useState<MemoryStory[]>(() => loadMemories());
  const [profile, setProfile] = useState<CoupleProfile>(() => loadProfile());
  const [notes, setNotes] = useState<LoveNote[]>(() => loadNotes());
  const [places, setPlaces] = useState<FavoritePlace[]>(() => loadPlaces(loadMemories()));

  const [sceneMode, setSceneMode] = useState<SceneMode>('3d');
  const [activePose, setActivePose] = useState<CharacterPose>('hold-hands');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => loadThemeMode());

  const [selectedMonthId, setSelectedMonthId] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<SortOrder>('chronological');

  const [readingStoryId, setReadingStoryId] = useState<string | null>(null);
  const [editingStory, setEditingStory] = useState<MemoryStory | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(true);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    saveThemeMode(themeMode);
  }, [themeMode]);

  useEffect(() => {
    saveMemories(memories);
  }, [memories]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  useEffect(() => {
    savePlaces(places);
  }, [places]);

  const orderedMemories = useMemo(
    () => filterAndSortMemories(memories, 'All', sortOrder),
    [memories, sortOrder],
  );

  const visibleMemories = useMemo(() => {
    if (selectedMonthId === 'All') return orderedMemories;
    return orderedMemories.filter((m) => m.id === selectedMonthId);
  }, [orderedMemories, selectedMonthId]);

  const readingIndex = readingStoryId
    ? visibleMemories.findIndex((m) => m.id === readingStoryId)
    : -1;
  const readingStory =
    readingIndex >= 0
      ? visibleMemories[readingIndex]
      : readingStoryId
        ? memories.find((m) => m.id === readingStoryId) ?? null
        : null;

  const ensurePlaceRecorded = (locationName: string, note?: string) => {
    const trimmed = locationName.trim();
    if (!trimmed) return;
    setPlaces((prev) => {
      if (prev.some((p) => p.name.trim().toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: trimmed,
          note,
        },
      ];
    });
  };

  const handleSaveStory = (draft: MemoryDraft, existingId?: string) => {
    if (existingId) {
      setMemories((prev) =>
        prev.map((m) =>
          m.id === existingId
            ? {
                ...m,
                ...draft,
                imageUrl: draft.imageUrl,
              }
            : m,
        ),
      );
      ensurePlaceRecorded(
        draft.location,
        draft.monthLabel ? `${draft.monthLabel} · ${draft.title}` : draft.title,
      );
      setShowEditor(false);
      setEditingStory(null);
      setReadingStoryId(existingId);
      return;
    }

    const nextChapter = nextChapterNumber(memories);
    const resolvedMonthLabel =
      draft.monthLabel?.trim() || `Month ${String(nextChapter).padStart(2, '0')}`;
    const newStory: MemoryStory = {
      id: `mem-${Date.now()}`,
      chapterNumber: nextChapter,
      ...draft,
      monthLabel: resolvedMonthLabel,
      imageUrl: draft.imageUrl,
      illustrationKey: 'mornings',
    };
    setMemories((prev) => [...prev, newStory]);
    ensurePlaceRecorded(draft.location, `${resolvedMonthLabel} · ${draft.title}`);
    setSelectedMonthId('All');
    setShowEditor(false);
    setEditingStory(null);
    setActivePose(draft.moodPose);
  };

  const handleDeleteStory = (id: string) => {
    const target = memories.find((m) => m.id === id);
    if (target?.videoId) {
      void deleteVideoBlob(target.videoId);
    }
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (readingStoryId === id) {
      setReadingStoryId(null);
    }
    if (selectedMonthId === id) {
      setSelectedMonthId('All');
    }
  };

  const handleAddPlace = (name: string, note?: string) => {
    setPlaces((prev) => [
      {
        id: `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        note,
      },
      ...prev,
    ]);
  };

  const handleUpdatePlace = (id: string, name: string, note?: string) => {
    setPlaces((prev) => prev.map((p) => (p.id === id ? { ...p, name, note } : p)));
  };

  const handleDeletePlace = (id: string) => {
    setPlaces((prev) => prev.filter((p) => p.id !== id));
  };

  const handleOpenCreate = () => {
    setEditingStory(null);
    setShowEditor(true);
    setMobileMenuOpen(false);
  };

  const handleOpenEdit = (story: MemoryStory) => {
    setReadingStoryId(null);
    setEditingStory(story);
    setShowEditor(true);
  };

  const handleAddNote = (note: Omit<LoveNote, 'id'>) => {
    setNotes((prev) => [{ id: `note-${Date.now()}`, ...note }, ...prev]);
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleResetDemo = () => {
    setMemories(INITIAL_MEMORIES);
    setProfile(DEFAULT_COUPLE_PROFILE);
    setNotes(INITIAL_LOVE_NOTES);
    setPlaces(derivePlacesFromMemories(INITIAL_MEMORIES));
    setSelectedMonthId('All');
    setSortOrder('chronological');
    setActivePose('hold-hands');
  };

  const poseCaption =
    activePose === 'wave'
      ? `${profile.partnerAName} and ${profile.partnerBName} are waving hello`
      : activePose === 'hold-hands'
        ? `${profile.partnerAName} and ${profile.partnerBName} are holding hands`
        : activePose === 'walk'
          ? `${profile.partnerAName} and ${profile.partnerBName} are strolling side by side`
          : `${profile.partnerAName} and ${profile.partnerBName} are doing a happy jump`;

  return (
    <div className="relative min-h-screen flex flex-col bg-paper text-ink transition-colors duration-300">
      {/* Intro Pop-Out Waving Welcome Splash */}
      <AnimatePresence>
        {showIntro && (
          <IntroSplash
            profile={profile}
            themeMode={themeMode}
            onFinish={() => setShowIntro(false)}
          />
        )}
      </AnimatePresence>

      {/* Ambient Drifting Motion Lights behind the entire site */}
      <AmbientMotionLights themeMode={themeMode} />

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-paper/92 border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <a
            href="#top"
            className="font-display text-[17px] sm:text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            Our world Our Journey
          </a>

          {/* Zone 2: Clean single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted">
            <a
              href="#characters"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Characters
            </a>
            <a
              href="#stories"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Stories
            </a>
            <a
              href="#notes"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Little Notes
            </a>
            <button
              type="button"
              onClick={() => setShowCustomizer(true)}
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Customize
            </button>
          </nav>

          {/* Zone 3: Theme toggle (desktop & phone) + Add Chapter action + mobile menu button */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <ThemeModeToggle
                themeMode={themeMode}
                onChange={setThemeMode}
                instanceId="desktop-header-theme"
              />
            </div>
            <div className="sm:hidden">
              <ThemeModeToggle
                themeMode={themeMode}
                onChange={setThemeMode}
                compact
                instanceId="mobile-header-theme"
              />
            </div>
            <button
              type="button"
              onClick={handleOpenCreate}
              aria-label="Add story chapter"
              title="Add story chapter"
              className="sm:hidden inline-flex items-center justify-center w-8 h-8 text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors shrink-0"
            >
              <BookPlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <BookPlus className="w-4 h-4" />
              Add Month
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-ink hover:bg-wash-sky transition-colors shrink-0"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-line bg-surface px-5 py-4 flex flex-col gap-3 text-sm font-medium">
            <a
              href="#characters"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-ink"
            >
              Characters
            </a>
            <a
              href="#stories"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-ink"
            >
              Stories
            </a>
            <a
              href="#notes"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-ink"
            >
              Little Notes
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setShowCustomizer(true);
              }}
              className="text-left py-1.5 text-ink"
            >
              Customize
            </button>
            <div className="flex items-center gap-1.5 pt-2 border-t border-line" role="group" aria-label="Color mood">
              {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
                const active = themeMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setThemeMode(id)}
                    aria-pressed={active}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                      active
                        ? 'bg-wash-sky border-coral/40 text-coral'
                        : 'bg-paper border-line text-muted'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-center font-semibold text-white bg-coral rounded-lg"
            >
              <BookPlus className="w-4 h-4" />
              Add Story Chapter
            </button>
          </div>
        )}
      </header>

      <main id="top" className="relative z-10 flex-1">
        {/* Hero Split Section */}
        <section
          id="characters"
          className="relative overflow-hidden pt-10 pb-12 sm:pt-14 sm:pb-16"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-8 lg:gap-10">
              {/* Left Typographic Column */}
              <div className="lg:col-span-5 flex flex-col justify-center">
                <p className="text-xs font-medium text-coral mb-3">
                  {profile.partnerAName} &amp; {profile.partnerBName} · Since{' '}
                  <span className="tabular-nums">{formatReadableDate(profile.startDate)}</span>
                </p>

                <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-ink headline-balance mb-5">
                  {profile.headline}
                </h1>

                <p className="text-[15px] sm:text-base leading-relaxed text-body-copy max-w-[46ch] mb-8">
                  {profile.tagline}
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href="#stories"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors whitespace-nowrap"
                  >
                    Read Our Stories
                    <ArrowDown className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowCustomizer(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-ink bg-surface border border-line hover:bg-wash-sky rounded-lg transition-colors whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Customize Couple
                  </button>
                </div>
              </div>

              {/* Right Interactive 3D / 2D Motion Character Stage */}
              <div className="lg:col-span-7 flex flex-col rounded-2xl bg-surface border border-line overflow-hidden shadow-sm">
                {/* Unobstructed Character Viewport */}
                <div className="relative h-[340px] sm:h-[400px] lg:h-[420px] bg-mat">
                  {sceneMode === '3d' ? (
                    !showIntro && (
                      <CoupleScene3D profile={profile} pose={activePose} themeMode={themeMode} />
                    )
                  ) : (
                    <CoupleScene2D profile={profile} pose={activePose} themeMode={themeMode} />
                  )}
                </div>

                {/* Docked Control Strip BELOW the viewport (zero occlusion over characters) */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 px-4 py-3 bg-surface border-t border-line">
                  {/* Pose Selector */}
                  <div
                    className="flex flex-wrap items-center gap-1 p-1 bg-wash-sky rounded-lg"
                    role="group"
                    aria-label="Character poses"
                  >
                    {POSE_BUTTONS.map(({ id, label, icon: Icon }) => {
                      const active = activePose === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActivePose(id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-surface text-ink shadow-sm'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* 3D / 2D View Switch */}
                  <div
                    className="flex items-center self-start sm:self-auto gap-1 p-1 bg-wash-blush rounded-lg shrink-0"
                    role="group"
                    aria-label="Character view mode"
                  >
                    <button
                      type="button"
                      onClick={() => setSceneMode('3d')}
                      aria-pressed={sceneMode === '3d'}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        sceneMode === '3d'
                          ? 'bg-surface text-coral shadow-sm'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      3D Models
                    </button>
                    <button
                      type="button"
                      onClick={() => setSceneMode('2d')}
                      aria-pressed={sceneMode === '2d'}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        sceneMode === '2d'
                          ? 'bg-surface text-coral shadow-sm'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      2D Cute
                    </button>
                  </div>
                </div>

                {/* Quiet Caption Line */}
                <div className="px-4 py-2 bg-paper border-t border-line flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="truncate">{poseCaption}</span>
                  <span className="hidden sm:inline shrink-0">
                    {sceneMode === '3d' ? 'Drag stage to rotate' : 'Live SVG animation'}
                  </span>
                </div>
              </div>
            </div>

            {/* 3-Column Journey Summary Row with Expandable Live Timer & Editable Places */}
            <JourneySummaryRow
              startDate={profile.startDate}
              storyCount={memories.length}
              places={places}
              onAddPlace={handleAddPlace}
              onUpdatePlace={handleUpdatePlace}
              onDeletePlace={handleDeletePlace}
            />
          </div>
        </section>

        {/* Memory Lane Written Stories Timeline */}
        <section id="stories" className="border-t border-line py-20">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="flex flex-col gap-5 mb-10">
              <div className="min-w-0">
                <p className="text-xs font-medium text-coral mb-2">Editable Month-by-Month Journey</p>
                <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink headline-balance">
                  Every Month Together
                </h2>
                <p className="text-sm text-muted mt-2 max-w-[46ch]">
                  Write a story for each month and upload your own photos or videos directly—changes save right inside your browser.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Month Filter Tabs (All Memories + clickable Month tabs) */}
                <div
                  className="flex flex-wrap items-center gap-1 p-1 bg-wash-sky rounded-lg"
                  role="tablist"
                  aria-label="Filter stories by month"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedMonthId === 'All'}
                    onClick={() => setSelectedMonthId('All')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedMonthId === 'All'
                        ? 'bg-surface text-ink shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    All Memories
                  </button>
                  {orderedMemories.map((story) => {
                    const active = selectedMonthId === story.id;
                    const monthText =
                      story.monthLabel || `Month ${String(story.chapterNumber).padStart(2, '0')}`;
                    return (
                      <button
                        key={story.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedMonthId(story.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                          active
                            ? 'bg-surface text-ink shadow-sm'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        {monthText}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {/* Sort Toggle */}
                  <button
                    type="button"
                    onClick={() =>
                      setSortOrder((prev) =>
                        prev === 'chronological' ? 'newest' : 'chronological',
                      )
                    }
                    className="px-3 py-2 text-xs font-medium text-ink bg-surface border border-line hover:bg-wash-sky rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {sortOrder === 'chronological' ? 'Oldest First' : 'Newest First'}
                  </button>

                  {/* Add Story Chapter Icon Button */}
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookPlus className="w-3.5 h-3.5" />
                    Add Chapter
                  </button>
                </div>
              </div>
            </div>

            {visibleMemories.length === 0 ? (
              <div className="rounded-2xl border border-line bg-surface p-12 text-center">
                <p className="font-display text-2xl text-ink mb-2">
                  No monthly chapters yet
                </p>
                <p className="text-sm text-muted mb-6">
                  Start this chapter with a favorite story from your journey together.
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedMonthId('All')}
                    className="px-4 py-2 text-sm font-medium text-ink bg-wash-sky hover:bg-sky-soft rounded-lg transition-colors"
                  >
                    Show All Memories
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="px-4 py-2 text-sm font-semibold text-white bg-coral hover:bg-coral-hover rounded-lg transition-colors"
                  >
                    Write a Story
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {visibleMemories.map((story, idx) => (
                  <MemoryCard
                    key={story.id}
                    story={story}
                    index={idx}
                    onOpen={(s) => setReadingStoryId(s.id)}
                    onEdit={handleOpenEdit}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Little Notes Wall */}
        <LittleNotesSection
          notes={notes}
          profile={profile}
          onAddNote={handleAddNote}
          onDeleteNote={handleDeleteNote}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-10 border-t border-line bg-surface py-10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted">
          <div>
            <span className="font-display text-base font-semibold text-ink mr-2">
              Our world Our Journey
            </span>
            <span>
              Made for {profile.partnerAName} &amp; {profile.partnerBName} · Saved locally in your browser
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                setShowIntro(true);
              }}
              className="inline-flex items-center gap-1.5 hover:text-ink transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay Intro
            </button>
            <button
              type="button"
              onClick={() => setShowCustomizer(true)}
              className="hover:text-ink transition-colors"
            >
              Edit Names &amp; Colors
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="hover:text-coral transition-colors"
            >
              Reset Starter Stories
            </button>
          </div>
        </div>
      </footer>

      {/* Story Reader Modal */}
      {readingStory && (
        <StoryReaderModal
          story={readingStory}
          profile={profile}
          themeMode={themeMode}
          onClose={() => setReadingStoryId(null)}
          hasPrev={readingIndex > 0}
          hasNext={readingIndex >= 0 && readingIndex < visibleMemories.length - 1}
          onPrev={() => {
            if (readingIndex > 0) setReadingStoryId(visibleMemories[readingIndex - 1].id);
          }}
          onNext={() => {
            if (readingIndex >= 0 && readingIndex < visibleMemories.length - 1) {
              setReadingStoryId(visibleMemories[readingIndex + 1].id);
            }
          }}
          onEdit={handleOpenEdit}
          onDelete={handleDeleteStory}
        />
      )}

      {/* Write / Edit Memory Modal */}
      {showEditor && (
        <StoryEditorModal
          initialStory={editingStory}
          suggestedMonthNumber={nextChapterNumber(memories)}
          suggestedDate={suggestNextChapterDate(memories)}
          onClose={() => {
            setShowEditor(false);
            setEditingStory(null);
          }}
          onSave={handleSaveStory}
        />
      )}

      {/* Customize Couple Characters Modal */}
      {showCustomizer && (
        <CharacterCustomizeModal
          profile={profile}
          themeMode={themeMode}
          onClose={() => setShowCustomizer(false)}
          onSave={(nextProfile) => {
            setProfile(nextProfile);
            setShowCustomizer(false);
          }}
        />
      )}
    </div>
  );
}
