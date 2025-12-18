/**
 * HY3 File Parser
 * TypeScript implementation based on the hyparse Python library
 * https://github.com/jgolliher/hyparse
 *
 * Parses .hy3 files (HyTek Meet Manager format) to extract:
 * - Meet information
 * - Teams
 * - Athletes
 * - Individual results/entries
 * - Relay results/entries
 */

const STROKE_CODES: Record<string, string> = {
  A: "Free",
  B: "Back",
  C: "Breast",
  D: "Fly",
  E: "IM",
  F: "1m",
  G: "3m",
  H: "10m",
};

// Type definitions
export interface MeetInfo {
  meetName: string;
  facilityName: string;
  meetStartDate: string;
  meetEndDate: string;
  elevation: string;
  course: string | null;
  resultType: string | null;
  mmVersion: string | null;
  dateFileCreated: string | null;
}

export interface TeamInfo {
  teamAbbreviation: string;
  fullTeamName: string;
  teamShortName: string;
  teamLsc: string;
}

export interface AthleteInfo {
  gender: string;
  mmId: string;
  lastName: string;
  firstName: string;
  nickName: string;
  usasId: string;
  team: string | null;
  teamFullName: string | null;
}

export interface EventEntry {
  mmAthleteId: string;
  eventNo: string;
  strokeCode: string;
  distance: string;
  seedTime: string;
}

export interface IndividualResult {
  round: string;
  time: string;
  course: string;
  heat: string;
  lane: string;
  heatPlace: string;
  overallPlace: string;
  backupTime1: string;
  backupTime2: string;
  reactionTime: string;
}

export interface RelayEntry {
  teamAbbr: string;
  relayTeam: string;
  gender: string;
  distance: string;
  strokeCode: string;
  eventNo: string;
  seedTime: string;
}

export interface RelayResult {
  round: string;
  time: string;
  course: string;
  timeCode: string;
  heat: string;
  lane: string;
  heatPlace: string;
  overallPlace: string;
  backupTime1: string;
  backupTime2: string;
  backupTime3: string;
  touchpadTime: string;
  reactionTimes: string[];
}

export interface RelaySwimmers {
  relayAthletes: string[];
}

export interface CombinedIndividualResult
  extends EventEntry, Partial<IndividualResult> {
  stroke: string;
  athleteFirstName?: string;
  athleteLastName?: string;
  athleteGender?: string;
  athleteTeam?: string | null;
  athleteTeamFullName?: string | null;
  athleteUsasId?: string;
}

export interface CombinedRelayResult
  extends RelayEntry, Partial<RelayResult>, Partial<RelaySwimmers> {
  stroke: string;
  swimmerNames?: string[];
}

export interface ParsedHy3Data {
  meetInfo: MeetInfo | null;
  teams: TeamInfo[];
  athletes: AthleteInfo[];
  individualResults: CombinedIndividualResult[];
  relayResults: CombinedRelayResult[];
}

export interface FormattedAthlete {
  id: number;
  mmId: string;
  name: string;
  firstName: string;
  lastName: string;
  team: string | undefined;
  teamCode: string | undefined;
  age: number | undefined;
  gender: string;
  events: string[];
  usasId: string;
}

export interface FormattedTeam {
  id: number;
  code: string;
  name: string;
  shortName: string;
  lsc: string;
  athletes: number;
  entries: number;
}

export interface FormattedMeet {
  name: string;
  facilityName: string;
  startDate: string;
  endDate: string;
  course: string | null;
}

export interface FormattedEvent {
  id: number;
  number: number;
  name: string;
  gender: string;
  ageGroup: string;
  entries: number;
  status: string;
  isRelay: boolean;
  distance: string;
  strokeCode: string;
}

export interface FormattedEntry {
  id: number;
  athleteMmId: string;
  eventNo: string;
  distance: string;
  strokeCode: string;
  seedTime: string;
}

export interface FormattedRelay {
  id: number;
  teamCode: string;
  relayTeam: string;
  eventNo: string;
  distance: string;
  strokeCode: string;
  seedTime: string;
  swimmers: string[];
}

export interface ConvertedAppData {
  meet: FormattedMeet | null;
  teams: FormattedTeam[];
  athletes: FormattedAthlete[];
  events: FormattedEvent[];
  entries: FormattedEntry[];
  relays: FormattedRelay[];
}

/**
 * Calculate checksum for a line
 */
function calculateChecksum(line: string): string {
  const lineWithoutChecksum = line.slice(0, -2);
  const chars = lineWithoutChecksum.split("");

  let oddSum = 0;
  let evenSum = 0;

  chars.forEach((char, i) => {
    const ordVal = char.charCodeAt(0);
    if (i % 2) {
      oddSum += 2 * ordVal;
    } else {
      evenSum += ordVal;
    }
  });

  const sumVal = oddSum + evenSum;
  const result = Math.floor(sumVal / 21);
  const sum2 = result + 205;
  const checksum1 = String(sum2).slice(-1);
  const checksum2 = String(sum2).slice(-2, -1);
  return checksum1 + checksum2;
}

/**
 * Parse meet information from B1 and B2 lines
 */
function parseMeetInfo(lines: string[]): MeetInfo | null {
  let a1Line: string | null = null;
  let b1Line: string | null = null;
  let b2Line: string | null = null;

  for (const line of lines) {
    if (line.startsWith("A1")) a1Line = line;
    else if (line.startsWith("B1")) b1Line = line;
    else if (line.startsWith("B2")) b2Line = line;
  }

  if (!b1Line) return null;

  return {
    meetName: b1Line.slice(2, 47).trim(),
    facilityName: b1Line.slice(47, 92).trim(),
    meetStartDate: b1Line.slice(92, 100).trim(),
    meetEndDate: b1Line.slice(100, 108).trim(),
    elevation: b1Line.slice(116, 121).trim(),
    course: b2Line ? b2Line[98]?.trim() || null : null,
    resultType: a1Line ? a1Line.slice(2, 4).trim() : null,
    mmVersion: a1Line ? a1Line.slice(44, 58).trim() : null,
    dateFileCreated: a1Line ? a1Line.slice(58, 68).trim() : null,
  };
}

/**
 * Parse team information from a C1 line
 */
function parseTeamInfo(line: string): TeamInfo | null {
  if (!line.startsWith("C1")) return null;

  return {
    teamAbbreviation: line.slice(2, 7).trim(),
    fullTeamName: line.slice(7, 37).trim(),
    teamShortName: line.slice(37, 53).trim(),
    teamLsc: line.slice(53, 55).trim(),
  };
}

/**
 * Parse athlete information from a D1 line
 */
function parseAthleteInfo(
  line: string,
  currentTeam: TeamInfo | null
): AthleteInfo | null {
  if (!line.startsWith("D1")) return null;

  return {
    gender: line[2],
    mmId: line.slice(3, 8).trim(),
    lastName: line.slice(8, 28).trim(),
    firstName: line.slice(28, 48).trim(),
    nickName: line.slice(48, 68).trim(),
    usasId: line.slice(69, 85).trim(),
    team: currentTeam?.teamAbbreviation || null,
    teamFullName: currentTeam?.fullTeamName || null,
  };
}

/**
 * Parse event entry from an E1 line
 */
function parseEventEntry(line: string): EventEntry | null {
  if (!line.startsWith("E1")) return null;

  return {
    mmAthleteId: line.slice(3, 8).trim(),
    eventNo: line.slice(38, 42).trim(),
    strokeCode: line[21]?.trim() || "",
    distance: line.slice(15, 21).trim(),
    seedTime: line.slice(42, 50).trim(),
  };
}

/**
 * Parse individual result from an E2 line
 */
function parseIndividualResult(line: string): IndividualResult | null {
  if (!line.startsWith("E2")) return null;

  return {
    round: line[2]?.trim() || "",
    time: line.slice(3, 11).trim(),
    course: line[11]?.trim() || "",
    heat: line.slice(20, 24).trim(),
    lane: line.slice(25, 27).trim(),
    heatPlace: line.slice(26, 29).trim(),
    overallPlace: line.slice(29, 33).trim(),
    backupTime1: line.slice(36, 44).trim(),
    backupTime2: line.slice(45, 52).trim(),
    reactionTime: line.slice(83, 87).trim(),
  };
}

/**
 * Parse relay entry from an F1 line
 */
function parseRelayEntry(line: string): RelayEntry | null {
  if (!line.startsWith("F1")) return null;

  return {
    teamAbbr: line.slice(2, 6).trim(),
    relayTeam: line[7],
    gender: line[12],
    distance: line.slice(17, 21).trim(),
    strokeCode: line[21],
    eventNo: line.slice(38, 42).trim(),
    seedTime: line.slice(43, 50).trim(),
  };
}

/**
 * Parse relay result from an F2 line
 */
function parseRelayResult(line: string): RelayResult | null {
  if (!line.startsWith("F2")) return null;

  return {
    round: line[2]?.trim() || "",
    time: line.slice(3, 11).trim(),
    course: line[11],
    timeCode: line.slice(12, 15).trim(),
    heat: line.slice(20, 24).trim(),
    lane: line.slice(25, 27).trim(),
    heatPlace: line.slice(26, 29).trim(),
    overallPlace: line.slice(29, 33).trim(),
    backupTime1: line.slice(36, 44).trim(),
    backupTime2: line.slice(44, 52).trim(),
    backupTime3: line.slice(52, 60).trim(),
    touchpadTime: line.slice(65, 73).trim(),
    reactionTimes: [
      line.slice(83, 87).trim(),
      line.slice(87, 92).trim(),
      line.slice(92, 97).trim(),
      line.slice(97, 102).trim(),
    ],
  };
}

/**
 * Parse relay swimmers from an F3 line
 */
function parseRelaySwimmers(line: string): RelaySwimmers | null {
  if (!line.startsWith("F3")) return null;

  return {
    relayAthletes: [
      line.slice(3, 8).trim(),
      line.slice(16, 21).trim(),
      line.slice(29, 34).trim(),
      line.slice(42, 47).trim(),
    ],
  };
}

/**
 * Main parser function
 */
export function parseHy3File(fileContent: string): ParsedHy3Data {
  const lines = fileContent.split("\n").map((line) => line.replace("\r", ""));

  // Extract meet info
  const meetInfo = parseMeetInfo(lines);

  // Extract teams
  const teams: TeamInfo[] = [];
  for (const line of lines) {
    if (line.startsWith("C1")) {
      const team = parseTeamInfo(line);
      if (team) teams.push(team);
    }
  }

  // Create team lookup map
  const teamMap: Record<string, TeamInfo> = {};
  for (const team of teams) {
    teamMap[team.teamAbbreviation] = team;
  }

  // Extract athletes
  const athletes: AthleteInfo[] = [];
  const athleteMap: Record<string, AthleteInfo> = {};
  let currentTeam: TeamInfo | null = null;

  for (const line of lines) {
    if (line.startsWith("C1")) {
      currentTeam = parseTeamInfo(line);
    } else if (line.startsWith("D1")) {
      const athlete = parseAthleteInfo(line, currentTeam);
      if (athlete) {
        athletes.push(athlete);
        athleteMap[athlete.mmId] = athlete;
      }
    }
  }

  // Extract individual entries/results
  const individualResults: CombinedIndividualResult[] = [];
  let currentEventEntry: EventEntry | null = null;

  for (const line of lines) {
    if (line.startsWith("E1")) {
      currentEventEntry = parseEventEntry(line);
    } else if (line.startsWith("E2") && currentEventEntry) {
      const resultData = parseIndividualResult(line);
      if (resultData) {
        const combined: CombinedIndividualResult = {
          ...currentEventEntry,
          ...resultData,
          stroke: STROKE_CODES[currentEventEntry.strokeCode] || "Unknown",
        };

        // Add athlete info if available
        const athlete = athleteMap[combined.mmAthleteId];
        if (athlete) {
          combined.athleteFirstName = athlete.firstName;
          combined.athleteLastName = athlete.lastName;
          combined.athleteGender = athlete.gender;
          combined.athleteTeam = athlete.team;
          combined.athleteTeamFullName = athlete.teamFullName;
          combined.athleteUsasId = athlete.usasId;
        }

        individualResults.push(combined);
      }
    }
  }

  // Extract relay entries/results
  const relayResults: CombinedRelayResult[] = [];
  let currentRelayEntry: RelayEntry | null = null;
  let currentRelayResult: RelayResult | null = null;

  for (const line of lines) {
    if (line.startsWith("F1")) {
      currentRelayEntry = parseRelayEntry(line);
    } else if (line.startsWith("F2")) {
      currentRelayResult = parseRelayResult(line);
    } else if (line.startsWith("F3") && currentRelayEntry) {
      const swimmers = parseRelaySwimmers(line);
      if (swimmers) {
        const combined: CombinedRelayResult = {
          ...currentRelayEntry,
          ...(currentRelayResult || {}),
          ...swimmers,
          stroke: STROKE_CODES[currentRelayEntry.strokeCode] || "Unknown",
        };

        // Add swimmer names
        combined.swimmerNames = swimmers.relayAthletes.map((mmId) => {
          const athlete = athleteMap[mmId];
          return athlete ? `${athlete.firstName} ${athlete.lastName}` : mmId;
        });

        relayResults.push(combined);
      }
    }
  }

  return {
    meetInfo,
    teams,
    athletes,
    individualResults,
    relayResults,
  };
}

/**
 * Convert parsed data to app-compatible format
 */
export function convertToAppFormat(
  parsedData: ParsedHy3Data
): ConvertedAppData {
  const { meetInfo, teams, athletes, individualResults, relayResults } =
    parsedData;

  // Create unique athlete list with their events
  const athleteEventsMap: Record<string, Set<string>> = {};

  for (const result of individualResults) {
    const athleteId = result.mmAthleteId;
    if (!athleteEventsMap[athleteId]) {
      athleteEventsMap[athleteId] = new Set();
    }
    const eventName = `${result.distance} ${result.stroke}`;
    athleteEventsMap[athleteId].add(eventName);
  }

  // Format athletes for the app
  const formattedAthletes: FormattedAthlete[] = athletes.map(
    (athlete, index) => {
      const events = athleteEventsMap[athlete.mmId]
        ? Array.from(athleteEventsMap[athlete.mmId])
        : [];

      return {
        id: index + 1,
        mmId: athlete.mmId,
        name: `${athlete.firstName} ${athlete.lastName}`.trim(),
        firstName: athlete.firstName,
        lastName: athlete.lastName,
        team: athlete.teamFullName || athlete.team,
        teamCode: athlete.team,
        age: null, // HY3 files may not contain age directly
        gender: athlete.gender,
        events: events,
        usasId: athlete.usasId,
      };
    }
  );

  // Format teams for the app
  const formattedTeams: FormattedTeam[] = teams.map((team, index) => {
    const teamAthletes = formattedAthletes.filter(
      (a) => a.teamCode === team.teamAbbreviation
    );
    const teamEvents = new Set<string>();
    for (const athlete of teamAthletes) {
      for (const event of athlete.events) {
        teamEvents.add(event);
      }
    }

    return {
      id: index + 1,
      code: team.teamAbbreviation,
      name: team.fullTeamName || team.teamShortName,
      shortName: team.teamShortName,
      lsc: team.teamLsc,
      athletes: teamAthletes.length,
      entries: teamEvents.size,
    };
  });

  // Format meet info
  const formattedMeet: FormattedMeet | null = meetInfo
    ? {
        name: meetInfo.meetName,
        facilityName: meetInfo.facilityName,
        startDate: meetInfo.meetStartDate,
        endDate: meetInfo.meetEndDate,
        course:
          meetInfo.course === "Y"
            ? "SCY"
            : meetInfo.course === "S"
              ? "SCM"
              : meetInfo.course === "L"
                ? "LCM"
                : meetInfo.course,
      }
    : null;

  // Extract unique events from individual results
  const eventSet = new Set<string>();
  for (const result of individualResults) {
    eventSet.add(
      JSON.stringify({
        eventNo: result.eventNo,
        distance: result.distance,
        strokeCode: result.strokeCode,
        stroke: result.stroke,
        gender: result.athleteGender,
        isRelay: false,
      })
    );
  }

  // Extract unique events from relay results
  for (const relay of relayResults) {
    eventSet.add(
      JSON.stringify({
        eventNo: relay.eventNo,
        distance: relay.distance,
        strokeCode: relay.strokeCode,
        stroke: relay.stroke,
        gender: relay.gender,
        isRelay: true,
      })
    );
  }

  const formattedEvents: FormattedEvent[] = Array.from(eventSet).map(
    (eventJson, index) => {
      const event = JSON.parse(eventJson) as {
        eventNo: string;
        distance: string;
        strokeCode: string;
        stroke: string;
        gender: string;
        isRelay: boolean;
      };
      const eventEntries = event.isRelay
        ? relayResults.filter(
            (r) =>
              r.eventNo === event.eventNo &&
              r.distance === event.distance &&
              r.strokeCode === event.strokeCode
          )
        : individualResults.filter(
            (r) =>
              r.eventNo === event.eventNo &&
              r.distance === event.distance &&
              r.strokeCode === event.strokeCode
          );

      return {
        id: index + 1,
        number: parseInt(event.eventNo) || index + 1,
        name: event.isRelay
          ? `${event.distance} ${event.stroke} Relay`
          : `${event.distance} ${event.stroke}`,
        distance: event.distance,
        strokeCode: event.strokeCode,
        gender:
          event.gender === "M"
            ? "Men"
            : event.gender === "F"
              ? "Women"
              : "Mixed",
        ageGroup: "Open",
        entries: eventEntries.length,
        status: "unseeded",
        isRelay: event.isRelay,
      };
    }
  );

  // Format individual entries
  const formattedEntries: FormattedEntry[] = individualResults.map(
    (result, index) => ({
      id: index + 1,
      athleteMmId: result.mmAthleteId,
      eventNo: result.eventNo,
      distance: result.distance,
      strokeCode: result.strokeCode,
      seedTime: result.seedTime,
      lane: result.lane,
      heat: result.heat,
    })
  );
  console.log("Formatted Entries:", formattedEntries);

  // Format relay entries
  const formattedRelays: FormattedRelay[] = relayResults.map(
    (relay, index) => ({
      id: index + 1,
      teamCode: relay.teamAbbr,
      relayTeam: relay.relayTeam,
      eventNo: relay.eventNo,
      distance: relay.distance,
      strokeCode: relay.strokeCode,
      seedTime: relay.seedTime,
      swimmers: relay.relayAthletes || [],
    })
  );

  return {
    meet: formattedMeet,
    teams: formattedTeams,
    athletes: formattedAthletes,
    events: formattedEvents,
    entries: formattedEntries,
    relays: formattedRelays,
  };
}

export default {
  parseHy3File,
  convertToAppFormat,
};
