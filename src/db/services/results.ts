import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../index";
import { athletes, events, results, splits, relays, teams } from "./tables";
import type { NewResult, Result } from "../schema";
import type {
  HeatResultInput,
  RelayResultInput,
  ResultWithDetails,
} from "../types";

export async function getAllResults(
  meetId: number | null = null
): Promise<ResultWithDetails[]> {
  const db = getDb();

  const query = db
    .select({
      id: results.id,
      entryId: results.entryId,
      eventId: results.eventId,
      athleteId: results.athleteId,
      heat: results.heat,
      lane: results.lane,
      place: results.place,
      heatPlace: results.heatPlace,
      finalTime: results.finalTime,
      reactionTime: results.reactionTime,
      backupTime1: results.backupTime1,
      backupTime2: results.backupTime2,
      touchpadTime: results.touchpadTime,
      course: results.course,
      timeCode: results.timeCode,
      points: results.points,
      dq: results.dq,
      dqCode: results.dqCode,
      round: results.round,
      meetId: results.meetId,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
      teamId: athletes.teamId,
      teamName: teams.name,
      teamCode: teams.code,
      eventName: events.name,
      eventNumber: events.number,
    })
    .from(results)
    .innerJoin(athletes, eq(results.athleteId, athletes.id))
    .leftJoin(teams, eq(athletes.teamId, teams.id))
    .innerJoin(events, eq(results.eventId, events.id));

  if (meetId) {
    return await query
      .where(eq(results.meetId, meetId))
      .orderBy(events.number, results.place)
      .all();
  }

  return await query.orderBy(results.place).all();
}

export async function getResultsForEvent(
  eventId: number,
  round: string | null = null
): Promise<ResultWithDetails[]> {
  const db = getDb();

  const baseQuery = db
    .select({
      id: results.id,
      entryId: results.entryId,
      eventId: results.eventId,
      athleteId: results.athleteId,
      heat: results.heat,
      lane: results.lane,
      place: results.place,
      heatPlace: results.heatPlace,
      finalTime: results.finalTime,
      reactionTime: results.reactionTime,
      backupTime1: results.backupTime1,
      backupTime2: results.backupTime2,
      touchpadTime: results.touchpadTime,
      course: results.course,
      timeCode: results.timeCode,
      points: results.points,
      dq: results.dq,
      dqCode: results.dqCode,
      round: results.round,
      meetId: results.meetId,
      firstName: athletes.firstName,
      lastName: athletes.lastName,
      teamId: athletes.teamId,
      teamName: teams.name,
      teamCode: teams.code,
      eventName: sql<string | null>`null`.as("eventName"),
      eventNumber: sql<number | null>`null`.as("eventNumber"),
    })
    .from(results)
    .innerJoin(athletes, eq(results.athleteId, athletes.id))
    .leftJoin(teams, eq(athletes.teamId, teams.id))
    .where(eq(results.eventId, eventId));

  const resultRows = round
    ? await baseQuery
        .where(and(eq(results.eventId, eventId), eq(results.round, round)))
        .orderBy(results.place)
        .all()
    : await baseQuery.orderBy(results.place).all();

  return await Promise.all(
    resultRows.map(async (result) => {
      const resultSplits = await db
        .select()
        .from(splits)
        .where(eq(splits.resultId, result.id))
        .orderBy(splits.distance)
        .all();
      return {
        ...result,
        splits: resultSplits,
      };
    })
  );
}

export async function getRelayResultsForEvent(
  eventId: number,
  round: string | null = null
): Promise<
  (ResultWithDetails & { teamName: string | null; teamCode: string | null })[]
> {
  const db = getDb();

  const baseQuery = db
    .select({
      id: results.id,
      entryId: results.entryId,
      relayId: results.relayId,
      eventId: results.eventId,
      athleteId: results.athleteId,
      heat: results.heat,
      lane: results.lane,
      place: results.place,
      heatPlace: results.heatPlace,
      finalTime: results.finalTime,
      reactionTime: results.reactionTime,
      backupTime1: results.backupTime1,
      backupTime2: results.backupTime2,
      backupTime3: results.backupTime3,
      touchpadTime: results.touchpadTime,
      course: results.course,
      timeCode: results.timeCode,
      points: results.points,
      dq: results.dq,
      dqCode: results.dqCode,
      round: results.round,
      meetId: results.meetId,
      firstName: sql<string | null>`null`.as("firstName"),
      lastName: sql<string | null>`null`.as("lastName"),
      teamId: sql<number | null>`null`.as("teamId"),
      teamName: teams.name,
      teamCode: teams.code,
      eventName: events.name,
      eventNumber: events.number,
    })
    .from(results)
    .innerJoin(relays, eq(results.relayId, relays.id))
    .innerJoin(teams, eq(relays.teamId, teams.id))
    .innerJoin(events, eq(results.eventId, events.id));

  const resultRows = round
    ? await baseQuery
        .where(
          and(
            eq(results.eventId, eventId),
            eq(results.round, round),
            sql`${results.relayId} IS NOT NULL`
          )
        )
        .orderBy(results.place)
        .all()
    : await baseQuery
        .where(
          and(eq(results.eventId, eventId), sql`${results.relayId} IS NOT NULL`)
        )
        .orderBy(results.place)
        .all();

  return await Promise.all(
    resultRows.map(async (result) => {
      const resultSplits = await db
        .select()
        .from(splits)
        .where(eq(splits.resultId, result.id))
        .orderBy(splits.distance)
        .all();
      return {
        ...result,
        splits: resultSplits,
      };
    })
  );
}

export async function createResult(data: NewResult): Promise<Result> {
  const db = getDb();
  return await db.insert(results).values(data).returning().get();
}

export async function createResults(dataArray: NewResult[]): Promise<Result[]> {
  const db = getDb();
  if (dataArray.length === 0) return [];
  return await db.insert(results).values(dataArray).returning().all();
}

export async function updateResult(
  id: number,
  data: Partial<NewResult>
): Promise<Result | undefined> {
  const db = getDb();
  return await db
    .update(results)
    .set(data)
    .where(eq(results.id, id))
    .returning()
    .get();
}

export async function deleteResult(id: number): Promise<Result | undefined> {
  const db = getDb();
  return await db.delete(results).where(eq(results.id, id)).returning().get();
}

export async function deleteResultsForEvent(
  eventId: number
): Promise<Result[]> {
  const db = getDb();
  return await db
    .delete(results)
    .where(eq(results.eventId, eventId))
    .returning()
    .all();
}

export async function upsertResult(data: NewResult): Promise<Result> {
  const db = getDb();
  const existing = await db
    .select()
    .from(results)
    .where(
      and(
        eq(results.entryId, data.entryId!),
        eq(results.eventId, data.eventId!),
        eq(results.round, data.round || "finals")
      )
    )
    .get();

  if (existing) {
    return await db
      .update(results)
      .set(data)
      .where(eq(results.id, existing.id))
      .returning()
      .get();
  }
  return await db.insert(results).values(data).returning().get();
}

export async function saveHeatResults(
  eventId: number,
  round: string,
  heatResults: HeatResultInput[],
  meetId: number
): Promise<Result[]> {
  const db = getDb();

  return await db.transaction(async (tx) => {
    const savedResults: Result[] = [];

    for (const result of heatResults) {
      const existing = await tx
        .select()
        .from(results)
        .where(
          and(
            eq(results.entryId, result.entryId),
            eq(results.eventId, eventId),
            eq(results.round, round)
          )
        )
        .get();

      const resultData: NewResult = {
        entryId: result.entryId,
        eventId,
        athleteId: result.athleteId,
        heat: result.heat,
        lane: result.lane,
        place: result.place,
        heatPlace: result.heatPlace,
        finalTime: result.finalTime,
        reactionTime: result.reactionTime,
        backupTime1: result.backupTime1 || null,
        backupTime2: result.backupTime2 || null,
        touchpadTime: result.touchpadTime || null,
        course: result.course || null,
        timeCode: result.timeCode || null,
        points: result.points,
        dq: result.dq ? 1 : 0,
        dqCode: result.dqCode,
        round,
        meetId,
      };

      const savedResult = existing
        ? await tx
            .update(results)
            .set(resultData)
            .where(eq(results.id, existing.id))
            .returning()
            .get()
        : await tx.insert(results).values(resultData).returning().get();

      if (
        result.splits &&
        Array.isArray(result.splits) &&
        result.splits.length > 0
      ) {
        await tx
          .delete(splits)
          .where(eq(splits.resultId, savedResult.id))
          .run();

        for (const split of result.splits) {
          await tx
            .insert(splits)
            .values({
              resultId: savedResult.id,
              distance: split.distance,
              time: split.time,
              cumulativeTime: split.cumulativeTime || null,
              meetId,
            })
            .run();
        }
      }

      savedResults.push(savedResult);
    }

    return savedResults;
  });
}

export async function saveRelayResults(
  eventId: number,
  round: string,
  relayResults: RelayResultInput[],
  meetId: number
): Promise<Result[]> {
  const db = getDb();

  return await db.transaction(async (tx) => {
    const savedResults: Result[] = [];

    for (const result of relayResults) {
      const existing = await tx
        .select()
        .from(results)
        .where(
          and(
            eq(results.relayId, result.relayId),
            eq(results.eventId, eventId),
            eq(results.round, round)
          )
        )
        .get();

      const resultData: NewResult = {
        entryId: null,
        relayId: result.relayId,
        eventId,
        athleteId: null,
        heat: result.heat,
        lane: result.lane,
        place: result.place,
        heatPlace: result.heatPlace,
        finalTime: result.finalTime,
        reactionTime: result.reactionTime || null,
        backupTime1: result.backupTime1 || null,
        backupTime2: result.backupTime2 || null,
        backupTime3: result.backupTime3 || null,
        touchpadTime: result.touchpadTime || null,
        course: result.course || null,
        timeCode: result.timeCode || null,
        points: result.points,
        dq: result.dq ? 1 : 0,
        dqCode: result.dqCode || null,
        round,
        meetId,
      };

      const savedResult = existing
        ? await tx
            .update(results)
            .set(resultData)
            .where(eq(results.id, existing.id))
            .returning()
            .get()
        : await tx.insert(results).values(resultData).returning().get();

      if (
        result.splits &&
        Array.isArray(result.splits) &&
        result.splits.length > 0
      ) {
        await tx
          .delete(splits)
          .where(eq(splits.resultId, savedResult.id))
          .run();

        for (const split of result.splits) {
          await tx
            .insert(splits)
            .values({
              resultId: savedResult.id,
              distance: split.distance,
              time: split.time,
              cumulativeTime: split.cumulativeTime || null,
              meetId,
            })
            .run();
        }
      }

      savedResults.push(savedResult);
    }

    return savedResults;
  });
}
