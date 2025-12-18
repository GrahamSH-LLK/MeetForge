import { count, eq } from "drizzle-orm";
import { getDb } from "../index";
import { entries, events } from "./tables";
import type { Event, NewEvent } from "../schema";
import type { EventWithEntryCount } from "../types";

export async function getAllEvents(
  meetId: number | null = null
): Promise<Event[]> {
  const db = getDb();
  if (meetId) {
    return await db
      .select()
      .from(events)
      .where(eq(events.meetId, meetId))
      .all();
  }
  return await db.select().from(events).all();
}

export async function getEventById(id: number): Promise<Event | undefined> {
  const db = getDb();
  return await db.select().from(events).where(eq(events.id, id)).get();
}

export async function createEvent(data: NewEvent): Promise<Event> {
  const db = getDb();
  return await db.insert(events).values(data).returning().get();
}

export async function createEvents(dataArray: NewEvent[]): Promise<Event[]> {
  const db = getDb();
  if (dataArray.length === 0) return [];
  return await db.insert(events).values(dataArray).returning().all();
}

export async function updateEvent(
  id: number,
  data: Partial<NewEvent>
): Promise<Event | undefined> {
  const db = getDb();
  return await db
    .update(events)
    .set(data)
    .where(eq(events.id, id))
    .returning()
    .get();
}

export async function deleteEvent(id: number): Promise<Event | undefined> {
  const db = getDb();
  return await db.delete(events).where(eq(events.id, id)).returning().get();
}

export async function getEventsWithEntryCounts(
  meetId: number | null = null
): Promise<EventWithEntryCount[]> {
  const db = getDb();

  const eventsList = meetId
    ? await db
        .select()
        .from(events)
        .where(eq(events.meetId, meetId))
        .orderBy(events.number)
        .all()
    : await db.select().from(events).orderBy(events.number).all();

  return Promise.all(
    eventsList.map(async (event) => {
      const entryCountResult = await db
        .select({ count: count() })
        .from(entries)
        .where(eq(entries.eventId, event.id))
        .get();

      return {
        ...event,
        entryCount: entryCountResult?.count || 0,
      };
    })
  );
}
