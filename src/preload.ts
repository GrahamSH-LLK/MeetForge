// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts

import { contextBridge, ipcRenderer } from "electron";

// Type definitions for IPC results
interface DbResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// Expose the API to the renderer process
contextBridge.exposeInMainWorld("electronAPI", {
  // Open Adjust window
  openAdjustWindow: (data: {
    eventId: number;
    eventName: string;
    isRelay: string;
  }): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke("window:openAdjust", data),
  // File operations
  openHy3File: (): Promise<{ canceled: boolean; filePath?: string }> =>
    ipcRenderer.invoke("dialog:openHy3File"),
  parseHy3File: (
    filePath: string
  ): Promise<{
    success: boolean;
    data?: unknown;
    error?: string;
  }> => ipcRenderer.invoke("file:parseHy3", filePath),

  // Print preview
  openPrintPreview: (
    htmlContent: string,
    title?: string
  ): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke("window:openPrintPreview", htmlContent, title),

  // PDF export
  savePDFDialog: (
    defaultName?: string
  ): Promise<{ canceled: boolean; filePath?: string }> =>
    ipcRenderer.invoke("dialog:savePDF", defaultName),
  savePDF: (
    filePath: string,
    pdfData: Uint8Array
  ): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke("file:savePDF", filePath, Array.from(pdfData)),

  // Database operations
  db: {
    // Meets
    getMeets: (): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getMeets"),
    createMeet: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createMeet", data),

    // Teams
    getTeams: (meetId?: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getTeams", meetId),
    createTeam: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createTeam", data),
    updateTeam: (id: number, data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateTeam", id, data),

    // Athletes
    getAthletes: (meetId?: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getAthletes", meetId),
    createAthlete: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createAthlete", data),
    updateAthlete: (id: number, data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateAthlete", id, data),
    deleteAthlete: (id: number): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:deleteAthlete", id),

    // Events
    getEvents: (meetId?: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getEvents", meetId),
    createEvent: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createEvent", data),
    updateEvent: (id: number, data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateEvent", id, data),

    // Entries
    getEntries: (meetId?: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getEntries", meetId),
    getEntriesForEvent: (eventId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getEntriesForEvent", eventId),
    getEntriesForAthlete: (athleteId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getEntriesForAthlete", athleteId),
    createEntry: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createEntry", data),
    updateEntry: (id: number, data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateEntry", id, data),
    deleteEntry: (id: number): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:deleteEntry", id),

    // Relays
    getRelays: (meetId?: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getRelays", meetId),
    getRelaysForEvent: (eventId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getRelaysForEvent", eventId),
    getRelaysForTeam: (teamId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getRelaysForTeam", teamId),
    getRelayWithSwimmers: (relayId: number): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:getRelayWithSwimmers", relayId),
    createRelay: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createRelay", data),
    updateRelay: (id: number, data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateRelay", id, data),
    deleteRelay: (id: number): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:deleteRelay", id),

    // Relay Entries (swimmers in relays)
    getRelayEntries: (relayId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getRelayEntries", relayId),
    createRelayEntry: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createRelayEntry", data),
    updateRelayEntry: (id: number, data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateRelayEntry", id, data),
    deleteRelayEntry: (id: number): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:deleteRelayEntry", id),

    // Results
    getResults: (meetId?: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getResults", meetId),
    getResultsForEvent: (
      eventId: number,
      round?: string
    ): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getResultsForEvent", eventId, round),
    createResult: (data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:createResult", data),
    updateResult: (id: number, data: unknown): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateResult", id, data),
    deleteResult: (id: number): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:deleteResult", id),
    saveHeatResults: (
      eventId: number,
      round: string,
      heatResults: unknown[],
      meetId: number
    ): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke(
        "db:saveHeatResults",
        eventId,
        round,
        heatResults,
        meetId
      ),
    saveRelayResults: (
      eventId: number,
      round: string,
      relayResults: unknown[],
      meetId: number
    ): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke(
        "db:saveRelayResults",
        eventId,
        round,
        relayResults,
        meetId
      ),
    // Batch updates for heat/lane assignments
    updateEntryHeatLane: (
      updates: Array<{ id: number; heat: number; lane: number }>
    ): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateEntryHeatLane", updates),
    updateRelayHeatLane: (
      updates: Array<{ id: number; heat: number; lane: number }>
    ): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:updateRelayHeatLane", updates),
    getRelayResultsForEvent: (
      eventId: number,
      round?: string
    ): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getRelayResultsForEvent", eventId, round),

    // Team Scores
    getTeamScores: (meetId?: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getTeamScores", meetId),
    getLiveTeamScores: (meetId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getLiveTeamScores", meetId),
    calculateTeamScores: (meetId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:calculateTeamScores", meetId),

    // Settings
    getSetting: (
      key: string,
      meetId?: number
    ): Promise<DbResult<string | undefined>> =>
      ipcRenderer.invoke("db:getSetting", key, meetId),
    getAllSettings: (
      meetId?: number
    ): Promise<DbResult<Record<string, string | null>>> =>
      ipcRenderer.invoke("db:getAllSettings", meetId),
    setSetting: (
      key: string,
      value: string,
      meetId?: number
    ): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:setSetting", key, value, meetId),
    setSettings: (
      settingsObj: Record<string, string | number | boolean>,
      meetId?: number
    ): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:setSettings", settingsObj, meetId),
    deleteSetting: (key: string, meetId?: number): Promise<DbResult<unknown>> =>
      ipcRenderer.invoke("db:deleteSetting", key, meetId),

    // Splits
    getSplitsForResult: (resultId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:getSplitsForResult", resultId),
    saveSplitsForResult: (
      resultId: number,
      splitsData: Array<{
        distance: number;
        time: string;
        cumulativeTime?: string | null;
      }>,
      meetId: number
    ): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke(
        "db:saveSplitsForResult",
        resultId,
        splitsData,
        meetId
      ),
    deleteSplitsForResult: (resultId: number): Promise<DbResult<unknown[]>> =>
      ipcRenderer.invoke("db:deleteSplitsForResult", resultId),

    // Import
    importHy3: (
      filePath: string
    ): Promise<
      DbResult<{ meetId: number }> & {
        athleteCount?: number;
        entryCount?: number;
        relayCount?: number;
      }
    > => ipcRenderer.invoke("db:importHy3", filePath),
  },
  // Cross-window events
  events: {
    emit: (channel: string, payload?: unknown) =>
      ipcRenderer.send("app:broadcast", { channel, payload }),
    on: (channel: string, listener: (payload: unknown) => void) => {
      const wrapped = (_event: unknown, data: unknown) => listener(data);
      ipcRenderer.on(channel, wrapped);
      return () => ipcRenderer.removeListener(channel, wrapped);
    },
    off: (channel: string, listener: (...args: any[]) => void) =>
      ipcRenderer.removeListener(channel, listener),
  },
});
