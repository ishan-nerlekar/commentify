import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Better Auth's core tables, plus `handle` on user.
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  handle: text("handle").unique(),
  // Guest accounts (Better Auth's anonymous plugin): no sign-in, just a device cookie.
  isAnonymous: boolean("is_anonymous").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    targetType: text("target_type", { enum: ["track", "album"] }).notNull(),
    targetId: text("target_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    // Where in the song the comment points (songs only); null for a general comment.
    atMs: integer("at_ms"),
    likeCount: integer("like_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("comments_top").on(t.targetType, t.targetId, sql`${t.likeCount} desc`, sql`${t.createdAt} desc`),
    index("comments_new").on(t.targetType, t.targetId, sql`${t.createdAt} desc`),
    index("comments_user_time").on(t.userId, t.createdAt),
  ],
);

export const commentLikes = pgTable(
  "comment_likes",
  {
    commentId: uuid("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId] })],
);

/** The four songs someone would play on repeat. */
export const picks = pgTable(
  "picks",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    trackId: text("track_id").notNull(),
    // shortcut: artist names come from the picker's search result (client-supplied); only used for taste match.
    artists: text("artists").notNull().default(""),
    position: integer("position").notNull(),
    // "The second that gets me" in this song, whole seconds in ms.
    atMs: integer("at_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.position] }), index("picks_track").on(t.trackId)],
);

/** One-tap emoji reactions at a second of a song. */
export const reactions = pgTable(
  "reactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trackId: text("track_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    atMs: integer("at_ms").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("reactions_track").on(t.trackId, t.atMs), index("reactions_user_time").on(t.userId, t.createdAt)],
);

/** An admin's choice of song of the day; days without a row are picked automatically. */
export const songOfDay = pgTable("song_of_day", {
  day: text("day").primaryKey(), // YYYY-MM-DD, UTC
  trackId: text("track_id").notNull(),
});

/** "Hi" to an audio twin. Two waves in opposite directions make a mutual match. */
export const waves = pgTable(
  "waves",
  {
    fromUser: text("from_user")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toUser: text("to_user")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.fromUser, t.toUser] }), index("waves_to").on(t.toUser)],
);

/** The worldwide charts as last fetched, so pages read them instantly instead of waiting on Apple and Spotify. */
export const charts = pgTable("charts", {
  kind: text("kind").primaryKey(), // "albums" | "songs"
  items: jsonb("items").notNull().default([]),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});
