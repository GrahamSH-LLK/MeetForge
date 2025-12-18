import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// Meets table
export const meets = sqliteTable("meets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  date: text("date"),
  location: text("location"),
  status: text("status").default("upcoming"),
});

// Teams table
export const teams = sqliteTable("teams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  shortName: text("short_name"),
  lsc: text("lsc"),
  coach: text("coach"),
  meetId: integer("meet_id").references(() => meets.id),
});

// Athletes table
export const athletes = sqliteTable("athletes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  mmId: text("mm_id"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  gender: text("gender"),
  age: integer("age"),
  usasId: text("usas_id"),
  teamId: integer("team_id").references(() => teams.id),
  meetId: integer("meet_id").references(() => meets.id),
});

// Events table
export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  number: integer("number").notNull(),
  name: text("name").notNull(),
  gender: text("gender"),
  ageGroup: text("age_group"),
  distance: text("distance"),
  stroke: text("stroke"),
  status: text("status").default("unseeded"),
  meetId: integer("meet_id").references(() => meets.id),
});

// Entries table (athletes entered in events)
export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  athleteId: integer("athlete_id").references(() => athletes.id),
  eventId: integer("event_id").references(() => events.id),
  seedTime: text("seed_time"),
  heat: integer("heat"),
  lane: integer("lane"),
  meetId: integer("meet_id").references(() => meets.id),
});

// Relays table
export const relays = sqliteTable("relays", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  teamId: integer("team_id").references(() => teams.id),
  eventId: integer("event_id").references(() => events.id),
  relayTeam: text("relay_team"), // A, B, C, etc.
  seedTime: text("seed_time"),
  heat: integer("heat"),
  lane: integer("lane"),
  meetId: integer("meet_id").references(() => meets.id),
});

// Relay Entries table (swimmers in a relay)
export const relayEntries = sqliteTable("relay_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  relayId: integer("relay_id").references(() => relays.id),
  athleteId: integer("athlete_id").references(() => athletes.id),
  leg: integer("leg"), // 1, 2, 3, 4
  meetId: integer("meet_id").references(() => meets.id),
});

// Results table
export const results = sqliteTable("results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").references(() => entries.id),
  relayId: integer("relay_id").references(() => relays.id),
  eventId: integer("event_id").references(() => events.id),
  athleteId: integer("athlete_id").references(() => athletes.id),
  heat: integer("heat"),
  lane: integer("lane"),
  place: integer("place"),
  heatPlace: integer("heat_place"),
  finalTime: text("final_time"),
  reactionTime: text("reaction_time"),
  backupTime1: text("backup_time_1"),
  backupTime2: text("backup_time_2"),
  touchpadTime: text("touchpad_time"),
  backupTime3: text("backup_time_3"),
  course: text("course"),
  timeCode: text("time_code"),
  points: integer("points"),
  dq: integer("dq").default(0),
  dqCode: text("dq_code"),
  round: text("round").default("finals"),
  meetId: integer("meet_id").references(() => meets.id),
});

// Team Scores table
export const teamScores = sqliteTable("team_scores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  teamId: integer("team_id").references(() => teams.id),
  meetId: integer("meet_id").references(() => meets.id),
  score: integer("score").default(0),
  gold: integer("gold").default(0),
  silver: integer("silver").default(0),
  bronze: integer("bronze").default(0),
  place: integer("place"),
});

// Settings table
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  meetId: integer("meet_id").references(() => meets.id),
  key: text("key").notNull(),
  value: text("value"),
});

// Splits table
export const splits = sqliteTable("splits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  resultId: integer("result_id").references(() => results.id),
  distance: integer("distance"),
  time: text("time"),
  cumulativeTime: text("cumulative_time"),
  meetId: integer("meet_id").references(() => meets.id),
});

// Type exports for use in other files
export type Meet = typeof meets.$inferSelect;
export type NewMeet = typeof meets.$inferInsert;
export type Team = typeof teams.$inferSelect;
export type NewTeam = typeof teams.$inferInsert;
export type Athlete = typeof athletes.$inferSelect;
export type NewAthlete = typeof athletes.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type Entry = typeof entries.$inferSelect;
export type NewEntry = typeof entries.$inferInsert;
export type Relay = typeof relays.$inferSelect;
export type NewRelay = typeof relays.$inferInsert;
export type RelayEntry = typeof relayEntries.$inferSelect;
export type NewRelayEntry = typeof relayEntries.$inferInsert;
export type Result = typeof results.$inferSelect;
export type NewResult = typeof results.$inferInsert;
export type TeamScore = typeof teamScores.$inferSelect;
export type NewTeamScore = typeof teamScores.$inferInsert;
export type Setting = typeof settings.$inferSelect;
export type NewSetting = typeof settings.$inferInsert;
export type Split = typeof splits.$inferSelect;
export type NewSplit = typeof splits.$inferInsert;
