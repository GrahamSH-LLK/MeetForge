import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../index";
import { settings } from "./tables";
import type { Setting, NewSetting } from "../schema";

export async function getSetting(
  key: string,
  meetId: number | null = null
): Promise<string | undefined> {
  const db = getDb();
  const query = meetId
    ? await db
        .select()
        .from(settings)
        .where(and(eq(settings.key, key), eq(settings.meetId, meetId)))
        .get()
    : await db.select().from(settings).where(eq(settings.key, key)).get();
  return query?.value ?? undefined;
}

export async function getAllSettings(
  meetId: number | null = null
): Promise<Record<string, string | null>> {
  const db = getDb();
  const query = meetId
    ? await db.select().from(settings).where(eq(settings.meetId, meetId)).all()
    : await db.select().from(settings).all();

  const settingsObj: Record<string, string | null> = {};
  for (const setting of query) {
    settingsObj[setting.key] = setting.value;
  }
  return settingsObj;
}

export async function setSetting(
  key: string,
  value: string,
  meetId: number | null = null
): Promise<Setting> {
  const db = getDb();

  const existing = meetId
    ? await db
        .select()
        .from(settings)
        .where(and(eq(settings.key, key), eq(settings.meetId, meetId)))
        .get()
    : await db
        .select()
        .from(settings)
        .where(and(eq(settings.key, key), sql`meet_id IS NULL`))
        .get();

  if (existing) {
    return await db
      .update(settings)
      .set({ value })
      .where(eq(settings.id, existing.id))
      .returning()
      .get();
  }

  return await db
    .insert(settings)
    .values({ key, value, meetId })
    .returning()
    .get();
}

export async function setSettings(
  settingsObj: Record<string, string | number | boolean>,
  meetId: number | null = null
): Promise<Setting[]> {
  const db = getDb();

  return await db.transaction(async (tx) => {
    const saved: Setting[] = [];
    for (const [key, value] of Object.entries(settingsObj)) {
      const existing = meetId
        ? await tx
            .select()
            .from(settings)
            .where(and(eq(settings.key, key), eq(settings.meetId, meetId)))
            .get()
        : await tx
            .select()
            .from(settings)
            .where(and(eq(settings.key, key), sql`meet_id IS NULL`))
            .get();

      if (existing) {
        const updated = await tx
          .update(settings)
          .set({ value: String(value) })
          .where(eq(settings.id, existing.id))
          .returning()
          .get();
        saved.push(updated);
      } else {
        const created = await tx
          .insert(settings)
          .values({ key, value: String(value), meetId })
          .returning()
          .get();
        saved.push(created);
      }
    }
    return saved;
  });
}

export async function deleteSetting(
  key: string,
  meetId: number | null = null
): Promise<Setting | undefined> {
  const db = getDb();
  if (meetId) {
    return await db
      .delete(settings)
      .where(and(eq(settings.key, key), eq(settings.meetId, meetId)))
      .returning()
      .get();
  }
  return await db
    .delete(settings)
    .where(eq(settings.key, key))
    .returning()
    .get();
}

export async function deleteAllSettingsForMeet(
  meetId: number
): Promise<Setting[]> {
  const db = getDb();
  return await db
    .delete(settings)
    .where(eq(settings.meetId, meetId))
    .returning()
    .all();
}
