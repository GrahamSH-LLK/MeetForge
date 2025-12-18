import { eq, sql } from "drizzle-orm";
import { getDb } from "../index";
import { athletes, entries, events, teams } from "./tables";
import type { Entry, NewEntry } from "../schema";
import type { EntryWithDetails } from "../types";

export async function getAllEntries(
  meetId: number | null = null
): Promise<Entry[]> {
  const db = getDb();
  if (meetId) {
    return await db
      .select()
      .from(entries)
      .where(eq(entries.meetId, meetId))
      .all();
  }
  return await db.select().from(entries).all();
}

export async function getEntryById(id: number): Promise<Entry | undefined> {
  const db = getDb();
  return await db.select().from(entries).where(eq(entries.id, id)).get();
}

export async function getEntriesForEvent(
  eventId: number
): Promise<EntryWithDetails[]> {
  const db = getDb();
  return await db
    .select({
      id: entries.id,
      athleteId: entries.athleteId,
      eventId: entries.eventId,
      seedTime: entries.seedTime,
      heat: entries.heat,
      lane: entries.lane,
      meetId: entries.meetId,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
      gender: athletes.gender,
      age: athletes.age,
      teamName: teams.name,
      teamCode: teams.code,
      eventNumber: sql<number | null>`null`.as("eventNumber"),
      eventName: sql<string | null>`null`.as("eventName"),
      eventGender: sql<string | null>`null`.as("eventGender"),
    })
    .from(entries)
    .innerJoin(athletes, eq(entries.athleteId, athletes.id))
    .leftJoin(teams, eq(athletes.teamId, teams.id))
    .where(eq(entries.eventId, eventId))
    .all();
}

export async function getEntriesForAthlete(
  athleteId: number
): Promise<EntryWithDetails[]> {
  const db = getDb();
  return await db
    .select({
      id: entries.id,
      athleteId: entries.athleteId,
      eventId: entries.eventId,
      seedTime: entries.seedTime,
      heat: entries.heat,
      lane: entries.lane,
      meetId: entries.meetId,
      eventNumber: events.number,
      eventName: events.name,
      eventGender: events.gender,
      firstName: sql<string | null>`null`.as("firstName"),
      lastName: sql<string | null>`null`.as("lastName"),
      gender: sql<string | null>`null`.as("gender"),
      age: sql<number | null>`null`.as("age"),
      teamName: sql<string | null>`null`.as("teamName"),
      teamCode: sql<string | null>`null`.as("teamCode"),
    })
    .from(entries)
    .innerJoin(events, eq(entries.eventId, events.id))
    .where(eq(entries.athleteId, athleteId))
    .all();
}

export async function getEntriesWithDetails(
  meetId: number | null = null
): Promise<EntryWithDetails[]> {
  const db = getDb();

  const query = db
    .select({
      id: entries.id,
      athleteId: entries.athleteId,
      eventId: entries.eventId,
      seedTime: entries.seedTime,
      heat: entries.heat,
      lane: entries.lane,
      meetId: entries.meetId,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
      gender: athletes.gender,
      age: athletes.age,
      teamName: teams.name,
      teamCode: teams.code,
      eventNumber: events.number,
      eventName: events.name,
      eventGender: events.gender,
    })
    .from(entries)
    .innerJoin(athletes, eq(entries.athleteId, athletes.id))
    .leftJoin(teams, eq(athletes.teamId, teams.id))
    .innerJoin(events, eq(entries.eventId, events.id));

  if (meetId) {
    return await query
      .where(eq(entries.meetId, meetId))
      .orderBy(events.number)
      .all();
  }

  return await query.orderBy(events.number).all();
}

export async function createEntry(data: NewEntry): Promise<Entry> {
  const db = getDb();
  return await db.insert(entries).values(data).returning().get();
}

export async function createEntries(dataArray: NewEntry[]): Promise<Entry[]> {
  const db = getDb();
  if (dataArray.length === 0) return [];
  return await db.insert(entries).values(dataArray).returning().all();
}

export async function updateEntry(
  id: number,
  data: Partial<NewEntry>
): Promise<Entry | undefined> {
  const db = getDb();
  return await db
    .update(entries)
    .set(data)
    .where(eq(entries.id, id))
    .returning()
    .get();
}

export async function deleteEntry(id: number): Promise<Entry | undefined> {
  const db = getDb();
  return await db.delete(entries).where(eq(entries.id, id)).returning().get();
}

export async function deleteEntriesForAthlete(
  athleteId: number
): Promise<Entry[]> {
  const db = getDb();
  return await db
    .delete(entries)
    .where(eq(entries.athleteId, athleteId))
    .returning()
    .all();
}

export async function deleteEntriesForEvent(eventId: number): Promise<Entry[]> {
  const db = getDb();
  return await db
    .delete(entries)
    .where(eq(entries.eventId, eventId))
    .returning()
    .all();
}

export async function updateEntryHeatLane(
  updates: Array<{ id: number; heat: number; lane: number }>
): Promise<{ success: boolean; error?: string }> {
  const db = getDb();
  try {
    for (const update of updates) {
      await db
        .update(entries)
        .set({ heat: update.heat, lane: update.lane })
        .where(eq(entries.id, update.id));
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
