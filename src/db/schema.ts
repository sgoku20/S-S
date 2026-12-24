import {
  customType,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteMeta = pgTable('site_meta', {
  id: integer('id').primaryKey(),
  seeded: integer('seeded').notNull().default(1),
  visitCount: integer('visit_count').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const coupleProfiles = pgTable('couple_profiles', {
  id: integer('id').primaryKey(),
  partnerAName: text('partner_a_name').notNull(),
  partnerBName: text('partner_b_name').notNull(),
  partnerAHair: text('partner_a_hair').notNull(),
  partnerBHair: text('partner_b_hair').notNull(),
  partnerAOutfit: text('partner_a_outfit').notNull(),
  partnerBOutfit: text('partner_b_outfit').notNull(),
  partnerBOutfitStyle: text('partner_b_outfit_style').notNull().default('dress'),
  partnerASkin: text('partner_a_skin').notNull(),
  partnerBSkin: text('partner_b_skin').notNull(),
  startDate: text('start_date').notNull(),
  headline: text('headline').notNull(),
  tagline: text('tagline').notNull(),
  themeMode: text('theme_mode').notNull().default('light'),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const memories = pgTable('memories', {
  id: text('id').primaryKey(),
  chapterNumber: integer('chapter_number').notNull(),
  monthLabel: text('month_label'),
  title: text('title').notNull(),
  date: text('date').notNull(),
  location: text('location').notNull(),
  category: text('category').notNull(),
  excerpt: text('excerpt').notNull(),
  body: text('body').notNull(),
  imageUrl: text('image_url'),
  videoId: text('video_id'),
  videoName: text('video_name'),
  videoUrl: text('video_url'),
  illustrationKey: text('illustration_key'),
  moodPose: text('mood_pose').notNull(),
  songNote: text('song_note'),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const loveNotes = pgTable('love_notes', {
  id: text('id').primaryKey(),
  author: text('author').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  dateLabel: text('date_label').notNull(),
  tint: text('tint').notNull(),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const favoritePlaces = pgTable('favorite_places', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  note: text('note'),
  updatedByUserId: integer('updated_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const uploadedVideos = pgTable('uploaded_videos', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  contentType: text('content_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  data: bytea('data').notNull(),
  uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const uploadedImages = pgTable('uploaded_images', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  contentType: text('content_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  data: bytea('data').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
