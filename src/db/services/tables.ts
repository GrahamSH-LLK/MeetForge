import { schema } from "../index";

// Re-export schema tables for consistent imports across service modules
export const {
  meets,
  teams,
  athletes,
  events,
  entries,
  results,
  teamScores,
  relays,
  relayEntries,
  settings,
  splits,
} = schema;
