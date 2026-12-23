import type { CoupleProfile, LoveNote, MemoryStory } from '../types/memory';

export const DEFAULT_COUPLE_PROFILE: CoupleProfile = {
  partnerAName: 'Sauvatra',
  partnerBName: 'Simran',
  partnerAHair: '#3c2b26',
  partnerBHair: '#4a2e2b',
  partnerAOutfit: '#4272c7',
  partnerBOutfit: '#e04f6d',
  partnerBOutfitStyle: 'dress',
  partnerASkin: '#f2c7a5',
  partnerBSkin: '#f6d2b5',
  startDate: '2024-03-14',
  headline: 'Every little moment with you is my favorite story.',
  tagline:
    'A happy corner of the internet holding the chapters, laughs, and small detours that brought us closer.',
};

export const INITIAL_MEMORIES: MemoryStory[] = [
  {
    id: 'mem-rainy-umbrella',
    chapterNumber: 1,
    monthLabel: 'Month 01',
    title: 'The Rainy Bus Stop Umbrella',
    date: '2024-03-14',
    location: 'Town Square Stop',
    category: 'Firsts',
    excerpt:
      'Neither of us planned to stand under a tiny coral umbrella for forty minutes, yet neither of us minded when the bus finally came.',
    body: `The afternoon sky went from bright blue to soft lavender in about five minutes, and suddenly everyone was sprinting under the wooden bus shelter. I had brought my overly bright coral umbrella almost by accident, and somehow you ended up standing right beside me laughing at how loudly the raindrops drummed on it.

We started talking about favorite snacks and terrible rainy-day playlists, completely losing track of time. Two buses splashed right past us before we realized we had forgotten to wave them down.

Walking to the corner tea stall afterward, sharing the edge of that umbrella and dodging puddles, felt effortlessly easy—like knowing someone for years after a single afternoon.`,
    imageUrl: '/src/assets/images/story_rainy_umbrella_1798062677656.jpg',
    moodPose: 'hold-hands',
    songNote: 'Playing: Rainy Day Lullaby',
  },
  {
    id: 'mem-sunday-pancakes',
    chapterNumber: 2,
    monthLabel: 'Month 02',
    title: 'Slightly Burnt Sunday Pancakes',
    date: '2024-04-14',
    location: 'Morning Kitchen',
    category: 'Cozy Days',
    excerpt:
      'The first pancake was a tiny crispy disaster. The next seven turned into our happiest Sunday breakfast ritual.',
    body: `You insisted we didn't need a measuring cup because "baking is about vibes." Ten minutes later, flour had somehow landed on both of our sleeves and the first pancake came out looking faintly like a toasted frisbee.

Instead of tossing it, we stacked the rest as high as they would balance, drowned everything in strawberries, blueberries, and maple syrup, and brewed two giant mugs of coffee beside a jar of daisies.

Sunbeams stretched across the linen cloth while music played softly from the counter. That ordinary Sunday taught me that home isn't really a place—it's laughing over messy breakfasts with you.`,
    imageUrl: '/src/assets/images/story_sunday_pancakes_1798062678281.jpg',
    moodPose: 'wave',
    songNote: 'Playing: Sunday Morning Acoustic',
  },
  {
    id: 'mem-sunset-lake',
    chapterNumber: 3,
    monthLabel: 'Month 03',
    title: 'Two Bicycles at the Sunset Pier',
    date: '2024-05-14',
    location: 'Whispering Lake',
    category: 'Adventures',
    excerpt:
      'We raced down the lakeside trail just to catch the last ribbon of peach and sky-blue light reflecting on the water.',
    body: `We rented two squeaky bicycles with woven baskets—yours immediately overflowing with wildflowers we spotted along the grassy bend—and promised we would make it to the wooden pier before sunset.

When we rolled up breathless, the whole lake looked like someone had blended peaches, honey, and periwinkle right across the ripples. We leaned the bikes together, walked hand-in-hand to the end of the boards, and watched tiny ripples catch the glow.

No big speech, no hurry—just swinging clasped hands and smiling so hard our cheeks hurt on the ride back.`,
    imageUrl: '/src/assets/images/story_sunset_lake_1798062678649.jpg',
    moodPose: 'walk',
    songNote: 'Playing: Golden Hour Drift',
  },
  {
    id: 'mem-train-adventure',
    chapterNumber: 4,
    monthLabel: 'Month 04',
    title: 'The Window-Seat Valley Train',
    date: '2024-06-14',
    location: 'Green Valley Express',
    category: 'Adventures',
    excerpt:
      'Two warm paper cups, a half-filled travel sketchbook, and endless green hills rolling past our open carriage window.',
    body: `We almost missed the morning train trying to grab two coffees from the platform stall, sprinting down the carriage laughing as the whistle blew.

Once we settled beside the sunlit wooden frame, everything slowed into the gentlest rhythm. You sketched the winding track and tiny hillside cottages while I pointed out every cloud shaped like a sleepy animal.

By the time the train curved into the valley station, we had filled six pages with doodles, ticket stubs, and a long list of places we want to visit together next.`,
    imageUrl: '/src/assets/images/story_train_adventure_1798062680129.jpg',
    moodPose: 'wave',
    songNote: 'Playing: Paper Tickets & Hills',
  },
  {
    id: 'mem-rooftop-lights',
    chapterNumber: 5,
    monthLabel: 'Month 05',
    title: 'Fairy Lights on the Rooftop',
    date: '2024-07-14',
    location: 'Terrace Garden',
    category: 'Milestones',
    excerpt:
      'String lights swaying under a bright crescent moon, mismatched floor cushions, and all our favorite stories retold.',
    body: `We spent an hour untangling warm fairy lights around the wooden pergola while arguing playfully over which potted plants belonged up front.

When dusk rolled in and the crescent moon popped out above the neighboring rooftops, the little wooden deck glowed like a scene straight out of a picture book. We laid out the woven blanket, set two plush cushions side by side, lit a single candle, and shared a bowl of berries.

Reading back through every silly inside joke from the past months made my heart feel impossibly full.`,
    imageUrl: '/src/assets/images/story_rooftop_lights_1798062680202.jpg',
    moodPose: 'hold-hands',
    songNote: 'Playing: Lanterns in the Breeze',
  },
  {
    id: 'mem-ordinary-mornings',
    chapterNumber: 6,
    monthLabel: 'Month 06',
    title: 'A Thousand Ordinary Mornings',
    date: '2024-08-14',
    location: 'Right Here Together',
    category: 'Milestones',
    excerpt:
      'Between the big trips and milestone nights, it is the tiny everyday hellos, waves across the street, and quick hugs that matter most.',
    body: `People always talk about the grand fireworks moments, yet whenever I picture us, I think of the cheerful wave you give me across the crosswalk before I even catch up.

I think of silly voice notes about what we had for lunch, swapping hoodies whenever the breeze turns chilly, and squeezing each other's hand twice when words aren't even needed.

Here's to every blank month still waiting ahead of us—may we keep writing them slowly, kindly, and side by side.`,
    illustrationKey: 'mornings',
    moodPose: 'jump',
    songNote: 'Playing: Little Orbit Waltz',
  },
];

export const INITIAL_LOVE_NOTES: LoveNote[] = [
  {
    id: 'note-1',
    author: 'partnerA',
    title: 'The Crosswalk Wave',
    body: 'Every single time you spot me down the block and wave with both hands like we haven’t met in months, my whole day gets brighter.',
    dateLabel: 'Spring Note',
    tint: 'rose',
  },
  {
    id: 'note-2',
    author: 'partnerB',
    title: 'Pocket Warmth',
    body: 'Thank you for always lending me the warmer side of the umbrella and sneaking an extra cookie into my tote bag.',
    dateLabel: 'Rainy Day Note',
    tint: 'sky',
  },
  {
    id: 'note-3',
    author: 'partnerA',
    title: 'Pancake Engineer',
    body: 'Official verdict: "baking by vibes" somehow produces the happiest Sundays imaginable. Zero complaints.',
    dateLabel: 'Kitchen Note',
    tint: 'butter',
  },
  {
    id: 'note-4',
    author: 'partnerB',
    title: 'Hand-Hold Shortcut',
    body: 'Somehow every long walk feels half as long and twice as fun the second we reach over and hold hands.',
    dateLabel: 'Evening Walk Note',
    tint: 'mint',
  },
];
