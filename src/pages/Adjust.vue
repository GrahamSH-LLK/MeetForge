<script setup>
import { ref, computed, onMounted, inject, watch, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";

const route = useRoute();
const router = useRouter();
const meetContext = inject("meetContext");

const eventId = ref(null);
const eventName = ref("");
const isRelay = ref(false);

const heatEntries = ref([]);
const selectedHeat = ref(1); // no longer used for grid view, kept for Save navigation compatibility
const isLoading = ref(true);
const draggedEntry = ref(null);
const hasLoaded = ref(false);
const isAutoSaving = ref(false);
const saveMessage = ref("All changes saved");
let saveTimer = null;

// Settings
const laneCount = ref(8);
const filterQuery = ref("");
const manualMaxHeats = ref(0);
const allAthletes = ref([]);
const teams = ref([]);
const selectedTeamId = ref("all");
const showEligibleOnly = ref(false);
const eventDetail = ref(null);

// Track last-saved state to compute minimal diffs
const lastSavedMap = ref(new Map()); // id -> { heat, lane }

const snapshotMap = () => {
  const map = new Map();
  for (const e of heatEntries.value) {
    map.set(e.id, { heat: e.heat, lane: e.lane });
  }
  lastSavedMap.value = map;
};

// Notify other windows/panels that entries changed
const broadcastEntriesUpdated = () => {
  try {
    window.electronAPI?.events?.emit("entries-updated", {
      eventId: eventId.value,
      isRelay: isRelay.value,
      meetId: meetContext?.activeMeetId?.value || null,
    });
  } catch (e) {
    // Best-effort notify; ignore errors
  }
};

onMounted(async () => {
  // Read query params
  const q = route.query;
  eventId.value = q.eventId ? parseInt(q.eventId) : null;
  eventName.value = q.eventName || "";
  isRelay.value = q.isRelay === "true";

  if (eventId.value) {
    await loadHeatEntries();
  }
  await loadLaneSettings();
  await loadSidebarData();
});

const loadLaneSettings = async () => {
  try {
    const meetId = meetContext?.activeMeetId?.value;
    if (!meetId) return;
    const res = await window.electronAPI.db.getAllSettings(meetId);
    if (res?.success && res.data?.laneCount) {
      laneCount.value = parseInt(res.data.laneCount, 10) || 8;
    }
  } catch (e) {
    console.warn("Failed to load lane settings, defaulting to 8", e);
  }
};

const loadSidebarData = async () => {
  try {
    const meetId = meetContext?.activeMeetId?.value;
    if (!meetId) return;
    const [athRes, teamRes, evRes] = await Promise.all([
      window.electronAPI.db.getAthletes(meetId),
      window.electronAPI.db.getTeams(meetId),
      window.electronAPI.db.getEvents(meetId),
    ]);
    console.log("hi");
    if (athRes?.success) {
      allAthletes.value = athRes.data.map((a) => ({
        ...a,
        displayName: `${a.firstName || ""} ${a.lastName || ""}`.trim(),
      }));
    }
    if (teamRes?.success) {
      teams.value = teamRes.data;
    }
    if (evRes?.success && eventId.value) {
      eventDetail.value =
        evRes.data.find((e) => e.id === eventId.value) || null;
    }
  } catch (e) {
    console.warn("Failed loading sidebar data", e);
  }
};

const loadHeatEntries = async () => {
  isLoading.value = true;
  try {
    let entriesResult;
    if (isRelay.value) {
      entriesResult = await window.electronAPI.db.getRelaysForEvent(
        eventId.value
      );
    } else {
      entriesResult = await window.electronAPI.db.getEntriesForEvent(
        eventId.value
      );
    }

    if (entriesResult.success) {
      heatEntries.value = entriesResult.data.map((entry, index) => ({
        ...entry,
        entryId: entry.id,
        relayId: isRelay.value ? entry.id : null,
        lane: Number.isInteger(entry.lane) ? entry.lane : null,
        heat: Number.isInteger(entry.heat) ? entry.heat : null,
        athleteName: isRelay.value
          ? `${entry.teamCode || entry.teamName} ${entry.relayTeam || ""}`
          : `${entry.firstName} ${entry.lastName}`,
      }));

      // Initialize last-saved snapshot after initial load
      snapshotMap();
      hasLoaded.value = true;
    }
  } catch (err) {
    console.error("Failed to load heat entries:", err);
  } finally {
    isLoading.value = false;
  }
};

// Debounced auto-save of lane/heat changes
const queueAutoSave = () => {
  if (!hasLoaded.value) return; // don't autosave during first load
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const updates = [];
    for (const e of heatEntries.value) {
      const prev = lastSavedMap.value.get(e.id) || {};
      if (prev.heat !== e.heat || prev.lane !== e.lane) {
        updates.push({ id: e.id, heat: e.heat, lane: e.lane });
      }
    }
    if (updates.length === 0) return;

    try {
      isAutoSaving.value = true;
      saveMessage.value = "Saving…";
      const result = isRelay.value
        ? await window.electronAPI.db.updateRelayHeatLane(updates)
        : await window.electronAPI.db.updateEntryHeatLane(updates);
      if (!result.success) throw new Error(result.error || "Update failed");
      // Update snapshot with just-saved changes
      for (const u of updates) {
        lastSavedMap.value.set(u.id, { heat: u.heat, lane: u.lane });
      }
      saveMessage.value = "All changes saved";
      // Let main window know entries changed
      broadcastEntriesUpdated();
    } catch (err) {
      console.error("Auto-save failed:", err);
      saveMessage.value = "Save failed";
    } finally {
      isAutoSaving.value = false;
    }
  }, 500);
};

// Deep-watch lane/heat changes for autosave
watch(
  heatEntries,
  () => {
    queueAutoSave();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  if (saveTimer) clearTimeout(saveTimer);
});

// Heats, lanes and availability
const totalHeats = computed(() => {
  const maxAssigned = heatEntries.value.length
    ? Math.max(...heatEntries.value.map((e) => e.heat || 1))
    : 1;
  const needed = Math.ceil(heatEntries.value.length / laneCount.value) || 1;
  return Math.max(maxAssigned, needed, manualMaxHeats.value || 0, 1);
});

const heatOptions = computed(() =>
  Array.from({ length: totalHeats.value }, (_, i) => ({
    label: `Heat ${i + 1}`,
    value: i + 1,
  }))
);

const gridHeats = computed(() =>
  Array.from({ length: totalHeats.value }, (_, i) => i + 1)
);

const assignedEntries = computed(() =>
  heatEntries.value.filter(
    (e) =>
      Number.isInteger(e.heat) &&
      e.heat > 0 &&
      Number.isInteger(e.lane) &&
      e.lane > 0
  )
);

// Sidebar items: all team members (or teams for relays), filterable
const sidebarItems = computed(() => {
  const q = filterQuery.value.trim().toLowerCase();
  if (!isRelay.value) {
    let list = allAthletes.value;
    if (selectedTeamId.value !== "all") {
      list = list.filter((a) => a.teamId === selectedTeamId.value);
    }
    if (showEligibleOnly.value && eventDetail.value) {
      const evGender = (eventDetail.value.gender || "").toLowerCase();
      list = list.filter((a) => {
        const g = (a.gender || "").toLowerCase();
        if (evGender && evGender !== "open" && g && g !== evGender)
          return false;
        return true;
      });
    }
    if (q) {
      list = list.filter((a) => {
        const name = (a.displayName || "").toLowerCase();
        const team = (a.teamName || a.team || "").toLowerCase();
        return name.includes(q) || team.includes(q);
      });
    }
    return list.map((a) => ({ kind: "athlete", athlete: a }));
  } else {
    let list = teams.value;
    if (q) {
      list = list.filter((t) => {
        const name = (t.name || "").toLowerCase();
        const code = (t.code || "").toLowerCase();
        return name.includes(q) || code.includes(q);
      });
    }
    return list.map((t) => ({ kind: "team", team: t }));
  }
});

// Build a quick lookup for grid cells
const cellMap = computed(() => {
  const map = new Map();
  for (const e of assignedEntries.value) {
    map.set(`${e.heat}-${e.lane}`, e);
  }
  return map;
});

const addHeat = () => {
  manualMaxHeats.value = totalHeats.value + 1;
};

// Drag and drop
const handleDragStart = (entry) => {
  draggedEntry.value = entry;
};
const handleDragOver = (e) => {
  e.preventDefault();
};
const highlightedCell = ref(null);
const handleDragEnterCell = (h, ln) => {
  highlightedCell.value = `${h}-${ln}`;
};
const handleDragLeaveCell = () => {
  highlightedCell.value = null;
};

const handleDrop = (e, targetLane, targetHeat) => {
  e.preventDefault();
  highlightedCell.value = null;
  if (!draggedEntry.value) return;
  const targetKey = `${targetHeat}-${targetLane}`;
  const occupant = cellMap.value.get(targetKey);
  const meetId = meetContext?.activeMeetId?.value;

  // Existing grid entry drag
  if (draggedEntry.value.id) {
    const idx = heatEntries.value.findIndex(
      (x) => x.id === draggedEntry.value.id
    );
    if (idx === -1) return;
    if (occupant && occupant.id !== draggedEntry.value.id) {
      const occIdx = heatEntries.value.findIndex((x) => x.id === occupant.id);
      const prevHeat = heatEntries.value[idx].heat;
      const prevLane = heatEntries.value[idx].lane;
      heatEntries.value[idx].lane = targetLane;
      heatEntries.value[idx].heat = targetHeat;
      heatEntries.value[occIdx].lane = prevLane || 0;
      heatEntries.value[occIdx].heat = prevHeat || 0;
    } else {
      heatEntries.value[idx].lane = targetLane;
      heatEntries.value[idx].heat = targetHeat;
    }
    draggedEntry.value = null;
    queueAutoSave();
    return;
  }

  // Sidebar drag: create/move entries or relays
  if (!meetId) return;
  if (draggedEntry.value.kind === "athlete" && !isRelay.value) {
    const a = draggedEntry.value.athlete;
    const existing = heatEntries.value.find((e) => e.athleteId === a.id);
    if (existing) {
      existing.heat = targetHeat;
      existing.lane = targetLane;
      draggedEntry.value = null;
      queueAutoSave();
      return;
    }
    (async () => {
      const res = await window.electronAPI.db.createEntry({
        athleteId: a.id,
        eventId: eventId.value,
        seedTime: null,
        heat: targetHeat,
        lane: targetLane,
        meetId,
      });
      if (res?.success && res.data) {
        const newRow = res.data;
        const newEntry = {
          ...newRow,
          id: newRow.id,
          entryId: newRow.id,
          athleteId: a.id,
          teamId: a.teamId,
          teamName: a.teamName || a.team,
          teamCode: a.teamCode,
          firstName: a.firstName,
          lastName: a.lastName,
          athleteName: a.displayName,
          lane: targetLane,
          heat: targetHeat,
        };
        heatEntries.value.push(newEntry);
        snapshotMap();
        broadcastEntriesUpdated();
      }
      draggedEntry.value = null;
    })();
    return;
  }

  if (draggedEntry.value.kind === "team" && isRelay.value) {
    const t = draggedEntry.value.team;
    const teamRelays = heatEntries.value.filter((e) => e.teamId === t.id);
    const nextLetter = String.fromCharCode(65 + teamRelays.length);
    const reuse = teamRelays.find((r) => !r.heat || !r.lane);
    if (reuse) {
      reuse.heat = targetHeat;
      reuse.lane = targetLane;
      draggedEntry.value = null;
      queueAutoSave();
      return;
    }
    (async () => {
      const res = await window.electronAPI.db.createRelay({
        teamId: t.id,
        eventId: eventId.value,
        relayTeam: nextLetter,
        seedTime: null,
        heat: targetHeat,
        lane: targetLane,
        meetId,
      });
      if (res?.success && res.data) {
        const r = res.data;
        const newRelay = {
          ...r,
          id: r.id,
          relayId: r.id,
          teamId: t.id,
          teamName: t.name,
          teamCode: t.code,
          athleteName: `${t.code || t.name} ${nextLetter}`,
          lane: targetLane,
          heat: targetHeat,
        };
        heatEntries.value.push(newRelay);
        snapshotMap();
        broadcastEntriesUpdated();
      }
      draggedEntry.value = null;
    })();
  }
};
const handleDragEnd = () => {
  draggedEntry.value = null;
};

// Unassign by dropping into the available list
const handleDropToAvailable = (e) => {
  e.preventDefault();
  if (!draggedEntry.value) return;
  if (draggedEntry.value.id) {
    const idx = heatEntries.value.findIndex(
      (x) => x.id === draggedEntry.value.id
    );
    if (idx === -1) return;
    heatEntries.value[idx].lane = null;
    heatEntries.value[idx].heat = null;
    draggedEntry.value = null;
    queueAutoSave();
  } else {
    draggedEntry.value = null;
  }
};

// Helper to fetch cell occupant
const getCell = (h, ln) => {
  return cellMap.value.get(`${h}-${ln}`);
};

// Quick actions
const moveEntryUp = (entry) => {
  if (entry.lane <= 1) return;
  const other = heatEntries.value.find(
    (e) => e.heat === entry.heat && e.lane === entry.lane - 1
  );
  if (other) other.lane = entry.lane;
  entry.lane -= 1;
  queueAutoSave();
};
const moveEntryDown = (entry) => {
  if (entry.lane >= laneCount.value) return;
  const other = heatEntries.value.find(
    (e) => e.heat === entry.heat && e.lane === entry.lane + 1
  );
  if (other) other.lane = entry.lane;
  entry.lane += 1;
  queueAutoSave();
};
const moveEntryToHeat = (entry, newHeat) => {
  if (newHeat < 1 || newHeat > totalHeats.value) return;
  const other = heatEntries.value.find(
    (e) => e.heat === newHeat && e.lane === entry.lane
  );
  if (other) {
    const temp = entry.heat;
    entry.heat = newHeat;
    other.heat = temp;
  } else {
    entry.heat = newHeat;
  }
  queueAutoSave();
};

// Save
const isSaving = ref(false);
const saveChanges = async () => {
  try {
    isSaving.value = true;
    const updates = heatEntries.value.map((e) => ({
      id: e.id,
      heat: e.heat,
      lane: e.lane,
    }));
    let result;
    if (isRelay.value) {
      result = await window.electronAPI.db.updateRelayHeatLane(updates);
    } else {
      result = await window.electronAPI.db.updateEntryHeatLane(updates);
    }
    if (!result.success) throw new Error(result.error || "Update failed");
    snapshotMap();
    broadcastEntriesUpdated();
    router.push("/run");
  } catch (err) {
    console.error("Failed to save changes:", err);
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <div class="h-screen flex flex-col bg-default">
    <!-- Content -->
    <div class="flex-1 overflow-auto p-3">
      <div v-if="isLoading" class="flex items-center justify-center h-full">
        <UBadge color="primary" variant="soft">Loading entries…</UBadge>
      </div>

      <div v-else class="grid grid-cols-12 gap-4">
        <!-- Heats x Lanes Grid -->
        <UCard class="col-span-8">
          <template #header>
            <div class="flex items-center justify-between">
              <div class="text-sm font-medium">Heats and Lanes</div>
              <div class="flex items-center gap-2">
                <div class="text-xs text-muted">
                  {{ assignedEntries.length }} assigned
                </div>
                <UButton
                  size="xs"
                  variant="soft"
                  icon="i-lucide-plus"
                  @click="addHeat"
                >
                  Add Heat
                </UButton>
              </div>
            </div>
          </template>

          <div class="space-y-3">
            <div
              v-for="h in gridHeats"
              :key="h"
              class="border-muted rounded overflow-hidden"
            >
              <div class="px-2 py-1 text-xs font-semibold bg-muted/30">
                Heat {{ h }}
              </div>
              <div class="divide-y divide-muted/20">
                <div
                  v-for="ln in laneCount"
                  :key="`${h}-${ln}`"
                  class="flex items-center px-2 py-1 text-sm"
                >
                  <div class="w-10 shrink-0 text-muted">Ln {{ ln }}</div>
                  <div
                    class="flex-1 rounded border border-dashed border-muted/40 bg-muted/10 px-2 py-1 min-h-[34px]"
                    @dragover="handleDragOver"
                    @dragenter="handleDragEnterCell(h, ln)"
                    @dragleave="handleDragLeaveCell"
                    :class="{
                      'bg-primary/10 border-primary':
                        highlightedCell === `${h}-${ln}`,
                    }"
                    @drop="(e) => handleDrop(e, ln, h)"
                  >
                    <div
                      v-if="getCell(h, ln)"
                      draggable="true"
                      @dragstart="() => handleDragStart(getCell(h, ln))"
                      @dragend="handleDragEnd"
                      class="bg-default border border-muted/30 rounded px-2 py-1 cursor-move hover:shadow-sm transition"
                    >
                      <div class="flex items-center gap-2">
                        <span class="truncate">{{
                          getCell(h, ln).athleteName
                        }}</span>
                        <span class="text-[11px] text-muted truncate">{{
                          getCell(h, ln).teamCode || getCell(h, ln).teamName
                        }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </UCard>

        <!-- Sidebar: Filtered Team Members / Teams -->
        <UCard class="col-span-4">
          <template #header>
            <div class="flex items-center justify-between gap-2">
              <div class="text-sm font-medium">
                {{ isRelay ? "Teams" : "Athletes" }}
              </div>
              <div class="flex items-center gap-2">
                <USelect
                  v-if="!isRelay"
                  v-model="selectedTeamId"
                  :items="[
                    { label: 'All Teams', value: 'all' },
                    ...teams.map((t) => ({ label: t.name, value: t.id })),
                  ]"
                  size="xs"
                  class="w-40"
                />
                <UCheckbox
                  v-if="!isRelay"
                  v-model="showEligibleOnly"
                  label="Eligible"
                  size="xs"
                />
                <UInput
                  v-model="filterQuery"
                  placeholder="Filter by name/team"
                  size="xs"
                  class="w-40"
                />
              </div>
            </div>
          </template>
          <div
            class="rounded border border-dashed border-muted/40 bg-muted/10 p-2 min-h-[420px] overflow-auto"
            @dragover="handleDragOver"
            @drop="handleDropToAvailable"
          >
            <div
              v-for="item in sidebarItems"
              :key="isRelay ? item.team.id : item.athlete.id"
              class="bg-default border border-muted/30 rounded p-2 cursor-move hover:shadow-sm transition mb-2"
              draggable="true"
              @dragstart="() => handleDragStart(item)"
              @dragend="handleDragEnd"
            >
              <div class="text-sm font-medium truncate" v-if="!isRelay">
                {{ item.athlete.displayName }}
              </div>
              <div class="text-[11px] text-muted truncate" v-if="!isRelay">
                {{ item.athlete.teamName || item.athlete.team }}
              </div>
              <div class="text-sm font-medium truncate" v-else>
                {{ item.team.code || item.team.name }}
              </div>
            </div>
            <div
              v-if="sidebarItems.length === 0"
              class="text-xs text-muted text-center py-8"
            >
              No matches
            </div>
          </div>
        </UCard>
      </div>
    </div>
  </div>
</template>
