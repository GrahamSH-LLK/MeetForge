<script setup>
import { ref, computed, onMounted, inject, watch } from "vue";

// Inject meet context
const meetContext = inject("meetContext");
const { activeMeetId } = meetContext;

const activeTab = ref("event");
const events = ref([]);
const results = ref([]);
const teamScores = ref([]);
const selectedEvent = ref(null);
const isLoading = ref(true);

// Load data from database on mount and when meet changes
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
    const [eventsResult, resultsResult, scoresResult] = await Promise.all([
      window.electronAPI.db.getEvents(meetId),
      window.electronAPI.db.getResults(meetId),
      window.electronAPI.db.getTeamScores(meetId),
    ]);

    if (eventsResult.success) {
      events.value = eventsResult.data.map((e) => ({
        ...e,
        number: e.eventNumber,
      }));
      // Select first event by default
      if (events.value.length > 0 && !selectedEvent.value) {
        selectedEvent.value = events.value[0];
      }
    }

    if (resultsResult.success) {
      results.value = resultsResult.data;
    }

    if (scoresResult.success) {
      teamScores.value = scoresResult.data.map((ts, index) => ({
        ...ts,
        team: ts.teamName,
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

const eventOptions = computed(() =>
  events.value.map((e) => ({
    label: `Event ${e.number}: ${e.name} (${e.gender || "Open"})`,
    value: e.id,
  }))
);

const tabs = [
  { label: "Event Results", value: "event", icon: "i-lucide-trophy" },
  { label: "Team Scores", value: "team", icon: "i-lucide-flag" },
];

const resultColumns = [
  { accessorKey: "place", header: "Place" },
  { accessorKey: "athleteName", header: "Athlete" },
  { accessorKey: "teamName", header: "Team" },
  { accessorKey: "points", header: "Points" },
];

const teamColumns = [
  { accessorKey: "place", header: "Place" },
  { accessorKey: "team", header: "Team" },
  { accessorKey: "gold", header: "🥇" },
  { accessorKey: "silver", header: "🥈" },
  { accessorKey: "bronze", header: "🥉" },
  { accessorKey: "score", header: "Total Points" },
];

const getPlaceColor = (place) => {
  if (place === 1) return "warning";
  if (place === 2) return "neutral";
  if (place === 3) return "warning";
  return "neutral";
};

const getPlaceIcon = (place) => {
  if (place === 1) return "🥇";
  if (place === 2) return "🥈";
  if (place === 3) return "🥉";
  return "";
};
</script>

<template>
  <div class="space-y-6">
    <!-- Toolbar -->
    <div class="flex items-center justify-between">
      <UTabs v-model="activeTab" :items="tabs" />
      <div class="flex gap-2">
        <UButton icon="i-lucide-download" variant="outline" color="neutral">
          Export Results
        </UButton>
        <UButton icon="i-lucide-printer" variant="outline" color="neutral">
          Print
        </UButton>
      </div>
    </div>

    <!-- Event Results Tab -->
    <template v-if="activeTab === 'event'">
      <!-- Event Selector -->
      <UCard>
        <div class="flex items-center gap-4">
          <USelectMenu
            v-model="selectedEvent"
            :items="eventOptions"
            value-key="value"
            class="w-96"
          >
            <template #leading>
              <UIcon name="i-lucide-trophy" class="text-muted" />
            </template>
          </USelectMenu>
          <div class="flex-1" />
          <UBadge color="success" variant="subtle" size="lg">
            <UIcon name="i-lucide-check-circle" class="mr-1" />
            Official Results
          </UBadge>
        </div>
      </UCard>

      <!-- Results Table -->
      <UCard :ui="{ body: 'p-0' }">
        <template #header>
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-semibold text-highlighted">
                Event {{ selectedEvent?.number }}: {{ selectedEvent?.name }}
              </h3>
              <p class="text-sm text-muted">
                {{ selectedEvent?.gender }} {{ selectedEvent?.ageGroup }}
              </p>
            </div>
          </div>
        </template>

        <UTable :data="results" :columns="resultColumns">
          <template #place-cell="{ row }">
            <div class="flex items-center gap-2">
              <span v-if="row.original.place <= 3" class="text-lg">{{
                getPlaceIcon(row.original.place)
              }}</span>
              <UBadge
                v-else
                :color="getPlaceColor(row.original.place)"
                variant="subtle"
                class="w-8 justify-center"
              >
                {{ row.original.place }}
              </UBadge>
            </div>
          </template>
          <template #athleteName-cell="{ row }">
            <span class="font-medium text-highlighted">{{
              row.original.athleteName
            }}</span>
          </template>
          <template #teamName-cell="{ row }">
            <UBadge variant="subtle" color="neutral">
              {{ row.original.teamName }}
            </UBadge>
          </template>
          <template #points-cell="{ row }">
            <UBadge color="primary" variant="subtle">
              {{ row.original.points }} pts
            </UBadge>
          </template>
        </UTable>
      </UCard>

      <!-- Quick Stats -->
      <div class="grid grid-cols-3 gap-4" v-if="results.length >= 3">
        <UCard>
          <div class="text-center">
            <p class="text-4xl mb-2">🥇</p>
            <p class="font-bold text-highlighted">
              {{ results[0]?.athleteName }}
            </p>
            <p class="text-sm text-muted">{{ results[0]?.teamName }}</p>
            <UBadge color="primary" variant="subtle" class="mt-2">
              {{ results[0]?.points }} pts
            </UBadge>
          </div>
        </UCard>
        <UCard>
          <div class="text-center">
            <p class="text-4xl mb-2">🥈</p>
            <p class="font-bold text-highlighted">
              {{ results[1]?.athleteName }}
            </p>
            <p class="text-sm text-muted">{{ results[1]?.teamName }}</p>
            <UBadge color="neutral" variant="subtle" class="mt-2">
              {{ results[1]?.points }} pts
            </UBadge>
          </div>
        </UCard>
        <UCard>
          <div class="text-center">
            <p class="text-4xl mb-2">🥉</p>
            <p class="font-bold text-highlighted">
              {{ results[2]?.athleteName }}
            </p>
            <p class="text-sm text-muted">{{ results[2]?.teamName }}</p>
            <UBadge color="warning" variant="subtle" class="mt-2">
              {{ results[2]?.points }} pts
            </UBadge>
          </div>
        </UCard>
      </div>
    </template>

    <!-- Team Scores Tab -->
    <template v-else>
      <UCard :ui="{ body: 'p-0' }">
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="font-semibold text-highlighted">Team Standings</h3>
            <UBadge variant="subtle" color="neutral">
              {{ events.length }} events
            </UBadge>
          </div>
        </template>

        <UTable :data="teamScores" :columns="teamColumns">
          <template #place-cell="{ row }">
            <div class="flex items-center gap-2">
              <span v-if="row.original.place <= 3" class="text-lg">{{
                getPlaceIcon(row.original.place)
              }}</span>
              <span v-else class="font-bold text-highlighted">{{
                row.original.place
              }}</span>
            </div>
          </template>
          <template #team-cell="{ row }">
            <div class="flex items-center gap-2">
              <UAvatar :text="row.original.code" size="xs" />
              <span class="font-medium text-highlighted">{{
                row.original.team
              }}</span>
            </div>
          </template>
          <template #gold-cell="{ row }">
            <span class="font-bold">{{ row.original.gold }}</span>
          </template>
          <template #silver-cell="{ row }">
            <span class="font-bold">{{ row.original.silver }}</span>
          </template>
          <template #bronze-cell="{ row }">
            <span class="font-bold">{{ row.original.bronze }}</span>
          </template>
          <template #score-cell="{ row }">
            <UBadge
              :color="row.original.place === 1 ? 'primary' : 'neutral'"
              :variant="row.original.place === 1 ? 'solid' : 'subtle'"
              size="lg"
            >
              {{ row.original.score }}
            </UBadge>
          </template>
        </UTable>
      </UCard>

      <!-- Team Score Chart Placeholder -->
      <UCard>
        <template #header>
          <h3 class="font-semibold text-highlighted">Score Progression</h3>
        </template>
        <div class="space-y-3">
          <div v-for="team in teamScores" :key="team.code" class="space-y-1">
            <div class="flex items-center justify-between text-sm">
              <span class="font-medium">{{ team.team }}</span>
              <span class="text-muted">{{ team.score }} pts</span>
            </div>
            <UProgress
              :model-value="(team.score / teamScores[0].score) * 100"
              :color="team.place === 1 ? 'primary' : 'neutral'"
            />
          </div>
        </div>
      </UCard>
    </template>
  </div>
</template>
