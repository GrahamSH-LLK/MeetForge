<script setup>
import { ref, computed, onMounted, inject, watch } from "vue";

const emit = defineEmits(["navigate"]);

// Inject meet context from App.vue
const meetContext = inject("meetContext");
const {
  activeMeetId,
  activeMeet: globalActiveMeet,
  refreshMeets,
} = meetContext;

const activeMeet = computed(() => globalActiveMeet.value);
const events = ref([]);
const athletes = ref([]);
const teams = ref([]);
const teamScores = ref([]);
const isLoading = ref(true);
const showNewMeetModal = ref(false);
const isImporting = ref(false);
const importError = ref(null);
const newMeetName = ref("");
const newMeetDate = ref("");
const newMeetLocation = ref("");

const hasMeet = computed(() => activeMeet.value !== null);

// Load data from database on mount and when active meet changes
onMounted(async () => {
  await loadData();
});

watch(activeMeetId, async () => {
  await loadData();
});

const loadData = async () => {
  isLoading.value = true;
  try {
    const meetId = activeMeetId.value;
    const [eventsResult, athletesResult, teamsResult, scoresResult] =
      await Promise.all([
        window.electronAPI.db.getEvents(meetId),
        window.electronAPI.db.getAthletes(meetId),
        window.electronAPI.db.getTeams(meetId),
        window.electronAPI.db.getTeamScores(meetId),
      ]);

    if (eventsResult.success) {
      events.value = eventsResult.data.map((e) => ({
        ...e,
        number: e.eventNumber,
        entries: e.entryCount || 0,
      }));
    }

    if (athletesResult.success) {
      athletes.value = athletesResult.data;
    }

    if (teamsResult.success) {
      teams.value = teamsResult.data;
    }

    if (scoresResult.success) {
      teamScores.value = scoresResult.data.map((ts, index) => ({
        ...ts,
        team: ts.teamName,
        code: ts.teamCode || "N/A",
        score: ts.totalPoints || ts.score || 0,
        place: ts.place || index + 1,
        gold: ts.gold || 0,
        silver: ts.silver || 0,
        bronze: ts.bronze || 0,
      }));
    }
  } catch (error) {
    console.error("Failed to load data:", error);
  } finally {
    isLoading.value = false;
  }
};

const stats = computed(() => [
  {
    label: "Total Events",
    value: events.value.length,
    icon: "i-lucide-calendar",
    color: "primary",
  },
  {
    label: "Athletes",
    value: athletes.value.length,
    icon: "i-lucide-users",
    color: "info",
  },
  {
    label: "Teams",
    value: teams.value.length,
    icon: "i-lucide-flag",
    color: "success",
  },
  {
    label: "Total Entries",
    value: events.value.reduce((sum, e) => sum + (e.entries || 0), 0),
    icon: "i-lucide-clipboard-list",
    color: "warning",
  },
]);

const upcomingEvents = computed(() => events.value.slice(0, 5));

const recentEvents = computed(() => events.value.slice(0, 3));

const createNewMeet = async () => {
  if (!newMeetName.value.trim()) return;

  try {
    const result = await window.electronAPI.db.createMeet({
      name: newMeetName.value.trim(),
      date: newMeetDate.value || null,
      location: newMeetLocation.value.trim() || null,
      status: "active",
    });

    if (result.success) {
      showNewMeetModal.value = false;
      newMeetName.value = "";
      newMeetDate.value = "";
      newMeetLocation.value = "";
      // Refresh global meets list
      await refreshMeets();
      await loadData();
    }
  } catch (error) {
    console.error("Failed to create meet:", error);
  }
};

const importHy3File = async () => {
  isImporting.value = true;
  importError.value = null;

  try {
    const fileResult = await window.electronAPI.openHy3File();

    if (fileResult.canceled) {
      isImporting.value = false;
      return;
    }

    const importResult = await window.electronAPI.db.importHy3(
      fileResult.filePath
    );

    if (!importResult.success) {
      importError.value = importResult.error;
      isImporting.value = false;
      return;
    }

    // Refresh global meets list
    await refreshMeets();
    await loadData();
  } catch (error) {
    importError.value = error.message || "Failed to import file";
  } finally {
    isImporting.value = false;
  }
};
</script>

<template>
  <div class="h-full flex flex-col overflow-hidden">
    <div
      v-if="!isLoading && !hasMeet"
      class="flex-1 flex items-center justify-center p-6"
    >
      <div class="text-center max-w-md">
        <div
          class="w-20 h-20 mx-auto mb-6 rounded-full bg-primary/10 flex items-center justify-center"
        >
          <UIcon name="i-lucide-trophy" class="text-primary text-4xl" />
        </div>
        <h2 class="text-2xl font-bold text-highlighted mb-2">
          Welcome to MeetForge
        </h2>
        <p class="text-muted mb-8">
          Get started by creating a new meet or importing entries from a HY3
          file.
        </p>

        <div class="flex flex-col gap-3">
          <UButton
            color="primary"
            size="lg"
            icon="i-lucide-plus"
            block
            @click="showNewMeetModal = true"
          >
            Create New Meet
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            size="lg"
            icon="i-lucide-upload"
            block
            :loading="isImporting"
            @click="importHy3File"
          >
            Import from HY3 File
          </UButton>
        </div>

        <UAlert
          v-if="importError"
          color="error"
          icon="i-lucide-alert-circle"
          class="mt-4 text-left"
          :title="importError"
          :close-button="{
            icon: 'i-lucide-x',
            color: 'error',
            variant: 'link',
          }"
          @close="importError = null"
        />
      </div>
    </div>

    <!-- Loading State -->
    <div v-else-if="isLoading" class="flex-1 flex items-center justify-center">
      <UIcon
        name="i-lucide-loader-2"
        class="text-primary text-4xl animate-spin"
      />
    </div>

    <!-- Content - Has Meet -->
    <div v-else class="flex-1 overflow-y-auto space-y-6 p-0.5">
      <!-- Stats Grid -->
      <div class="grid grid-cols-4 gap-4">
        <UCard v-for="stat in stats" :key="stat.label" class="p-4">
          <div class="flex items-center gap-4">
            <div
              class="w-12 h-12 rounded-xl flex items-center justify-center"
              :class="`bg-${stat.color}/10`"
            >
              <UIcon :name="stat.icon" :class="`text-${stat.color} text-xl`" />
            </div>
            <div>
              <p class="text-2xl font-bold text-highlighted">
                {{ stat.value }}
              </p>
              <p class="text-sm text-muted">{{ stat.label }}</p>
            </div>
          </div>
        </UCard>
      </div>

      <!-- Events Overview & Upcoming -->
      <div class="grid grid-cols-3 gap-6">
        <!-- Events Summary -->
        <UCard class="col-span-2">
          <template #header>
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-calendar" class="text-primary" />
                <span class="font-semibold text-highlighted"
                  >Events Overview</span
                >
              </div>
            </div>
          </template>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <div class="bg-elevated rounded-lg p-3 text-center">
                <p class="text-2xl font-bold text-highlighted">
                  {{ events.length }}
                </p>
                <p class="text-sm text-muted">Total Events</p>
              </div>
              <div class="bg-elevated rounded-lg p-3 text-center">
                <p class="text-2xl font-bold text-highlighted">
                  {{ events.reduce((sum, e) => sum + (e.entries || 0), 0) }}
                </p>
                <p class="text-sm text-muted">Total Entries</p>
              </div>
            </div>

            <div class="flex gap-2">
              <UButton
                color="neutral"
                variant="outline"
                icon="i-lucide-clipboard-list"
                class="flex-1"
              >
                View All Events
              </UButton>
              <UButton color="neutral" variant="outline" icon="i-lucide-users">
                View Athletes
              </UButton>
            </div>
          </div>
        </UCard>

        <!-- Upcoming Events -->
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-list" class="text-info" />
              <span class="font-semibold text-highlighted">Events</span>
            </div>
          </template>

          <div class="space-y-2">
            <div
              v-for="event in upcomingEvents"
              :key="event.id"
              class="flex items-center justify-between p-2 rounded-lg hover:bg-elevated transition-colors cursor-pointer"
            >
              <div class="flex items-center gap-3">
                <span
                  class="w-8 h-8 rounded-lg bg-elevated flex items-center justify-center text-sm font-semibold text-highlighted"
                >
                  {{ event.number }}
                </span>
                <div>
                  <p class="text-sm font-medium text-highlighted">
                    {{ event.name }}
                  </p>
                  <p class="text-xs text-muted">{{ event.gender }}</p>
                </div>
              </div>
              <UBadge color="neutral" variant="subtle" size="sm">
                {{ event.entries }} entries
              </UBadge>
            </div>
          </div>
        </UCard>
      </div>

      <!-- Team Scores & Recent Results -->
      <div class="grid grid-cols-2 gap-6">
        <!-- Team Scores -->
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-trophy" class="text-warning" />
                <span class="font-semibold text-highlighted"
                  >Team Standings</span
                >
              </div>
              <UButton size="sm" variant="ghost" color="neutral"
                >View All</UButton
              >
            </div>
          </template>

          <div class="space-y-2">
            <div
              v-for="team in teamScores.slice(0, 5)"
              :key="team.code"
              class="flex items-center justify-between p-2 rounded-lg hover:bg-elevated transition-colors"
            >
              <div class="flex items-center gap-3">
                <span
                  class="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                  :class="
                    team.place === 1
                      ? 'bg-warning/20 text-warning'
                      : team.place === 2
                        ? 'bg-neutral/20 text-muted'
                        : team.place === 3
                          ? 'bg-warning/10 text-warning/70'
                          : 'bg-elevated text-muted'
                  "
                >
                  {{ team.place }}
                </span>
                <div>
                  <p class="font-medium text-highlighted">{{ team.team }}</p>
                  <p class="text-xs text-muted">{{ team.code }}</p>
                </div>
              </div>
              <div class="text-right">
                <p class="font-bold text-highlighted">{{ team.score }}</p>
                <div class="flex gap-1 text-xs">
                  <span class="text-warning">🥇{{ team.gold }}</span>
                  <span class="text-muted">🥈{{ team.silver }}</span>
                  <span class="text-warning/70">🥉{{ team.bronze }}</span>
                </div>
              </div>
            </div>
          </div>
        </UCard>

        <!-- Recent Events -->
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-calendar" class="text-success" />
                <span class="font-semibold text-highlighted"
                  >Recent Events</span
                >
              </div>
              <UButton size="sm" variant="ghost" color="neutral"
                >View All</UButton
              >
            </div>
          </template>

          <div class="space-y-2">
            <div
              v-for="event in recentEvents"
              :key="event.id"
              class="flex items-center justify-between p-3 rounded-lg bg-elevated"
            >
              <div class="flex items-center gap-3">
                <span
                  class="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"
                >
                  <span class="font-bold text-primary">{{ event.number }}</span>
                </span>
                <div>
                  <p class="font-medium text-highlighted">
                    {{ event.name }}
                  </p>
                  <p class="text-sm text-muted">
                    {{ event.gender }} {{ event.ageGroup }}
                  </p>
                </div>
              </div>
              <UBadge variant="subtle" color="neutral">
                {{ event.entries }} entries
              </UBadge>
            </div>
          </div>
        </UCard>
      </div>
    </div>

    <!-- New Meet Modal -->
    <UModal v-model:open="showNewMeetModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <h3 class="font-semibold text-highlighted">Create New Meet</h3>
              <UButton
                icon="i-lucide-x"
                variant="ghost"
                color="neutral"
                size="xs"
                @click="showNewMeetModal = false"
              />
            </div>
          </template>

          <div class="space-y-4">
            <UFormField label="Meet Name" required>
              <UInput
                v-model="newMeetName"
                placeholder="e.g., Regional Championships 2025"
              />
            </UFormField>

            <UFormField label="Date">
              <UInput v-model="newMeetDate" type="date" />
            </UFormField>

            <UFormField label="Location">
              <UInput
                v-model="newMeetLocation"
                placeholder="e.g., Aquatic Center"
              />
            </UFormField>
          </div>

          <template #footer>
            <div class="flex justify-end gap-2">
              <UButton
                color="neutral"
                variant="outline"
                @click="showNewMeetModal = false"
              >
                Cancel
              </UButton>
              <UButton
                color="primary"
                :disabled="!newMeetName.trim()"
                @click="createNewMeet"
              >
                Create Meet
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>
  </div>
</template>
