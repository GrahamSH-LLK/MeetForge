import { eq } from "drizzle-orm";
import { getDb } from "../index";
import { meets } from "./tables";
import type { Meet, NewMeet } from "../schema";

export async function getAllMeets(): Promise<Meet[]> {
  const db = getDb();
  return await db.select().from(meets).all();
}

export async function getMeetById(id: number): Promise<Meet | undefined> {
  const db = getDb();
  return await db.select().from(meets).where(eq(meets.id, id)).get();
}

export async function createMeet(data: NewMeet): Promise<Meet> {
  const db = getDb();
  return await db.insert(meets).values(data).returning().get();
}

export async function updateMeet(
  id: number,
  data: Partial<NewMeet>
): Promise<Meet | undefined> {
  const db = getDb();
  return await db
    .update(meets)
    .set(data)
    .where(eq(meets.id, id))
    .returning()
    .get();
}

export async function deleteMeet(id: number): Promise<Meet | undefined> {
  const db = getDb();
  return await db.delete(meets).where(eq(meets.id, id)).returning().get();
}
