import type {
  Athlete,
  Entry,
  Event,
  NewEntry,
  Relay,
  RelayEntry,
  Result,
  Setting,
  Split,
  Team,
  TeamScore,
} from "../schema";

// Aggregated view models and DTOs used across DB services
export interface TeamWithCounts extends Team {
  athleteCount: number;
  entryCount: number;
}

export interface AthleteWithTeam extends Athlete {
  teamName: string | null;
  teamCode: string | null;
}

export interface AthleteWithEvents extends AthleteWithTeam {
  team: string | null;
  events: string[];
}

export interface EventWithEntryCount extends Event {
  entryCount: number;
}

export interface EntryWithDetails extends Entry {
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  age: number | null;
  teamName: string | null;
  teamCode: string | null;
  eventNumber: number | null;
  eventName: string | null;
  eventGender: string | null;
}

export interface RelayWithDetails extends Relay {
  teamName: string | null;
  teamCode: string | null;
  eventNumber: number | null;
  eventName: string | null;
  eventGender: string | null;
}

export interface RelayEntryWithAthlete extends RelayEntry {
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  age: number | null;
}

export interface RelayWithSwimmers extends RelayWithDetails {
  swimmers: RelayEntryWithAthlete[];
}

export interface ResultWithDetails extends Result {
  firstName: string | null;
  lastName: string | null;
  teamId: number | null;
  teamName: string | null;
  teamCode: string | null;
  eventName: string | null;
  eventNumber: number | null;
  splits?: Split[];
}

export interface TeamScoreWithTeam extends TeamScore {
  teamName: string | null;
  teamCode: string | null;
}

export interface LiveTeamScore {
  teamId: number;
  teamName: string | null;
  teamCode: string | null;
  score: number;
  gold: number;
  silver: number;
  bronze: number;
  place: number;
  rank: number;
  team: string | null;
  gender: string;
}

export interface HeatResultInput {
  entryId: number;
  athleteId: number;
  heat: number;
  lane: number;
  place: number | null;
  heatPlace: number | null;
  finalTime: string | null;
  reactionTime: string | null;
  backupTime1?: string | null;
  backupTime2?: string | null;
  touchpadTime?: string | null;
  course?: string | null;
  timeCode?: string | null;
  points: number | null;
  dq: boolean;
  dqCode: string | null;
  splits?: Array<{
    distance: number;
    time: string;
    cumulativeTime?: string | null;
  }>;
}

export interface RelayResultInput {
  relayId: number;
  heat?: number | null;
  lane?: number | null;
  place?: number | null;
  heatPlace?: number | null;
  finalTime?: string | null;
  reactionTime?: string | null;
  backupTime1?: string | null;
  backupTime2?: string | null;
  backupTime3?: string | null;
  touchpadTime?: string | null;
  course?: string | null;
  timeCode?: string | null;
  points?: number | null;
  dq?: boolean;
  dqCode?: string | null;
  splits?: Array<{ distance: number; time: string; cumulativeTime?: string }>;
}

export interface ImportMeetResult {
  meetId: number;
  teamIdMap: Record<string, number>;
  athleteIdMap: Record<string, number>;
  eventIdMap: Record<string | number, number>;
  entryCount: number;
  relayCount: number;
}

export interface MeetImportData {
  name?: string;
  startDate?: string;
  facilityName?: string;
}

export interface TeamImportData {
  code: string;
  name: string;
  shortName?: string;
  lsc?: string;
}

export interface AthleteImportData {
  mmId?: string;
  id?: string | number;
  firstName: string;
  lastName: string;
  gender?: string;
  age?: number;
  usasId?: string;
  teamCode?: string;
}

export interface EventImportData {
  id?: string | number;
  number: number;
  name: string;
  gender?: string;
  ageGroup?: string;
  status?: string;
    distance: string;
    strokeCode: string;
}

export interface EntryImportData {
  athleteMmId: string;
  eventNo: string;
  seedTime?: string;
    lane?: number;
    heat?: number;
}

export interface RelayImportData {
  teamCode: string;
  relayTeam: string;
  eventNo: string;
  seedTime?: string;
  swimmers?: string[];
}

export type NewEntryWithLane = NewEntry & {
  heat?: number | null;
  lane?: number | null;
};

export type SchemaSetting = Setting;
