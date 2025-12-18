import { eq } from "drizzle-orm";
import { getDb } from "../index";
import { splits } from "./tables";
import type { NewSplit, Split } from "../schema";

export async function getSplitsForResult(resultId: number): Promise<Split[]> {
  const db = getDb();
  return await db
    .select()
    .from(splits)
    .where(eq(splits.resultId, resultId))
    .orderBy(splits.distance)
    .all();
}

export async function saveSplitsForResult(
  resultId: number,
  splitsData: Array<{
    distance: number;
    time: string;
    cumulativeTime?: string | null;
  }>,
  meetId: number
): Promise<Split[]> {
  const db = getDb();

  return await db.transaction(async (tx) => {
    await tx.delete(splits).where(eq(splits.resultId, resultId)).run();

    const savedSplits: Split[] = [];
    for (const split of splitsData) {
      const created = await tx
        .insert(splits)
        .values({
          resultId,
          distance: split.distance,
          time: split.time,
          cumulativeTime: split.cumulativeTime || null,
          meetId,
        })
        .returning()
        .get();
      savedSplits.push(created);
    }
    return savedSplits;
  });
}

export async function deleteSplitsForResult(
  resultId: number
): Promise<Split[]> {
  const db = getDb();
  return await db
    .delete(splits)
    .where(eq(splits.resultId, resultId))
    .returning()
    .all();
}

export async function updateSplit(
  id: number,
  data: Partial<NewSplit>
): Promise<Split | undefined> {
  const db = getDb();
  return await db
    .update(splits)
    .set(data)
    .where(eq(splits.id, id))
    .returning()
    .get();
}
