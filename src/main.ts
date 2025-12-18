import {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  IpcMainInvokeEvent,
} from "electron";
import path from "node:path";
import fs from "node:fs";
import started from "electron-squirrel-startup";
import {
  parseHy3File,
  convertToAppFormat,
  ConvertedAppData,
} from "./lib/hy3Parser";
import { initDatabase, closeDatabase } from "./db/index";
import * as dbOps from "./db/operations";

// Declare Vite-injected constants
declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined;
declare const MAIN_WINDOW_VITE_NAME: string;

// Helper to ensure data is a plain object (POJO) for IPC serialization
const toPOJO = <T>(data: T): T => {
  if (data === null || data === undefined) return data;
  return JSON.parse(JSON.stringify(data));
};

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

// Store reference to print window
let printWindow: BrowserWindow | null = null;

// IPC Handlers for file operations
ipcMain.handle(
  "dialog:openHy3File",
  async (): Promise<{ canceled: boolean; filePath?: string }> => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      filters: [
        { name: "HY3 Files", extensions: ["hy3", "HY3"] },
        { name: "All Files", extensions: ["*"] },
      ],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    return { canceled: false, filePath: result.filePaths[0] };
  }
);

ipcMain.handle(
  "file:parseHy3",
  async (
    _event: IpcMainInvokeEvent,
    filePath: string
  ): Promise<{ success: boolean; data?: ConvertedAppData; error?: string }> => {
    try {
      const fileContent = fs.readFileSync(filePath, "utf-8");
      const parsedData = parseHy3File(fileContent);
      const appData = convertToAppFormat(parsedData);
      return { success: true, data: toPOJO(appData) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Open print preview window with HTML content
ipcMain.handle(
  "window:openPrintPreview",
  async (
    _event: IpcMainInvokeEvent,
    htmlContent: string,
    title?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      // Close existing print window if open
      if (printWindow && !printWindow.isDestroyed()) {
        printWindow.close();
      }

      printWindow = new BrowserWindow({
        width: 900,
        height: 700,
        title: title || "Print Preview",
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
        },
      });

      // Load the HTML content directly
      printWindow.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`
      );

      printWindow.on("closed", () => {
        printWindow = null;
      });

      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Save PDF file
ipcMain.handle(
  "dialog:savePDF",
  async (
    _event: IpcMainInvokeEvent,
    defaultName?: string
  ): Promise<{ canceled: boolean; filePath?: string }> => {
    const result = await dialog.showSaveDialog({
      defaultPath: defaultName || "export.pdf",
      filters: [{ name: "PDF Files", extensions: ["pdf"] }],
    });

    if (result.canceled) {
      return { canceled: true };
    }

    return { canceled: false, filePath: result.filePath };
  }
);

// Open Adjust window (separate BrowserWindow loading the adjust route)
ipcMain.handle(
  "window:openAdjust",
  async (
    _event: IpcMainInvokeEvent,
    payload: { eventId: number; eventName: string; isRelay: string }
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const adjustWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        title: `Adjust · ${payload.eventName || "Event"}`,
        webPreferences: {
          preload: path.join(__dirname, "preload.js"),
        },
      });

      const query = new URLSearchParams({
        eventId: String(payload.eventId),
        eventName: payload.eventName || "",
        isRelay: payload.isRelay || "false",
      }).toString();

      if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
        await adjustWindow.loadURL(
          `${MAIN_WINDOW_VITE_DEV_SERVER_URL}#/adjust?${query}`
        );
      } else {
        const filePath = path.join(
          __dirname,
          `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`
        );
        await adjustWindow.loadURL(`file://${filePath}#/adjust?${query}`);
      }

      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "file:savePDF",
  async (
    _event: IpcMainInvokeEvent,
    filePath: string,
    pdfData: number[]
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      // pdfData is a Uint8Array from pdfme
      const buffer = Buffer.from(pdfData);
      fs.writeFileSync(filePath, buffer);
      return { success: true };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Generic result type for database operations
interface DbResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// IPC Handlers for database operations

// Meets
ipcMain.handle("db:getMeets", async (): Promise<DbResult<dbOps.Meet[]>> => {
  try {
    const meets = await dbOps.getAllMeets();
    return { success: true, data: meets };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

ipcMain.handle(
  "db:createMeet",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewMeet
  ): Promise<DbResult<dbOps.Meet>> => {
    try {
      const meet = await dbOps.createMeet(data);
      return { success: true, data: toPOJO(meet) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Teams
ipcMain.handle(
  "db:getTeams",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<dbOps.TeamWithCounts[]>> => {
    try {
      const teams = await dbOps.getTeamsWithAthleteCount(meetId ?? null);
      return { success: true, data: toPOJO(teams) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:createTeam",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewTeam
  ): Promise<DbResult<dbOps.Team>> => {
    try {
      const team = await dbOps.createTeam(data);
      return { success: true, data: toPOJO(team) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:updateTeam",
  async (
    _event: IpcMainInvokeEvent,
    id: number,
    data: Partial<dbOps.NewTeam>
  ): Promise<DbResult<dbOps.Team | undefined>> => {
    try {
      const team = await dbOps.updateTeam(id, data);
      return { success: true, data: toPOJO(team) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Athletes
ipcMain.handle(
  "db:getAthletes",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<dbOps.AthleteWithEvents[]>> => {
    try {
      const athletes = await dbOps.getAthletesWithEvents(meetId ?? null);
      return { success: true, data: toPOJO(athletes) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:createAthlete",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewAthlete
  ): Promise<DbResult<dbOps.Athlete>> => {
    try {
      const athlete = await dbOps.createAthlete(data);
      return { success: true, data: toPOJO(athlete) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:updateAthlete",
  async (
    _event: IpcMainInvokeEvent,
    id: number,
    data: Partial<dbOps.NewAthlete>
  ): Promise<DbResult<dbOps.Athlete | undefined>> => {
    try {
      const athlete = await dbOps.updateAthlete(id, data);
      return { success: true, data: toPOJO(athlete) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:deleteAthlete",
  async (
    _event: IpcMainInvokeEvent,
    id: number
  ): Promise<DbResult<dbOps.Athlete | undefined>> => {
    try {
      const result = await dbOps.deleteAthlete(id);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Events
ipcMain.handle(
  "db:getEvents",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<dbOps.EventWithEntryCount[]>> => {
    try {
      const events = await dbOps.getEventsWithEntryCounts(meetId ?? null);
      return { success: true, data: toPOJO(events) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:createEvent",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewEvent
  ): Promise<DbResult<dbOps.Event>> => {
    try {
      const evt = await dbOps.createEvent(data);
      return { success: true, data: toPOJO(evt) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:updateEvent",
  async (
    _event: IpcMainInvokeEvent,
    id: number,
    data: Partial<dbOps.NewEvent>
  ): Promise<DbResult<dbOps.Event | undefined>> => {
    try {
      const evt = await dbOps.updateEvent(id, data);
      return { success: true, data: toPOJO(evt) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Entries
ipcMain.handle(
  "db:getEntries",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<dbOps.EntryWithDetails[]>> => {
    try {
      const entries = await dbOps.getEntriesWithDetails(meetId ?? null);
      return { success: true, data: toPOJO(entries) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getEntriesForEvent",
  async (
    _event: IpcMainInvokeEvent,
    eventId: number
  ): Promise<DbResult<dbOps.EntryWithDetails[]>> => {
    try {
      const entries = await dbOps.getEntriesForEvent(eventId);
      return { success: true, data: toPOJO(entries) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getEntriesForAthlete",
  async (
    _event: IpcMainInvokeEvent,
    athleteId: number
  ): Promise<DbResult<dbOps.EntryWithDetails[]>> => {
    try {
      const entries = await dbOps.getEntriesForAthlete(athleteId);
      return { success: true, data: toPOJO(entries) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:createEntry",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewEntry
  ): Promise<DbResult<dbOps.Entry>> => {
    try {
      const entry = await dbOps.createEntry(data);
      return { success: true, data: toPOJO(entry) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:updateEntry",
  async (
    _event: IpcMainInvokeEvent,
    id: number,
    data: Partial<dbOps.NewEntry>
  ): Promise<DbResult<dbOps.Entry | undefined>> => {
    try {
      const entry = await dbOps.updateEntry(id, data);
      return { success: true, data: toPOJO(entry) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:deleteEntry",
  async (
    _event: IpcMainInvokeEvent,
    id: number
  ): Promise<DbResult<dbOps.Entry | undefined>> => {
    try {
      const result = await dbOps.deleteEntry(id);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Relays
ipcMain.handle(
  "db:getRelays",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<dbOps.RelayWithDetails[]>> => {
    try {
      const relays = await dbOps.getRelaysWithDetails(meetId ?? null);
      return { success: true, data: toPOJO(relays) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getRelaysForEvent",
  async (
    _event: IpcMainInvokeEvent,
    eventId: number
  ): Promise<DbResult<dbOps.RelayWithDetails[]>> => {
    try {
      const relays = await dbOps.getRelaysForEvent(eventId);
      return { success: true, data: toPOJO(relays) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getRelaysForTeam",
  async (
    _event: IpcMainInvokeEvent,
    teamId: number
  ): Promise<DbResult<dbOps.RelayWithDetails[]>> => {
    try {
      const relays = await dbOps.getRelaysForTeam(teamId);
      return { success: true, data: toPOJO(relays) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getRelayWithSwimmers",
  async (
    _event: IpcMainInvokeEvent,
    relayId: number
  ): Promise<DbResult<dbOps.RelayWithSwimmers | null>> => {
    try {
      const relay = await dbOps.getRelayWithSwimmers(relayId);
      return { success: true, data: toPOJO(relay) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:createRelay",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewRelay
  ): Promise<DbResult<dbOps.Relay>> => {
    try {
      const relay = await dbOps.createRelay(data);
      return { success: true, data: toPOJO(relay) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:updateRelay",
  async (
    _event: IpcMainInvokeEvent,
    id: number,
    data: Partial<dbOps.NewRelay>
  ): Promise<DbResult<dbOps.Relay | undefined>> => {
    try {
      const relay = await dbOps.updateRelay(id, data);
      return { success: true, data: toPOJO(relay) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:deleteRelay",
  async (
    _event: IpcMainInvokeEvent,
    id: number
  ): Promise<DbResult<dbOps.Relay | undefined>> => {
    try {
      const result = await dbOps.deleteRelay(id);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Relay Entries (swimmers in relays)
ipcMain.handle(
  "db:getRelayEntries",
  async (
    _event: IpcMainInvokeEvent,
    relayId: number
  ): Promise<DbResult<dbOps.RelayEntryWithAthlete[]>> => {
    try {
      const entries = await dbOps.getRelayEntries(relayId);
      return { success: true, data: toPOJO(entries) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:createRelayEntry",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewRelayEntry
  ): Promise<DbResult<dbOps.RelayEntry>> => {
    try {
      const entry = await dbOps.createRelayEntry(data);
      return { success: true, data: toPOJO(entry) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:updateRelayEntry",
  async (
    _event: IpcMainInvokeEvent,
    id: number,
    data: Partial<dbOps.NewRelayEntry>
  ): Promise<DbResult<dbOps.RelayEntry | undefined>> => {
    try {
      const entry = await dbOps.updateRelayEntry(id, data);
      return { success: true, data: toPOJO(entry) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:deleteRelayEntry",
  async (
    _event: IpcMainInvokeEvent,
    id: number
  ): Promise<DbResult<dbOps.RelayEntry | undefined>> => {
    try {
      const result = await dbOps.deleteRelayEntry(id);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Results
ipcMain.handle(
  "db:getResults",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<dbOps.ResultWithDetails[]>> => {
    try {
      const results = await dbOps.getAllResults(meetId ?? null);
      return { success: true, data: toPOJO(results) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getResultsForEvent",
  async (
    _event: IpcMainInvokeEvent,
    eventId: number,
    round?: string
  ): Promise<DbResult<dbOps.ResultWithDetails[]>> => {
    try {
      const results = await dbOps.getResultsForEvent(eventId, round ?? null);
      return { success: true, data: toPOJO(results) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:createResult",
  async (
    _event: IpcMainInvokeEvent,
    data: dbOps.NewResult
  ): Promise<DbResult<dbOps.Result>> => {
    try {
      const result = await dbOps.createResult(data);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:updateResult",
  async (
    _event: IpcMainInvokeEvent,
    id: number,
    data: Partial<dbOps.NewResult>
  ): Promise<DbResult<dbOps.Result | undefined>> => {
    try {
      const result = await dbOps.updateResult(id, data);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:deleteResult",
  async (
    _event: IpcMainInvokeEvent,
    id: number
  ): Promise<DbResult<dbOps.Result | undefined>> => {
    try {
      const result = await dbOps.deleteResult(id);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:saveHeatResults",
  async (
    _event: IpcMainInvokeEvent,
    eventId: number,
    round: string,
    heatResults: dbOps.HeatResultInput[],
    meetId: number
  ): Promise<DbResult<dbOps.Result[]>> => {
    try {
      console.log("Saving heat results:", {
        eventId,
        round,
        heatResults,
        meetId,
      });
      const results = await dbOps.saveHeatResults(
        eventId,
        round,
        heatResults,
        meetId
      );
      return { success: true, data: toPOJO(results) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:saveRelayResults",
  async (
    _event: IpcMainInvokeEvent,
    eventId: number,
    round: string,
    relayResults: dbOps.RelayResultInput[],
    meetId: number
  ): Promise<DbResult<dbOps.Result[]>> => {
    try {
      console.log("Saving relay results:", {
        eventId,
        round,
        relayResults,
        meetId,
      });
      const results = await dbOps.saveRelayResults(
        eventId,
        round,
        relayResults,
        meetId
      );
      return { success: true, data: toPOJO(results) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getRelayResultsForEvent",
  async (
    _event: IpcMainInvokeEvent,
    eventId: number,
    round?: string | null
  ): Promise<DbResult<unknown[]>> => {
    try {
      const results = await dbOps.getRelayResultsForEvent(
        eventId,
        round ?? null
      );
      return { success: true, data: toPOJO(results) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Team Scores
ipcMain.handle(
  "db:getTeamScores",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<dbOps.TeamScoreWithTeam[]>> => {
    try {
      const scores = await dbOps.getAllTeamScores(meetId ?? null);
      return { success: true, data: toPOJO(scores) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getLiveTeamScores",
  async (
    _event: IpcMainInvokeEvent,
    meetId: number
  ): Promise<DbResult<dbOps.LiveTeamScore[]>> => {
    try {
      const scores = await dbOps.getLiveTeamScores(meetId);
      return { success: true, data: toPOJO(scores) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:calculateTeamScores",
  async (
    _event: IpcMainInvokeEvent,
    meetId: number
  ): Promise<DbResult<dbOps.TeamScore[]>> => {
    try {
      const scores = await dbOps.calculateTeamScores(meetId);
      return { success: true, data: toPOJO(scores) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Settings
ipcMain.handle(
  "db:getSetting",
  async (
    _event: IpcMainInvokeEvent,
    key: string,
    meetId?: number
  ): Promise<DbResult<string | undefined>> => {
    try {
      const value = await dbOps.getSetting(key, meetId ?? null);
      return { success: true, data: toPOJO(value) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:getAllSettings",
  async (
    _event: IpcMainInvokeEvent,
    meetId?: number
  ): Promise<DbResult<Record<string, string | null>>> => {
    try {
      const settings = await dbOps.getAllSettings(meetId ?? null);
      return { success: true, data: toPOJO(settings) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:setSetting",
  async (
    _event: IpcMainInvokeEvent,
    key: string,
    value: string,
    meetId?: number
  ): Promise<DbResult<dbOps.Setting>> => {
    try {
      const result = await dbOps.setSetting(key, value, meetId ?? null);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:setSettings",
  async (
    _event: IpcMainInvokeEvent,
    settingsObj: Record<string, string | number | boolean>,
    meetId?: number
  ): Promise<DbResult<dbOps.Setting[]>> => {
    try {
      const result = await dbOps.setSettings(settingsObj, meetId ?? null);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:deleteSetting",
  async (
    _event: IpcMainInvokeEvent,
    key: string,
    meetId?: number
  ): Promise<DbResult<dbOps.Setting | undefined>> => {
    try {
      const result = await dbOps.deleteSetting(key, meetId ?? null);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Splits
ipcMain.handle(
  "db:getSplitsForResult",
  async (
    _event: IpcMainInvokeEvent,
    resultId: number
  ): Promise<DbResult<dbOps.Split[]>> => {
    try {
      const splitsData = await dbOps.getSplitsForResult(resultId);
      return { success: true, data: toPOJO(splitsData) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:saveSplitsForResult",
  async (
    _event: IpcMainInvokeEvent,
    resultId: number,
    splitsData: Array<{
      distance: number;
      time: string;
      cumulativeTime?: string | null;
    }>,
    meetId: number
  ): Promise<DbResult<dbOps.Split[]>> => {
    try {
      const result = await dbOps.saveSplitsForResult(
        resultId,
        splitsData,
        meetId
      );
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

ipcMain.handle(
  "db:deleteSplitsForResult",
  async (
    _event: IpcMainInvokeEvent,
    resultId: number
  ): Promise<DbResult<dbOps.Split[]>> => {
    try {
      const result = await dbOps.deleteSplitsForResult(resultId);
      return { success: true, data: toPOJO(result) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Update relay heat and lane assignments
ipcMain.handle(
  "db:updateRelayHeatLane",
  async (
    _event: IpcMainInvokeEvent,
    updates: Array<{ id: number; heat: number; lane: number }>
  ): Promise<DbResult<void>> => {
    try {
      const result = await dbOps.updateRelayHeatLane(updates);
      return result;
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Batch update entry heat/lane
ipcMain.handle(
  "db:updateEntryHeatLane",
  async (
    _event: IpcMainInvokeEvent,
    updates: Array<{ id: number; heat: number; lane: number }>
  ): Promise<DbResult<{ success: boolean }>> => {
    try {
      const result = await dbOps.updateEntryHeatLane(updates);
      return { success: result.success, data: { success: result.success } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

// Import HY3 data to database
ipcMain.handle(
  "db:importHy3",
  async (
    _event: IpcMainInvokeEvent,
    filePath: string
  ): Promise<
    DbResult<{ meetId: number; entryCount: number; relayCount: number }> & {
      athleteCount?: number;
    }
  > => {
    try {
      const fileContent = fs.readFileSync(filePath, "utf-8");
      const parsedData = parseHy3File(fileContent);
      const appData = convertToAppFormat(parsedData);

      const result = await dbOps.importMeetData(
        appData.meet,
        appData.teams,
        appData.athletes,
        appData.events,
        appData.entries,
        appData.relays
      );

      // Return only serializable data (Maps/objects with complex values can't be cloned through IPC)
      return {
        success: true,
        data: {
          meetId: result.meetId,
          entryCount: result.entryCount,
          relayCount: result.relayCount,
        },
        athleteCount: appData.athletes.length,
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }
);

const createWindow = (): void => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
    );
  }

  // Open the DevTools.
  mainWindow.webContents.openDevTools();
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
  // Initialize database
  try {
    await initDatabase();
    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Failed to initialize database:", error);
  }

  createWindow();

  // Generic broadcast relay: forward messages to all other windows
  ipcMain.on(
    "app:broadcast",
    (event, data: { channel: string; payload?: unknown }) => {
      const all = BrowserWindow.getAllWindows();
      for (const w of all) {
        if (w.webContents.id !== event.sender.id) {
          w.webContents.send(data.channel, data.payload);
        }
      }
    }
  );

  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// Close database when app is quitting
app.on("before-quit", () => {
  try {
    closeDatabase();
    console.log("Database closed successfully");
  } catch (error) {
    console.error("Error closing database:", error);
  }
});
