import { eq } from "drizzle-orm";
import { getDb } from "../index";
import { athletes, entries, events, teams } from "./tables";
import type { Athlete, NewAthlete } from "../schema";
import type { AthleteWithEvents, AthleteWithTeam } from "../types";

export async function getAllAthletes(
  meetId: number | null = null
): Promise<AthleteWithTeam[]> {
  const db = getDb();

  const query = db
    .select({
      id: athletes.id,
      mmId: athletes.mmId,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
      gender: athletes.gender,
      age: athletes.age,
      usasId: athletes.usasId,
      teamId: athletes.teamId,
      meetId: athletes.meetId,
      teamName: teams.name,
      teamCode: teams.code,
    })
    .from(athletes)
    .leftJoin(teams, eq(athletes.teamId, teams.id));

  if (meetId) {
    return await query.where(eq(athletes.meetId, meetId)).all();
  }

  return await query.all();
}

export async function getAthleteById(id: number): Promise<Athlete | undefined> {
  const db = getDb();
  return await db.select().from(athletes).where(eq(athletes.id, id)).get();
}

export async function createAthlete(data: NewAthlete): Promise<Athlete> {
  const db = getDb();
  return await db.insert(athletes).values(data).returning().get();
}

export async function createAthletes(
  dataArray: NewAthlete[]
): Promise<Athlete[]> {
  const db = getDb();
  if (dataArray.length === 0) return [];
  return await db.insert(athletes).values(dataArray).returning().all();
}

export async function updateAthlete(
  id: number,
  data: Partial<NewAthlete>
): Promise<Athlete | undefined> {
  const db = getDb();
  return await db
    .update(athletes)
    .set(data)
    .where(eq(athletes.id, id))
    .returning()
    .get();
}

export async function deleteAthlete(id: number): Promise<Athlete | undefined> {
  const db = getDb();
  return await db.delete(athletes).where(eq(athletes.id, id)).returning().get();
}

export async function getAthletesWithEvents(
  meetId: number | null = null
): Promise<AthleteWithEvents[]> {
  const db = getDb();

  const query = db
    .select({
      id: athletes.id,
      mmId: athletes.mmId,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
      gender: athletes.gender,
      age: athletes.age,
      usasId: athletes.usasId,
      teamId: athletes.teamId,
      meetId: athletes.meetId,
      team: teams.name,
      teamCode: teams.code,
    })
    .from(athletes)
    .leftJoin(teams, eq(athletes.teamId, teams.id));

  const athletesList = meetId
    ? await query.where(eq(athletes.meetId, meetId)).all()
    : await query.all();

  return Promise.all(
    athletesList.map(async (athlete) => {
      const athleteEvents = await db
        .select({
          eventName: events.name,
          distance: events.distance,
          stroke: events.stroke,
        })
        .from(entries)
        .innerJoin(events, eq(entries.eventId, events.id))
        .where(eq(entries.athleteId, athlete.id))
        .all();

      return {
        ...athlete,
        teamName: athlete.team,
        events: athleteEvents.map(
          (e) => e.eventName || `${e.distance} ${e.stroke}`
        ),
      };
    })
  );
}
