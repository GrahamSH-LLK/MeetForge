<script setup>
import {
  ref,
  computed,
  onMounted,
  watch,
  inject,
  toRaw,
  onUnmounted,
} from "vue";
import { SplitterGroup, SplitterPanel, SplitterResizeHandle } from "reka-ui";

import { titleCase } from "scule";
// Router not used for Adjust; it opens in new window via Electron
import {
  generateHeatSheetHtml,
  generateSingleEventHtml,
} from "../lib/heatSheetHtml.js";

// Inject meet context
const meetContext = inject("meetContext");
const { activeMeetId: globalActiveMeetId } = meetContext;

const events = ref([]);
const entries = ref([]);
const selectedEvent = ref(null);
const selectedHeat = ref(1);
const isLoading = ref(true);
const isSaving = ref(false);
const isExporting = ref(false);
const currentRound = ref("finals");

// Use the global meet ID
const activeMeetId = computed(() => globalActiveMeetId.value);

// Heat entries with timing data
const heatEntries = ref([]);

// Team scores from database
const teamScores = ref([]);

// Load data from database on mount and when meet changes
let disposeEntriesUpdated = null;

onMounted(async () => {
  await loadData();
  // Refresh when Adjust window broadcasts entries updates
  try {
    disposeEntriesUpdated = window.electronAPI?.events?.on(
      "entries-updated",
      async (payload) => {
        console.log("Received entries-updated event:", payload);
        const p = payload || {};
        const matchesEvent =
          !!p.eventId &&
          selectedEvent.value &&
          p.eventId === selectedEvent.value.id;
        const matchesMeet = !!p.meetId && p.meetId === activeMeetId.value;
        if (matchesEvent || matchesMeet) {
          console.log("reloading data");
          // Reload events/entries so UI reflects latest heat/lane assignments
          await loadData();
          await loadHeatEntries(p.eventId);
        }
      }
    );
  } catch (e) {
    // ignore if events API unavailable
  }
});

onUnmounted(() => {
  if (disposeEntriesUpdated) {
    disposeEntriesUpdated();
    disposeEntriesUpdated = null;
  }
});

watch(globalActiveMeetId, async () => {
  await loadData();
});

const loadData = async () => {
  isLoading.value = true;
  try {
    const meetId = activeMeetId.value;
    const [eventsResult, entriesResult] = await Promise.all([
      window.electronAPI.db.getEvents(meetId),
      window.electronAPI.db.getEntries(meetId),
    ]);

    // Load team scores if we have a meet
    if (meetId) {
      await loadTeamScores();
    }

    if (eventsResult.success) {
      events.value = eventsResult.data.map((e) => ({
        ...e,
        number: e.number || e.eventNumber,
        entries: e.entryCount || 0,
      }));
      // Select first event by default
      if (events.value.length > 0 && !selectedEvent.value) {
        selectedEvent.value = events.value[0];
      }
    }

    if (entriesResult.success) {
      entries.value = entriesResult.data;
    }
  } catch (error) {
    console.error("Failed to load data:", error);
  } finally {
    isLoading.value = false;
  }
};

// Load team scores
const loadTeamScores = async () => {
  if (!activeMeetId.value) return;
  try {
    const result = await window.electronAPI.db.getLiveTeamScores(
      activeMeetId.value
    );
    if (result.success) {
      teamScores.value = result.data;
    }
  } catch (error) {
    console.error("Failed to load team scores:", error);
  }
};

// Open adjust window
const openAdjustWindow = async () => {
  if (!selectedEvent.value) {
    console.warn("No event selected");
    return;
  }

  const isRelay = selectedEvent.value.name?.toLowerCase().includes("relay");
  try {
    await window.electronAPI.openAdjustWindow({
      eventId: selectedEvent.value.id,
      eventName: selectedEvent.value.name,
      isRelay: isRelay ? "true" : "false",
    });
  } catch (e) {
    console.error("Failed to open Adjust window:", e);
  }
};

// Watch for event changes and load heat entries
watch(selectedEvent, async (newEvent) => {
  if (newEvent) {
    await loadHeatEntries(newEvent.id);
  }
});

// Watch for round changes and reload heat entries
watch(currentRound, async () => {
  if (selectedEvent.value) {
    await loadHeatEntries(selectedEvent.value.id);
  }
});

const loadHeatEntries = async (eventId) => {
  try {
    // Check if this is a relay event
    const isRelay = selectedEvent.value?.name?.toLowerCase().includes("relay");

    let entriesResult;

    if (isRelay) {
      // Load relay entries for relay events
      entriesResult = await window.electronAPI.db.getRelaysForEvent(eventId);
    } else {
      // Load individual entries for non-relay events
      entriesResult = await window.electronAPI.db.getEntriesForEvent(eventId);
    }

    const resultsResult = await window.electronAPI.db.getResultsForEvent(
      eventId,
      currentRound.value
    );

    if (entriesResult.success) {
      // Create a map of existing results by entry/relay ID
      const resultsMap = {};
      if (resultsResult.success) {
        resultsResult.data.forEach((r) => {
          resultsMap[r.entryId || r.relayId] = r;
        });
      }

      // Transform entries/relays into heat format with lanes, merge existing results
      heatEntries.value = entriesResult.data.map((entry, index) => {
        const existingResult = resultsMap[entry.id];
        // Use entry's stored heat/lane, then result's, then calculate defaults
        const heat =
          entry.heat || existingResult?.heat || Math.floor(index / 8) + 1;
        const lane = entry.lane || existingResult?.lane || (index % 8) + 1;

        // For relays, use team name; for individuals, construct athlete name
        const athleteName = isRelay
          ? `${entry.teamCode || entry.teamName} ${entry.relayTeam || ""}`
          : `${entry.firstName} ${entry.lastName}`;

        return {
          ...entry,
          entryId: entry.id,
          relayId: isRelay ? entry.id : null,
          lane: lane,
          heat: heat,
          athleteName: athleteName,
          prelimTime: entry.seedTime || "",
          finalTime: existingResult?.finalTime || "",
          reactionTime: existingResult?.reactionTime || "",
          backupTime1: existingResult?.backupTime1 || "",
          backupTime2: existingResult?.backupTime2 || "",
          touchpadTime: existingResult?.touchpadTime || "",
          course: existingResult?.course || "",
          timeCode: existingResult?.timeCode || "",
          dq: existingResult?.dq === 1 || false,
          dqCode: existingResult?.dqCode || "",
          place: existingResult?.place || null,
          heatPlace: existingResult?.heatPlace || null,
          points: existingResult?.points || null,
          resultId: existingResult?.id || null,
          splits: existingResult?.splits || [],
        };
      });
    }
  } catch (error) {
    console.error("Failed to load heat entries:", error);
  }
};

const currentHeatEntries = computed(() => {
  return heatEntries.value
    .filter((e) => e.heat === selectedHeat.value)
    .sort((a, b) => a.lane - b.lane);
});

const totalHeats = computed(() => {
  if (heatEntries.value.length === 0) return 1;
  return Math.max(...heatEntries.value.map((e) => e.heat));
});

const eventOptions = computed(() =>
  events.value.map((e) => ({
    label: `${e.number} - ${e.name}`,
    value: e,
    number: e.number,
    gender: e.gender,
  }))
);

const roundOptions = [
  { label: "Prelims", value: "prelims" },
  { label: "Finals", value: "finals" },
];

const columns = [
  { accessorKey: "lane", header: "Lane" },
  { accessorKey: "competitor", header: "Competitor#" },
  { accessorKey: "athleteName", header: "Athlete Name" },
  { accessorKey: "age", header: "Age" },
  { accessorKey: "team", header: "Team" },
  { accessorKey: "prelimTime", header: "Prelim Time" },
  { accessorKey: "reactionTime", header: "React" },
  { accessorKey: "finalTime", header: "Finals Time" },
  { accessorKey: "dq", header: "DQ" },
  { accessorKey: "dqCode", header: "DQcode" },
  { accessorKey: "hpl", header: "HPL" },
  { accessorKey: "place", header: "PL" },
  { accessorKey: "points", header: "Pts" },
];

const eventListColumns = [
  { accessorKey: "number", header: "Evt #" },
  { accessorKey: "round", header: "Rnd" },
  { accessorKey: "status", header: "Status" },
  { accessorKey: "name", header: "Event Name" },
  { accessorKey: "entries", header: "Entries" },
];

const teamScoreColumns = [
  { accessorKey: "rank", header: "Rank" },
  { accessorKey: "gender", header: "Gender" },
  { accessorKey: "score", header: "Score" },
  { accessorKey: "team", header: "Team" },
];

// Splits data from current heat entries
const splitsData = computed(() => {
  // Get event distance to determine split intervals
  const eventDistance = selectedEvent.value?.distance
    ? parseInt(selectedEvent.value.distance)
    : 200;

  // Determine split distances based on event distance
  const splitDistances = [];
  for (let d = 50; d <= eventDistance; d += 50) {
    splitDistances.push(d);
  }

  return currentHeatEntries.value
    .map((entry) => {
      const splitObj = { lane: entry.lane };

      // Map splits from entry data
      if (entry.splits && entry.splits.length > 0) {
        for (const split of entry.splits) {
          splitObj[`split${split.distance}`] = split.time || "-";
        }
      }

      // Fill in missing splits with "-"
      for (const dist of splitDistances) {
        if (!splitObj[`split${dist}`]) {
          splitObj[`split${dist}`] = "-";
        }
      }

      return splitObj;
    })
    .sort((a, b) => a.lane - b.lane);
});

// Dynamic split columns based on event distance
const dynamicSplitColumns = computed(() => {
  const eventDistance = selectedEvent.value?.distance
    ? parseInt(selectedEvent.value.distance)
    : 200;

  const cols = [{ accessorKey: "lane", header: "Ln" }];
  for (let d = 50; d <= eventDistance && d <= 400; d += 50) {
    cols.push({ accessorKey: `split${d}`, header: `${d}` });
  }
  return cols;
});

// Events formatted for table
const eventsTableData = computed(() => {
  return events.value.map((e) => ({
    ...e,
    round: currentRound.value === "finals" ? "F" : "P",
  }));
});

// Event status options
const statusColors = {
  unseeded: "neutral",
  seeded: "info",
  inProgress: "warning",
  scored: "success",
  done: "success",
};

// Scoring functions
const calculatePlaces = async () => {
  // Calculate places for ALL entries in the event (not just current heat)
  const allEventEntries = [...heatEntries.value];

  // Reset places for all entries first
  allEventEntries.forEach((entry) => {
    entry.place = null;
    entry.points = null;
    entry.heatPlace = null;
  });

  const sorted = allEventEntries
    .filter((e) => e.finalTime && !e.dq)
    .sort((a, b) => {
      const timeA = parseTime(a.finalTime);
      const timeB = parseTime(b.finalTime);
      return timeA - timeB;
    });

  // Assign overall places and points
  sorted.forEach((entry, index) => {
    const mainEntry = allEventEntries.find((e) => e.entryId === entry.entryId);
    const isRelay = selectedEvent.value.name?.toLowerCase().includes("relay");
    if (mainEntry) {
      mainEntry.place = index + 1;
      mainEntry.points = isRelay
        ? getPointsRelay(index + 1)
        : getPoints(index + 1);
    }
  });

  // Calculate heat places for each heat
  const heats = [...new Set(allEventEntries.map((e) => e.heat))];
  heats.forEach((heatNum) => {
    const heatEntriesSorted = allEventEntries
      .filter((e) => e.heat === heatNum && e.finalTime && !e.dq)
      .sort((a, b) => parseTime(a.finalTime) - parseTime(b.finalTime));

    heatEntriesSorted.forEach((entry, index) => {
      const mainEntry = allEventEntries.find(
        (e) => e.entryId === entry.entryId
      );
      if (mainEntry) {
        mainEntry.heatPlace = index + 1;
      }
    });
  });

  // Update the main array
  heatEntries.value = [...allEventEntries];

  // Auto-save after scoring
  await saveResults();
};

const saveResults = async () => {
  console.log(
    "Saving results for event:",
    selectedEvent.value,
    activeMeetId.value
  );
  if (!selectedEvent.value || !activeMeetId.value) return;

  isSaving.value = true;
  try {
    // Prepare results data for saving
    const resultsToSave = heatEntries.value
      .filter((e) => e.finalTime || e.dq) // Only save entries with times or DQs
      .map((entry) => ({
        entryId: entry.entryId || entry.id,
        athleteId: entry.athleteId,
        heat: entry.heat,
        lane: entry.lane,
        place: entry.place,
        heatPlace: entry.heatPlace,
        finalTime: entry.finalTime,
        reactionTime: entry.reactionTime,
        backupTime1: entry.backupTime1 || null,
        backupTime2: entry.backupTime2 || null,
        touchpadTime: entry.touchpadTime || null,
        course: entry.course || null,
        timeCode: entry.timeCode || null,
        points: entry.points,
        dq: entry.dq,
        dqCode: entry.dqCode,
        splits: (entry.splits || []).map((split) => ({
          distance: split.distance,
          time: split.time,
        })),
      }));
    console.log(
      selectedEvent.value.id,
      currentRound.value,
      resultsToSave,
      activeMeetId.value
    );
    const result = await window.electronAPI.db.saveHeatResults(
      selectedEvent.value.id + "",
      currentRound.value + "",
      resultsToSave,
      activeMeetId.value + ""
    );

    if (result.success) {
      // Update event status
      await window.electronAPI.db.updateEvent(selectedEvent.value.id, {
        status: "scored",
      });

      // Refresh team scores
      await loadTeamScores();

      // Update event in local list
      const eventIndex = events.value.findIndex(
        (e) => e.id === selectedEvent.value.id
      );
      if (eventIndex !== -1) {
        events.value[eventIndex].status = "scored";
      }
    }
  } catch (error) {
    console.error("Failed to save results:", error);
  } finally {
    isSaving.value = false;
  }
};

const normalizeTime = (timeStr) => {
  // normalize time string to min:sec.decimal format. accept seconds, otherwise return ''
  if (timeStr === null || timeStr === undefined) return "";
  let timeSeconds = null;
  if (timeStr.includes(":")) {
    const parts = timeStr.split(":");
    if (parts.length === 2) {
        if (parts[1] > 59) return "";

      timeSeconds = parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
    }
  } else {
    timeSeconds = parseFloat(timeStr);
    
  }
  if (!timeSeconds || isNaN(timeSeconds)) {
    return "";
  }
  return `${Math.floor(timeSeconds / 60)}:${(timeSeconds % 60).toFixed(2).padStart(5, '0')}`;
};

const parseTime = (timeStr) => {
  if (!timeStr) return Infinity;
  const parts = timeStr.split(":");
  if (parts.length === 2) {
    return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
  }
  return parseFloat(timeStr);
};

const getPoints = (place) => {
  const pointsTable = [6, 4, 3, 2, 1];
  return pointsTable[place - 1] || 0;
};

const getPointsRelay = (place) => {
  const pointsTable = [8, 4, 2];
  return pointsTable[place - 1] || 0;
};

const formatTime = (time) => {
  if (!time) return "";
  return time;
};

// Actions
const prevEvent = () => {
  const currentIndex = events.value.findIndex(
    (e) => e.id === selectedEvent.value?.id
  );
  if (currentIndex > 0) {
    selectedEvent.value = events.value[currentIndex - 1];
    selectedHeat.value = 1;
  }
};

const nextEvent = () => {
  const currentIndex = events.value.findIndex(
    (e) => e.id === selectedEvent.value?.id
  );
  if (currentIndex < events.value.length - 1) {
    selectedEvent.value = events.value[currentIndex + 1];
    selectedHeat.value = 1;
  }
};

const prevHeat = () => {
  if (selectedHeat.value > 1) {
    selectedHeat.value--;
  }
};

const nextHeat = () => {
  if (selectedHeat.value < totalHeats.value) {
    selectedHeat.value++;
  }
};

// Update entry time
const updateEntryTime = (entry, field, value) => {
  const index = heatEntries.value.findIndex((e) => e.entryId === entry.entryId);
  if (index !== -1) {
    heatEntries.value[index][field] = value;
  }
};

// Toggle DQ status
const toggleDQ = (entry) => {
  const index = heatEntries.value.findIndex((e) => e.entryId === entry.entryId);
  if (index !== -1) {
    heatEntries.value[index].dq = !heatEntries.value[index].dq;
  }
};

// Export heat sheet - opens print preview window
const exportHeatSheet = async (exportAll = false) => {
  console.log("Exporting heat sheet, all events:", exportAll);
  isExporting.value = true;
  try {
    // Get meet info
    const meet = { name: "Swim Meet" }; // Could be enhanced to get actual meet name
    let htmlContent;
    let title;

    if (exportAll) {
      // Export all events - build eventsWithHeats array
      const eventsWithHeats = [];

      for (const event of events.value) {
        // Get entries for this event
        const eventEntries = entries.value.filter(
          (e) => e.eventId === event.id
        );

        // Transform entries with lane/heat assignments
        const transformedEntries = eventEntries.map((entry, index) => ({
          ...entry,
          lane: entry.lane || (index % 8) + 1,
          heat: entry.heat || Math.floor(index / 8) + 1,
          athleteName:
            entry.athleteName ||
            `${entry.firstName || ""} ${entry.lastName || ""}`.trim(),
          team: entry.teamCode || entry.team || "",
          seedTime: entry.seedTime || "",
          age: entry.age || "",
        }));

        // Group entries by heat
        const heats = [];
        const heatNumbers = [
          ...new Set(transformedEntries.map((e) => e.heat)),
        ].sort((a, b) => a - b);

        for (const heatNum of heatNumbers) {
          const heatData = transformedEntries.filter((e) => e.heat === heatNum);
          heats.push(heatData);
        }

        // Ensure at least one empty heat if no entries
        if (heats.length === 0) heats.push([]);

        eventsWithHeats.push({
          event: {
            number: event.number || event.eventNumber,
            name: event.name || `Event ${event.number}`,
            gender: event.gender || "Open",
          },
          heats,
        });
      }

      htmlContent = generateHeatSheetHtml(meet, eventsWithHeats);
      title = "Heat Sheets - All Events";
    } else if (selectedEvent.value) {
      // Export current event - group heatEntries by heat
      const heats = [];
      const heatNumbers = [
        ...new Set(heatEntries.value.map((e) => e.heat || 1)),
      ].sort((a, b) => a - b);

      for (const heatNum of heatNumbers) {
        const heatData = heatEntries.value.filter(
          (e) => (e.heat || 1) === heatNum
        );
        heats.push(heatData);
      }

      // Ensure at least one empty heat if no entries
      if (heats.length === 0) heats.push([]);

      const event = {
        number: selectedEvent.value.number || selectedEvent.value.eventNumber,
        name: selectedEvent.value.name || `Event ${selectedEvent.value.number}`,
        gender: selectedEvent.value.gender || "Open",
      };

      htmlContent = generateSingleEventHtml(meet, event, heats);
      title = `Heat Sheet - Event ${event.number}`;
    } else {
      console.error("No event selected");
      return;
    }

    // Open print preview window
    await window.electronAPI.openPrintPreview(htmlContent, title);
    console.log("Print preview opened");
  } catch (error) {
    console.error("Failed to export heat sheet:", error);
  } finally {
    isExporting.value = false;
  }
};
</script>

<template>
  <div class=" h-full flex flex-col gap-2 overflow-hidden">
    <!-- Compact Toolbar -->
    <div
      class="flex items-center justify-between bg-elevated rounded-lg px-3 py-1.5 shadow-sm"
    >
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-1.5">
          <UButton
            icon="i-lucide-chevron-left"
            variant="ghost"
            color="neutral"
            size="xs"
            square
            @click="prevEvent"
            :disabled="events.findIndex((e) => e.id === selectedEvent?.id) <= 0"
          />
          <div class="text-center min-w-48">
            <p class="text-sm font-semibold text-highlighted leading-tight">
              Event {{ selectedEvent?.number }} · {{ selectedEvent?.name }}
            </p>
          </div>
          <UButton
            icon="i-lucide-chevron-right"
            variant="ghost"
            color="neutral"
            size="xs"
            square
            @click="nextEvent"
            :disabled="
              events.findIndex((e) => e.id === selectedEvent?.id) >=
              events.length - 1
            "
          />
        </div>
        <div class="h-4 w-px bg-muted/30"></div>
        <div class="flex items-center gap-1.5">
          <UButton
            icon="i-lucide-chevron-left"
            variant="soft"
            color="primary"
            size="xs"
            square
            @click="prevHeat"
            :disabled="selectedHeat <= 1"
          />
          <span
            class="text-xs font-medium px-2 py-0.5 bg-primary/10 rounded text-primary"
          >
            Heat {{ selectedHeat }}/{{ totalHeats }}
          </span>
          <UButton
            icon="i-lucide-chevron-right"
            variant="soft"
            color="primary"
            size="xs"
            square
            @click="nextHeat"
            :disabled="selectedHeat >= totalHeats"
          />
        </div>
        <USelect
          v-model="currentRound"
          :items="roundOptions"
          value-key="value"
          size="xs"
          class="w-24"
        />
      </div>
      <div class="flex items-center gap-1.5">
        <UDropdownMenu
          :items="[
            [
              {
                label: 'Print Current Event',
                icon: 'i-lucide-file',
                onClick: () => exportHeatSheet(false),
              },
              {
                label: 'Print All Events',
                icon: 'i-lucide-files',
                onClick: () => exportHeatSheet(true),
              },
            ],
          ]"
        >
          <UButton
            icon="i-lucide-printer"
            variant="ghost"
            color="neutral"
            size="xs"
            :loading="isExporting"
          />
        </UDropdownMenu>
        <UButton
          icon="i-lucide-save"
          color="primary"
          size="xs"
          :loading="isSaving"
          @click="saveResults"
        >
          Save
        </UButton>
      </div>
    </div>

    <!-- Main Content - Two Column Layout -->
    <div class="flex-1 flex gap-2 min-h-0 overflow-hidden">
      <!-- Left Column: Event List + Results -->
      <SplitterGroup
        class="flex-1 flex flex-col gap-2 min-w-0"
        direction="vertical"
      >
        <!-- Compact Event List -->
        <SplitterPanel
          class="bg-elevated rounded-lg shadow-sm !overflow-y-auto"
          :min-size="12"
        >
          <div
            class="flex items-center justify-between px-3 py-1.5 border-b border-muted/20 sticky top-0 bg-elevated z-10 h-8"
          >
            <span
              class="text-xs font-semibold text-muted uppercase tracking-wide"
              >Events</span
            >
            <UBadge color="info" variant="subtle" size="xs">{{
              events.length
            }}</UBadge>
          </div>
          <div class="">
            <table class="w-full text-xs">
              <thead class="bg-muted/80 backdrop-blur-md sticky top-8">
                <tr class="text-left text-muted">
                  <th class="px-2 py-1 w-12">#</th>
                  <th class="px-2 py-1 w-12">Rnd</th>
                  <th class="px-2 py-1 w-20">Status</th>
                  <th class="px-2 py-1">Event Name</th>
                  <th class="px-2 py-1 w-12 text-right">Ent</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="event in eventsTableData"
                  :key="event.id"
                  @click="
                    selectedEvent = event;
                    selectedHeat = 1;
                  "
                  class="cursor-pointer hover:bg-primary/5 transition-colors"
                  :class="{ 'bg-primary/10': selectedEvent?.id === event.id }"
                >
                  <td class="px-2 py-1 font-mono font-medium">
                    {{ event.number }}
                  </td>
                  <td class="px-2 py-1">{{ event.round }}</td>
                  <td class="px-2 py-1">
                    <span
                      class="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium"
                      :class="{
                        'bg-green-500/10 text-green-600':
                          event.status === 'scored' || event.status === 'done',
                        'bg-yellow-500/10 text-yellow-600':
                          event.status === 'inProgress',
                        'bg-blue-500/10 text-blue-600':
                          event.status === 'seeded',
                        'bg-gray-500/10 text-gray-500':
                          !event.status || event.status === 'unseeded',
                      }"
                    >
                      {{ titleCase(event.status) || "Unseeded" }}
                    </span>
                  </td>
                  <td class="px-2 py-1 truncate max-w-xs">{{ event.name }}</td>
                  <td class="px-2 py-1 font-mono text-right">
                    {{ event.entries }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </SplitterPanel>
        <SplitterResizeHandle
          id="splitter-group-1-resize-handle-1"
          class="w-full h-2"
        />

        <!-- Results Table -->
        <SplitterPanel
          class="flex-1 bg-elevated rounded-lg shadow-sm overflow-hidden flex flex-col min-h-0"
        >
          <div class="flex-1 overflow-auto">
            <table class="w-full text-xs">
              <thead class="bg-muted/80 backdrop-blur-md sticky top-0 z-10">
                <tr class="text-left text-muted">
                  <th class="px-2 py-1.5 w-10">Ln</th>
                  <th class="px-2 py-1.5">Athlete</th>
                  <th class="px-2 py-1.5 w-10">Age</th>
                  <th class="px-2 py-1.5 w-20">Team</th>
                  <th class="px-2 py-1.5 w-16">Seed</th>
                  <th class="px-2 py-1.5 w-24">Time</th>
                  <th class="px-2 py-1.5 w-8">DQ</th>
                  <th class="px-2 py-1.5 w-12">Code</th>
                  <th class="px-2 py-1.5 w-8">HPL</th>
                  <th class="px-2 py-1.5 w-8">PL</th>
                  <th class="px-2 py-1.5 w-8">Pts</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="entry in currentHeatEntries"
                  :key="entry.entryId"
                  class="border-b border-muted/10 hover:bg-primary/5 transition-colors"
                >
                  <td class="px-2 py-1">
                    <span
                      class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary font-bold text-xs"
                    >
                      {{ entry.lane }}
                    </span>
                  </td>
                  <td class="px-2 py-1">
                    <span class="font-medium text-highlighted">{{
                      entry.athleteName
                    }}</span>
                  </td>
                  <td class="px-2 py-1 text-center text-muted">
                    {{ entry.age || "-" }}
                  </td>
                  <td class="px-2 py-1 truncate text-muted">
                    {{ entry.teamName }}
                  </td>
                  <td class="px-2 py-1 font-mono text-muted">
                    {{ formatTime(entry.prelimTime) }}
                  </td>
                  <td class="px-2 py-1">
                    <UInput
                      size="xs"
                      v-model="entry.finalTime"
                      type="text"
                      class="px-1 py-0.5 text-xs font-mono text-center rounded border border-muted/20 focus:border-primary focus:outline-none"
                      :ui="{
                        base:
                          entry.finalTime && !entry.dq
                            ? 'bg-green-50 border-green-300'
                            : '',
                      }"
                      placeholder="0:00.00"
                      @change="entry.finalTime = normalizeTime(entry.finalTime)"
                    />
                  </td>
                  <td class="px-2 py-1 text-center">
                    <UCheckbox
                    size="xs"
                      :checked="entry.dq"
                      @change="toggleDQ(entry)"
                    />
                  </td>
                  <td class="px-2 py-1">
                    <UInput
                      v-model="entry.dqCode"
                      type="text"
                      :disabled="!entry.dq"
                      class="py-0.5"
                      size="xs"
                    />
                  </td>
                  <td class="px-2 py-1 font-mono text-center text-muted">
                    {{ entry.heatPlace || "-" }}
                  </td>
                  <td class="px-2 py-1 text-center">
                    <span
                      v-if="entry.place"
                      class="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold"
                      :class="{
                        'bg-yellow-400 text-yellow-900': entry.place === 1,
                        'bg-gray-300 text-gray-700': entry.place === 2,
                        'bg-amber-600 text-white': entry.place === 3,
                        'bg-muted/20 text-muted': entry.place > 3,
                      }"
                    >
                      {{ entry.place }}
                    </span>
                    <span v-else class="text-muted">-</span>
                  </td>
                  <td
                    class="px-2 py-1 font-mono text-center font-medium text-primary"
                  >
                    {{ entry.points || "-" }}
                  </td>
                </tr>
                <tr v-if="currentHeatEntries.length === 0">
                  <td colspan="12" class="px-4 py-8 text-center text-muted">
                    No entries in this heat
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </SplitterPanel>

        <!-- Compact Action Bar -->
        <div class="bg-elevated rounded-lg shadow-sm px-3 py-1.5 flex-shrink-0">
          <div class="flex items-center justify-between gap-2">
            <div class="flex gap-1">
              <UButton variant="ghost" color="neutral" size="xs">
                <span class="text-[10px] text-muted mr-1">F7</span>Session
              </UButton>
              <UButton variant="ghost" color="neutral" size="xs">
                <span class="text-[10px] text-muted mr-1">F9</span>Splits
              </UButton>
              <UButton
                variant="ghost"
                color="neutral"
                size="xs"
                @click="openAdjustWindow"
              >
                <span class="text-[10px] text-muted mr-1">F8</span>Adjust
              </UButton>
            </div>
            <div class="flex gap-1">
              <UButton variant="ghost" color="neutral" size="xs">
                <span class="text-[10px] text-muted mr-1">F3</span>Get Times
              </UButton>
              <UButton
                variant="solid"
                color="primary"
                size="xs"
                @click="calculatePlaces"
              >
                <span class="text-[10px] opacity-70 mr-1">⌘S</span>Score
              </UButton>
              <UButton variant="ghost" color="neutral" size="xs"
                >Re-Score</UButton
              >
            </div>
          </div>
        </div>
      </SplitterGroup>

      <!-- Right Column: Team Scores + Splits -->
      <div class="w-56 flex-shrink-0 flex flex-col gap-2">
        <!-- Team Scores -->
        <div
          class="bg-elevated rounded-lg shadow-sm overflow-hidden flex-1 min-h-0 flex flex-col"
        >
          <div
            class="px-3 py-1.5 border-b border-muted/20 flex items-center justify-between"
          >
            <span
              class="text-xs font-semibold text-muted uppercase tracking-wide"
              >Team Scores</span
            >
            <span class="text-[10px] text-muted"
              >thru E{{ selectedEvent?.number }}</span
            >
          </div>
          <div class="flex-1 overflow-auto">
            <table class="w-full text-xs">
              <thead class="bg-muted/5 sticky top-0">
                <tr class="text-left text-muted">
                  <th class="px-2 py-1 w-6">#</th>
                  <th class="px-2 py-1">Team</th>
                  <th class="px-2 py-1 w-12 text-right">Pts</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(score, index) in teamScores"
                  :key="score.team"
                  class="border-b border-muted/10"
                >
                  <td class="px-2 py-1 font-mono text-muted">
                    {{ index + 1 }}
                  </td>
                  <td class="px-2 py-1 truncate font-medium">
                    {{ score.team }}
                  </td>
                  <td
                    class="px-2 py-1 font-mono text-right font-semibold text-primary"
                  >
                    {{ score.score }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Splits Panel -->
        <div
          class="bg-elevated rounded-lg shadow-sm overflow-hidden flex-1 min-h-0 flex flex-col"
        >
          <div class="px-3 py-1.5 border-b border-muted/20">
            <span
              class="text-xs font-semibold text-muted uppercase tracking-wide"
              >Splits</span
            >
          </div>
          <div class="flex-1 overflow-auto">
            <table class="w-full text-xs">
              <thead class="bg-muted/5 sticky top-0">
                <tr class="text-left text-muted">
                  <th
                    v-for="col in dynamicSplitColumns"
                    :key="col.accessorKey"
                    class="px-2 py-1"
                    :class="col.accessorKey === 'lane' ? 'w-6' : 'text-right'"
                  >
                    {{ col.header }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="split in splitsData"
                  :key="split.lane"
                  class="border-b border-muted/10"
                >
                  <td
                    v-for="col in dynamicSplitColumns"
                    :key="col.accessorKey"
                    class="px-2 py-1 font-mono"
                    :class="
                      col.accessorKey === 'lane'
                        ? 'font-medium text-primary'
                        : 'text-right text-muted'
                    "
                  >
                    {{ split[col.accessorKey] || "-" }}
                  </td>
                </tr>
                <tr v-if="splitsData.length === 0">
                  <td
                    :colspan="dynamicSplitColumns.length"
                    class="px-2 py-4 text-center text-muted"
                  >
                    No splits data
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
