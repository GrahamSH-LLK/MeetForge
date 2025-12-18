import { eq, sql } from "drizzle-orm";
import { getDb } from "../index";
import { athletes, relayEntries, relays, events, teams } from "./tables";
import type { Relay, RelayEntry, NewRelay, NewRelayEntry } from "../schema";
import type {
  RelayEntryWithAthlete,
  RelayWithDetails,
  RelayWithSwimmers,
} from "../types";

export async function getAllRelays(
  meetId: number | null = null
): Promise<Relay[]> {
  const db = getDb();
  if (meetId) {
    return await db
      .select()
      .from(relays)
      .where(eq(relays.meetId, meetId))
      .all();
  }
  return await db.select().from(relays).all();
}

export async function getRelayById(id: number): Promise<Relay | undefined> {
  const db = getDb();
  return await db.select().from(relays).where(eq(relays.id, id)).get();
}

export async function getRelaysForEvent(
  eventId: number
): Promise<RelayWithDetails[]> {
  const db = getDb();
  return await db
    .select({
      id: relays.id,
      teamId: relays.teamId,
      eventId: relays.eventId,
      relayTeam: relays.relayTeam,
      seedTime: relays.seedTime,
      meetId: relays.meetId,
      teamName: teams.name,
      teamCode: teams.code,
      eventNumber: sql<number | null>`null`.as("eventNumber"),
      eventName: sql<string | null>`null`.as("eventName"),
      eventGender: sql<string | null>`null`.as("eventGender"),
    })
    .from(relays)
    .innerJoin(teams, eq(relays.teamId, teams.id))
    .where(eq(relays.eventId, eventId))
    .all();
}

export async function getRelaysForTeam(
  teamId: number
): Promise<RelayWithDetails[]> {
  const db = getDb();
  return await db
    .select({
      id: relays.id,
      teamId: relays.teamId,
      eventId: relays.eventId,
      relayTeam: relays.relayTeam,
      seedTime: relays.seedTime,
      meetId: relays.meetId,
      eventNumber: events.number,
      eventName: events.name,
      eventGender: events.gender,
      teamName: sql<string | null>`null`.as("teamName"),
      teamCode: sql<string | null>`null`.as("teamCode"),
    })
    .from(relays)
    .innerJoin(events, eq(relays.eventId, events.id))
    .where(eq(relays.teamId, teamId))
    .all();
}

export async function getRelaysWithDetails(
  meetId: number | null = null
): Promise<RelayWithDetails[]> {
  const db = getDb();

  const query = db
    .select({
      id: relays.id,
      teamId: relays.teamId,
      eventId: relays.eventId,
      relayTeam: relays.relayTeam,
      seedTime: relays.seedTime,
      meetId: relays.meetId,
      teamName: teams.name,
      teamCode: teams.code,
      eventNumber: events.number,
      eventName: events.name,
      eventGender: events.gender,
    })
    .from(relays)
    .innerJoin(teams, eq(relays.teamId, teams.id))
    .innerJoin(events, eq(relays.eventId, events.id));

  if (meetId) {
    return await query
      .where(eq(relays.meetId, meetId))
      .orderBy(events.number)
      .all();
  }

  return await query.orderBy(events.number).all();
}

export async function createRelay(data: NewRelay): Promise<Relay> {
  const db = getDb();
  return await db.insert(relays).values(data).returning().get();
}

export async function createRelays(dataArray: NewRelay[]): Promise<Relay[]> {
  const db = getDb();
  if (dataArray.length === 0) return [];
  return await db.insert(relays).values(dataArray).returning().all();
}

export async function updateRelay(
  id: number,
  data: Partial<NewRelay>
): Promise<Relay | undefined> {
  const db = getDb();
  return await db
    .update(relays)
    .set(data)
    .where(eq(relays.id, id))
    .returning()
    .get();
}

export async function deleteRelay(id: number): Promise<Relay | undefined> {
  const db = getDb();
  await db.delete(relayEntries).where(eq(relayEntries.relayId, id)).run();
  return await db.delete(relays).where(eq(relays.id, id)).returning().get();
}

export async function getRelayEntries(
  relayId: number
): Promise<RelayEntryWithAthlete[]> {
  const db = getDb();
  return await db
    .select({
      id: relayEntries.id,
      relayId: relayEntries.relayId,
      athleteId: relayEntries.athleteId,
      leg: relayEntries.leg,
      meetId: relayEntries.meetId,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
      gender: athletes.gender,
      age: athletes.age,
    })
    .from(relayEntries)
    .innerJoin(athletes, eq(relayEntries.athleteId, athletes.id))
    .where(eq(relayEntries.relayId, relayId))
    .orderBy(relayEntries.leg)
    .all();
}

export async function getRelayWithSwimmers(
  relayId: number
): Promise<RelayWithSwimmers | null> {
  const db = getDb();

  const relay = await db
    .select({
      id: relays.id,
      teamId: relays.teamId,
      eventId: relays.eventId,
      relayTeam: relays.relayTeam,
      seedTime: relays.seedTime,
      meetId: relays.meetId,
      teamName: teams.name,
      teamCode: teams.code,
      eventNumber: events.number,
      eventName: events.name,
      eventGender: events.gender,
    })
    .from(relays)
    .innerJoin(teams, eq(relays.teamId, teams.id))
    .innerJoin(events, eq(relays.eventId, events.id))
    .where(eq(relays.id, relayId))
    .get();

  if (!relay) return null;

  const swimmers = await getRelayEntries(relayId);

  return {
    ...relay,
    swimmers,
  };
}

export async function createRelayEntry(
  data: NewRelayEntry
): Promise<RelayEntry> {
  const db = getDb();
  return await db.insert(relayEntries).values(data).returning().get();
}

export async function createRelayEntries(
  dataArray: NewRelayEntry[]
): Promise<RelayEntry[]> {
  const db = getDb();
  if (dataArray.length === 0) return [];
  return await db.insert(relayEntries).values(dataArray).returning().all();
}

export async function updateRelayEntry(
  id: number,
  data: Partial<NewRelayEntry>
): Promise<RelayEntry | undefined> {
  const db = getDb();
  return await db
    .update(relayEntries)
    .set(data)
    .where(eq(relayEntries.id, id))
    .returning()
    .get();
}

export async function deleteRelayEntry(
  id: number
): Promise<RelayEntry | undefined> {
  const db = getDb();
  return await db
    .delete(relayEntries)
    .where(eq(relayEntries.id, id))
    .returning()
    .get();
}

export async function deleteRelayEntriesForRelay(
  relayId: number
): Promise<RelayEntry[]> {
  const db = getDb();
  return await db
    .delete(relayEntries)
    .where(eq(relayEntries.relayId, relayId))
    .returning()
    .all();
}

export async function updateRelayHeatLane(
  updates: Array<{ id: number; heat: number; lane: number }>
): Promise<{ success: boolean; error?: string }> {
  const db = getDb();
  try {
    for (const update of updates) {
      await db
        .update(relays)
        .set({ heat: update.heat, lane: update.lane })
        .where(eq(relays.id, update.id));
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}
