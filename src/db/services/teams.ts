import { and, count, eq } from "drizzle-orm";
import { getDb } from "../index";
import { athletes, entries, teams } from "./tables";
import type { Team, NewTeam } from "../schema";
import type { TeamWithCounts } from "../types";

export async function getAllTeams(
  meetId: number | null = null
): Promise<Team[]> {
  const db = getDb();
  if (meetId) {
    return await db.select().from(teams).where(eq(teams.meetId, meetId)).all();
  }
  return await db.select().from(teams).all();
}

export async function getTeamById(id: number): Promise<Team | undefined> {
  const db = getDb();
  return await db.select().from(teams).where(eq(teams.id, id)).get();
}

export async function getTeamByCode(
  code: string,
  meetId: number | null = null
): Promise<Team | undefined> {
  const db = getDb();
  if (meetId) {
    return await db
      .select()
      .from(teams)
      .where(and(eq(teams.code, code), eq(teams.meetId, meetId)))
      .get();
  }
  return await db.select().from(teams).where(eq(teams.code, code)).get();
}

export async function createTeam(data: NewTeam): Promise<Team> {
  const db = getDb();
  return await db.insert(teams).values(data).returning().get();
}

export async function updateTeam(
  id: number,
  data: Partial<NewTeam>
): Promise<Team | undefined> {
  const db = getDb();
  return await db
    .update(teams)
    .set(data)
    .where(eq(teams.id, id))
    .returning()
    .get();
}

export async function deleteTeam(id: number): Promise<Team | undefined> {
  const db = getDb();
  return await db.delete(teams).where(eq(teams.id, id)).returning().get();
}

export async function getTeamsWithAthleteCount(
  meetId: number | null = null
): Promise<TeamWithCounts[]> {
  const db = getDb();

  const teamsList = meetId
    ? await db.select().from(teams).where(eq(teams.meetId, meetId)).all()
    : await db.select().from(teams).all();

  return Promise.all(
    teamsList.map(async (team) => {
      const athleteCountResult = await db
        .select({ count: count() })
        .from(athletes)
        .where(eq(athletes.teamId, team.id))
        .get();

      const entryCountResult = await db
        .select({ count: count() })
        .from(entries)
        .innerJoin(athletes, eq(entries.athleteId, athletes.id))
        .where(eq(athletes.teamId, team.id))
        .get();

      return {
        ...team,
        athleteCount: athleteCountResult?.count || 0,
        entryCount: entryCountResult?.count || 0,
      };
    })
  );
}
