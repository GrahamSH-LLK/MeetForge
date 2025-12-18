import { eq } from "drizzle-orm";
import { getDb } from "../index";
import { athletes, results, teamScores, teams } from "./tables";
import type { NewTeamScore, TeamScore } from "../schema";
import type { LiveTeamScore, TeamScoreWithTeam } from "../types";

export async function getAllTeamScores(
  meetId: number | null = null
): Promise<TeamScoreWithTeam[]> {
  const db = getDb();

  const query = db
    .select({
      id: teamScores.id,
      teamId: teamScores.teamId,
      meetId: teamScores.meetId,
      score: teamScores.score,
      gold: teamScores.gold,
      silver: teamScores.silver,
      bronze: teamScores.bronze,
      place: teamScores.place,
      teamName: teams.name,
      teamCode: teams.code,
    })
    .from(teamScores)
    .innerJoin(teams, eq(teamScores.teamId, teams.id));

  if (meetId) {
    return await query
      .where(eq(teamScores.meetId, meetId))
      .orderBy(teamScores.place)
      .all();
  }

  return await query.orderBy(teamScores.place).all();
}

export async function createTeamScore(data: NewTeamScore): Promise<TeamScore> {
  const db = getDb();
  return await db.insert(teamScores).values(data).returning().get();
}

export async function updateTeamScore(
  id: number,
  data: Partial<NewTeamScore>
): Promise<TeamScore | undefined> {
  const db = getDb();
  return await db
    .update(teamScores)
    .set(data)
    .where(eq(teamScores.id, id))
    .returning()
    .get();
}

export async function calculateTeamScores(
  meetId: number
): Promise<TeamScore[]> {
  const db = getDb();

  const allResults = await db
    .select({
      teamId: athletes.teamId,
      points: results.points,
      place: results.place,
    })
    .from(results)
    .innerJoin(athletes, eq(results.athleteId, athletes.id))
    .where(eq(results.meetId, meetId))
    .all();

  const teamScoreMap: Record<
    number,
    {
      teamId: number;
      score: number;
      gold: number;
      silver: number;
      bronze: number;
      place?: number;
    }
  > = {};

  for (const result of allResults) {
    if (!result.teamId) continue;

    if (!teamScoreMap[result.teamId]) {
      teamScoreMap[result.teamId] = {
        teamId: result.teamId,
        score: 0,
        gold: 0,
        silver: 0,
        bronze: 0,
      };
    }

    teamScoreMap[result.teamId].score += result.points || 0;
    if (result.place === 1) teamScoreMap[result.teamId].gold++;
    if (result.place === 2) teamScoreMap[result.teamId].silver++;
    if (result.place === 3) teamScoreMap[result.teamId].bronze++;
  }

  const sortedTeams = Object.values(teamScoreMap).sort(
    (a, b) => b.score - a.score
  );
  sortedTeams.forEach((team, index) => {
    team.place = index + 1;
  });

  return await db.transaction(async (tx) => {
    await tx.delete(teamScores).where(eq(teamScores.meetId, meetId)).run();

    const createdScores: TeamScore[] = [];
    for (const teamScore of sortedTeams) {
      const created = await tx
        .insert(teamScores)
        .values({
          teamId: teamScore.teamId,
          meetId,
          score: teamScore.score,
          gold: teamScore.gold,
          silver: teamScore.silver,
          bronze: teamScore.bronze,
          place: teamScore.place,
        })
        .returning()
        .get();
      createdScores.push(created);
    }

    return createdScores;
  });
}

export async function getLiveTeamScores(
  meetId: number
): Promise<LiveTeamScore[]> {
  const db = getDb();

  const allResults = await db
    .select({
      teamId: athletes.teamId,
      teamName: teams.name,
      teamCode: teams.code,
      points: results.points,
      place: results.place,
    })
    .from(results)
    .innerJoin(athletes, eq(results.athleteId, athletes.id))
    .leftJoin(teams, eq(athletes.teamId, teams.id))
    .where(eq(results.meetId, meetId))
    .all();

  const teamScoreMap: Record<number, LiveTeamScore> = {};

  for (const result of allResults) {
    if (!result.teamId) continue;

    if (!teamScoreMap[result.teamId]) {
      teamScoreMap[result.teamId] = {
        teamId: result.teamId,
        teamName: result.teamName,
        teamCode: result.teamCode,
        score: 0,
        gold: 0,
        silver: 0,
        bronze: 0,
        place: 0,
        rank: 0,
        team: result.teamName,
        gender: "Combined",
      };
    }

    teamScoreMap[result.teamId].score += result.points || 0;
    if (result.place === 1) teamScoreMap[result.teamId].gold++;
    if (result.place === 2) teamScoreMap[result.teamId].silver++;
    if (result.place === 3) teamScoreMap[result.teamId].bronze++;
  }

  const sortedTeams = Object.values(teamScoreMap).sort(
    (a, b) => b.score - a.score
  );
  sortedTeams.forEach((team, index) => {
    team.place = index + 1;
    team.rank = index + 1;
    team.team = team.teamName;
    team.gender = "Combined";
  });

  return sortedTeams;
}
