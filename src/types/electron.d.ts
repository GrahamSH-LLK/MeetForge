// Type declarations for Electron IPC API

interface DbResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

interface Meet {
  id: number;
  name: string;
  facilityName: string | null;
  startDate: string | null;
  endDate: string | null;
  course: string | null;
  createdAt: string;
}

interface Team {
  id: number;
  meetId: number;
  code: string;
  name: string;
  shortName: string | null;
  lsc: string | null;
  athleteCount?: number;
}

interface Athlete {
  id: number;
  meetId: number;
  teamId: number | null;
  firstName: string;
  lastName: string;
  preferredFirstName: string | null;
  gender: string | null;
  age: number | null;
  usasId: string | null;
  mmId: string | null;
  team?: string;
  events?: string[];
}

interface Event {
  id: number;
  meetId: number;
  eventNumber: number;
  name: string;
  gender: string | null;
  ageGroup: string | null;
  entryCount?: number;
}

interface Result {
  id: number;
  entryId: number;
  place: number | null;
  points: number | null;
  athleteName?: string;
  eventName?: string;
  teamName?: string;
}

interface TeamScore {
  id: number;
  meetId: number;
  teamId: number;
  totalPoints: number;
  teamName?: string;
}

interface Entry {
  id: number;
  athleteId: number;
  eventId: number;
  seedTime: string | null;
  meetId: number;
  firstName?: string;
  lastName?: string;
  gender?: string;
  age?: number;
  teamName?: string;
  teamCode?: string;
  eventNumber?: number;
  eventName?: string;
  eventGender?: string;
}

interface Relay {
  id: number;
  teamId: number;
  eventId: number;
  relayTeam: string | null;
  seedTime: string | null;
  meetId: number;
  teamName?: string;
  teamCode?: string;
  eventNumber?: number;
  eventName?: string;
  eventGender?: string;
}

interface RelayEntry {
  id: number;
  relayId: number;
  athleteId: number;
  leg: number | null;
  meetId: number;
  firstName?: string;
  lastName?: string;
  gender?: string;
  age?: number;
}

interface RelayWithSwimmers extends Relay {
  swimmers: RelayEntry[];
}

interface DatabaseAPI {
  getMeets: () => Promise<DbResult<Meet[]>>;
  createMeet: (data: Partial<Meet>) => Promise<DbResult<Meet>>;
  getTeams: (meetId?: number) => Promise<DbResult<Team[]>>;
  createTeam: (data: Partial<Team>) => Promise<DbResult<Team>>;
  getAthletes: (meetId?: number) => Promise<DbResult<Athlete[]>>;
  createAthlete: (data: Partial<Athlete>) => Promise<DbResult<Athlete>>;
  updateAthlete: (
    id: number,
    data: Partial<Athlete>
  ) => Promise<DbResult<Athlete>>;
  deleteAthlete: (id: number) => Promise<DbResult<boolean>>;
  getEvents: (meetId?: number) => Promise<DbResult<Event[]>>;
  createEvent: (data: Partial<Event>) => Promise<DbResult<Event>>;
  updateEvent: (id: number, data: Partial<Event>) => Promise<DbResult<Event>>;

  // Entries
  getEntries: (meetId?: number) => Promise<DbResult<Entry[]>>;
  getEntriesForEvent: (eventId: number) => Promise<DbResult<Entry[]>>;
  getEntriesForAthlete: (athleteId: number) => Promise<DbResult<Entry[]>>;
  createEntry: (data: Partial<Entry>) => Promise<DbResult<Entry>>;
  updateEntry: (id: number, data: Partial<Entry>) => Promise<DbResult<Entry>>;
  deleteEntry: (id: number) => Promise<DbResult<boolean>>;

  // Relays
  getRelays: (meetId?: number) => Promise<DbResult<Relay[]>>;
  getRelaysForEvent: (eventId: number) => Promise<DbResult<Relay[]>>;
  getRelaysForTeam: (teamId: number) => Promise<DbResult<Relay[]>>;
  getRelayWithSwimmers: (
    relayId: number
  ) => Promise<DbResult<RelayWithSwimmers>>;
  createRelay: (data: Partial<Relay>) => Promise<DbResult<Relay>>;
  updateRelay: (id: number, data: Partial<Relay>) => Promise<DbResult<Relay>>;
  deleteRelay: (id: number) => Promise<DbResult<boolean>>;

  // Relay Entries
  getRelayEntries: (relayId: number) => Promise<DbResult<RelayEntry[]>>;
  createRelayEntry: (
    data: Partial<RelayEntry>
  ) => Promise<DbResult<RelayEntry>>;
  updateRelayEntry: (
    id: number,
    data: Partial<RelayEntry>
  ) => Promise<DbResult<RelayEntry>>;
  deleteRelayEntry: (id: number) => Promise<DbResult<boolean>>;

  getResults: (meetId?: number) => Promise<DbResult<Result[]>>;
  getTeamScores: (meetId?: number) => Promise<DbResult<TeamScore[]>>;
  importHy3: (
    filePath: string
  ) => Promise<DbResult<{ meetId: number }> & { athleteCount?: number }>;
}

interface ElectronAPI {
  openHy3File: () => Promise<{ canceled: boolean; filePath?: string }>;
  parseHy3File: (filePath: string) => Promise<{
    success: boolean;
    data?: {
      meet: {
        name: string;
        facilityName: string;
        startDate: string;
        endDate: string;
        course: string;
      } | null;
      teams: Array<{
        id: number;
        code: string;
        name: string;
        shortName: string;
        lsc: string;
        athletes: number;
        entries: number;
      }>;
      athletes: Array<{
        id: number;
        mmId: string;
        name: string;
        firstName: string;
        lastName: string;
        team: string;
        teamCode: string;
        age: number | null;
        gender: string;
        events: string[];
        usasId: string;
      }>;
      events: Array<{
        id: number;
        number: number;
        name: string;
        gender: string;
        ageGroup: string;
        entries: number;
        status: string;
      }>;
    };
    error?: string;
  }>;
  db: DatabaseAPI;
  events: {
    emit: (channel: string, payload?: unknown) => void;
    on: (channel: string, listener: (payload: unknown) => void) => () => void; // returns disposer
    off: (channel: string, listener: (...args: any[]) => void) => void;
  };
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
