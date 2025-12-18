// Domain-level barrel file for DB operations. Each domain now lives in its own
// service under src/db/services.
export * from "./services/meets";
export * from "./services/teams";
export * from "./services/athletes";
export * from "./services/events";
export * from "./services/entries";
export * from "./services/relays";
export * from "./services/results";
export * from "./services/scores";
export * from "./services/settings";
export * from "./services/splits";
export * from "./services/imports";

// Shared view-model/types barrel
export * from "./types";

// Schema types stay available to consumers of the old operations barrel
export type {
  Meet,
  NewMeet,
  Team,
  NewTeam,
  Athlete,
  NewAthlete,
  Event,
  NewEvent,
  Entry,
  NewEntry,
  Relay,
  NewRelay,
  RelayEntry,
  NewRelayEntry,
  Result,
  NewResult,
  TeamScore,
  NewTeamScore,
  Setting,
  NewSetting,
  Split,
  NewSplit,
} from "./schema";
