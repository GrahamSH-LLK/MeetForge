import { getDb } from "../index";
import {
  athletes,
  entries,
  events,
  meets,
  relayEntries,
  relays,
  teams,
} from "./tables";
import type {
  AthleteImportData,
  EntryImportData,
  EventImportData,
  ImportMeetResult,
  MeetImportData,
  RelayImportData,
  TeamImportData,
} from "../types";

export async function importMeetData(
  meetData: MeetImportData | null,
  teamsData: TeamImportData[],
  athletesData: AthleteImportData[],
  eventsData: EventImportData[],
  entriesData: EntryImportData[] = [],
  relaysData: RelayImportData[] = []
): Promise<ImportMeetResult> {
  const db = getDb();

  return await db.transaction(async (tx) => {
    const meet = await tx
      .insert(meets)
      .values({
        name: meetData?.name || "Imported Meet",
        date: meetData?.startDate,
        location: meetData?.facilityName,
        status: "active",
      })
      .returning()
      .get();

    const meetId = meet.id;
    const teamIdMap: Record<string, number> = {};
    const athleteIdMap: Record<string, number> = {};

    for (const team of teamsData) {
      const newTeam = await tx
        .insert(teams)
        .values({
          code: team.code,
          name: team.name,
          shortName: team.shortName,
          lsc: team.lsc,
          meetId,
        })
        .returning()
        .get();
      teamIdMap[team.code] = newTeam.id;
    }

    for (const athlete of athletesData) {
      const teamId = athlete.teamCode
        ? teamIdMap[athlete.teamCode] || null
        : null;
      const newAthlete = await tx
        .insert(athletes)
        .values({
          mmId: athlete.mmId,
          firstName: athlete.firstName,
          lastName: athlete.lastName,
          gender: athlete.gender,
          age: athlete.age,
          usasId: athlete.usasId,
          teamId,
          meetId,
        })
        .returning()
        .get();
      athleteIdMap[athlete.mmId || String(athlete.id)] = newAthlete.id;
    }

    const eventIdMap: Record<string | number, number> = {};
    const eventLookupMap: Record<string, number> = {};
    for (const event of eventsData) {
      const newEvent = await tx
        .insert(events)
        .values({
          number: event.number,
          name: event.name,
          gender: event.gender,
          ageGroup: event.ageGroup,
          status: event.status || "unseeded",
          distance: event.distance,
          stroke: event.strokeCode,
          meetId,
        })
        .returning()
        .get();
      eventIdMap[event.id || event.number] = newEvent.id;
      const eventKey = `${event.number}`;
      eventLookupMap[eventKey] = newEvent.id;
    }

    let entryCount = 0;
    for (const entry of entriesData) {
      const athleteId = athleteIdMap[entry.athleteMmId];
      const eventId = eventLookupMap[entry.eventNo];

      if (athleteId && eventId) {
        await tx
          .insert(entries)
          .values({
            athleteId,
            eventId,
            seedTime: entry.seedTime,
            meetId,
            lane: entry.lane || null,
          })
          .run();
        entryCount++;
      }
    }

    let relayCount = 0;
    for (const relayData of relaysData) {
      const teamId = teamIdMap[relayData.teamCode];
      const eventId = eventLookupMap[relayData.eventNo];

      if (teamId && eventId) {
        const newRelay = await tx
          .insert(relays)
          .values({
            teamId,
            eventId,
            relayTeam: relayData.relayTeam,
            seedTime: relayData.seedTime,
            meetId,
          })
          .returning()
          .get();

        relayCount++;

        if (relayData.swimmers && relayData.swimmers.length > 0) {
          for (let i = 0; i < relayData.swimmers.length; i++) {
            const swimmerMmId = relayData.swimmers[i];
            const swimmerId = athleteIdMap[swimmerMmId];
            if (swimmerId) {
              await tx
                .insert(relayEntries)
                .values({
                  relayId: newRelay.id,
                  athleteId: swimmerId,
                  leg: i + 1,
                  meetId,
                })
                .run();
            }
          }
        }
      }
    }

    return {
      meetId,
      teamIdMap: { ...teamIdMap },
      athleteIdMap: { ...athleteIdMap },
      eventIdMap: { ...eventIdMap },
      entryCount,
      relayCount,
    };
  });
}
