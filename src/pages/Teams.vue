<script setup>
import { ref, computed, onMounted, inject, watch } from "vue";

// Inject meet context
const meetContext = inject("meetContext");
const { activeMeetId } = meetContext;

const teams = ref([]);
const athletes = ref([]);
const teamScores = ref([]);
const search = ref("");
const selectedTeam = ref(null);
const isLoading = ref(true);
const isSaving = ref(false);
const showAddModal = ref(false);
const showEditModal = ref(false);

// Form data
const teamForm = ref({
  code: "",
  name: "",
  shortName: "",
  lsc: "",
  coach: "",
});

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
    const [teamsResult, athletesResult, scoresResult] = await Promise.all([
      window.electronAPI.db.getTeams(meetId),
      window.electronAPI.db.getAthletes(meetId),
      window.electronAPI.db.getTeamScores(meetId),
    ]);

    if (teamsResult.success) {
      teams.value = teamsResult.data.map((t) => ({
        ...t,
        athletes: t.athleteCount || 0,
        entries: t.entryCount || 0,
        coach: t.coach || "N/A",
      }));
    }

    if (athletesResult.success) {
      athletes.value = athletesResult.data.map((a) => ({
        ...a,
        name: `${a.firstName} ${a.lastName}`,
        events: a.events || [],
      }));
    }

    if (scoresResult.success) {
      teamScores.value = scoresResult.data;
    }
  } catch (error) {
    console.error("Failed to load data:", error);
  } finally {
    isLoading.value = false;
  }
};

const resetForm = () => {
  teamForm.value = {
    code: "",
    name: "",
    shortName: "",
    lsc: "",
    coach: "",
  };
};

const openAddModal = () => {
  resetForm();
  showAddModal.value = true;
};

const openEditModal = (team) => {
  selectedTeam.value = team;
  teamForm.value = {
    code: team.code || "",
    name: team.name || "",
    shortName: team.shortName || "",
    lsc: team.lsc || "",
    coach: team.coach === "N/A" ? "" : team.coach || "",
  };
  showEditModal.value = true;
};

const createTeam = async () => {
  if (!teamForm.value.code.trim() || !teamForm.value.name.trim()) return;

  isSaving.value = true;
  try {
    const result = await window.electronAPI.db.createTeam({
      code: teamForm.value.code.trim().toUpperCase(),
      name: teamForm.value.name.trim(),
      shortName: teamForm.value.shortName.trim() || null,
      lsc: teamForm.value.lsc.trim() || null,
      coach: teamForm.value.coach.trim() || null,
      meetId: activeMeetId.value,
    });

    if (result.success) {
      showAddModal.value = false;
      await loadData();
    }
  } catch (error) {
    console.error("Failed to create team:", error);
  } finally {
    isSaving.value = false;
  }
};

const updateTeam = async () => {
  if (!selectedTeam.value) return;

  isSaving.value = true;
  try {
    const result = await window.electronAPI.db.updateTeam(
      selectedTeam.value.id,
      {
        code: teamForm.value.code.trim().toUpperCase(),
        name: teamForm.value.name.trim(),
        shortName: teamForm.value.shortName.trim() || null,
        lsc: teamForm.value.lsc.trim() || null,
        coach: teamForm.value.coach.trim() || null,
      }
    );

    if (result.success) {
      showEditModal.value = false;
      await loadData();
      // Update selected team if it was edited
      if (selectedTeam.value) {
        const updatedTeam = teams.value.find(
          (t) => t.id === selectedTeam.value.id
        );
        if (updatedTeam) selectedTeam.value = updatedTeam;
      }
    }
  } catch (error) {
    console.error("Failed to update team:", error);
  } finally {
    isSaving.value = false;
  }
};

const filteredTeams = computed(() => {
  return teams.value.filter(
    (team) =>
      team.name.toLowerCase().includes(search.value.toLowerCase()) ||
      team.code.toLowerCase().includes(search.value.toLowerCase())
  );
});

const columns = [
  { accessorKey: "code", header: "Code" },
  { accessorKey: "name", header: "Team Name" },
  { accessorKey: "coach", header: "Coach" },
  { accessorKey: "athletes", header: "Athletes" },
  { accessorKey: "entries", header: "Entries" },
  { accessorKey: "score", header: "Points" },
  { accessorKey: "actions", header: "" },
];

const teamsWithScores = computed(() => {
  return filteredTeams.value.map((team) => {
    const scoreData = teamScores.value.find((ts) => ts.teamId === team.id);
    return {
      ...team,
      score: scoreData?.score || scoreData?.totalPoints || 0,
      place: scoreData?.place || "-",
      gold: scoreData?.gold || 0,
      silver: scoreData?.silver || 0,
      bronze: scoreData?.bronze || 0,
    };
  });
});

const teamAthletes = computed(() => {
  if (!selectedTeam.value) return [];
  return athletes.value.filter((a) => a.teamId === selectedTeam.value.id);
});

const getInitials = (name) => {
  if (!name || name === "N/A") return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("");
};
</script>

<template>
  <div class="space-y-6">
    <!-- Toolbar -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-4">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Search teams..."
          class="w-64"
        />
        <div class="flex items-center gap-4 text-sm text-muted">
          <span>{{ teams.length }} teams</span>
          <span>•</span>
          <span>{{ athletes.length }} athletes</span>
        </div>
      </div>
      <div class="flex gap-2">
        <UButton icon="i-lucide-upload" variant="outline" color="neutral">
          Import Teams
        </UButton>
        <UButton icon="i-lucide-plus" @click="openAddModal"> Add Team </UButton>
      </div>
    </div>

    <div class="grid grid-cols-3 gap-6">
      <!-- Teams List -->
      <div class="col-span-2">
        <UCard :ui="{ body: 'p-0' }">
          <UTable :data="teamsWithScores" :columns="columns">
            <template #code-cell="{ row }">
              <UAvatar :text="row.original.code" size="sm" />
            </template>
            <template #name-cell="{ row }">
              <button
                @click="selectedTeam = row.original"
                class="font-medium text-highlighted hover:text-primary transition-colors text-left"
              >
                {{ row.original.name }}
              </button>
            </template>
            <template #coach-cell="{ row }">
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-user" class="text-muted" />
                <span>{{ row.original.coach }}</span>
              </div>
            </template>
            <template #athletes-cell="{ row }">
              <div class="flex items-center gap-2">
                <UIcon name="i-lucide-users" class="text-muted" />
                <span>{{ row.original.athletes }}</span>
              </div>
            </template>
            <template #entries-cell="{ row }">
              <UBadge variant="subtle" color="neutral">
                {{ row.original.entries }}
              </UBadge>
            </template>
            <template #score-cell="{ row }">
              <div class="flex items-center gap-2">
                <UBadge
                  v-if="row.original.place !== '-'"
                  :color="row.original.place <= 3 ? 'primary' : 'neutral'"
                  variant="subtle"
                >
                  #{{ row.original.place }}
                </UBadge>
                <span class="font-bold">{{ row.original.score }} pts</span>
              </div>
            </template>
            <template #actions-cell="{ row }">
              <div class="flex justify-end gap-1">
                <UTooltip text="View Roster">
                  <UButton
                    icon="i-lucide-users"
                    variant="ghost"
                    color="neutral"
                    size="xs"
                    @click="selectedTeam = row.original"
                  />
                </UTooltip>
                <UTooltip text="Edit">
                  <UButton
                    icon="i-lucide-pencil"
                    variant="ghost"
                    color="neutral"
                    size="xs"
                    @click="openEditModal(row.original)"
                  />
                </UTooltip>
              </div>
            </template>
          </UTable>
        </UCard>
      </div>

      <!-- Team Details Panel -->
      <div class="space-y-4">
        <UCard v-if="selectedTeam">
          <template #header>
            <div class="flex items-center gap-3">
              <UAvatar :text="selectedTeam.code" size="lg" />
              <div>
                <h3 class="font-semibold text-highlighted">
                  {{ selectedTeam.name }}
                </h3>
                <p class="text-sm text-muted">{{ selectedTeam.code }}</p>
              </div>
            </div>
          </template>

          <div class="space-y-4">
            <!-- Team Stats -->
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3 rounded-lg bg-elevated">
                <p class="text-xs text-muted">Athletes</p>
                <p class="text-xl font-bold text-highlighted">
                  {{ selectedTeam.athletes }}
                </p>
              </div>
              <div class="p-3 rounded-lg bg-elevated">
                <p class="text-xs text-muted">Entries</p>
                <p class="text-xl font-bold text-highlighted">
                  {{ selectedTeam.entries }}
                </p>
              </div>
              <div class="p-3 rounded-lg bg-elevated">
                <p class="text-xs text-muted">Points</p>
                <p class="text-xl font-bold text-primary">
                  {{ selectedTeam.score }}
                </p>
              </div>
              <div class="p-3 rounded-lg bg-elevated">
                <p class="text-xs text-muted">Standing</p>
                <p class="text-xl font-bold text-highlighted">
                  {{
                    selectedTeam.place === "-" ? "-" : `#${selectedTeam.place}`
                  }}
                </p>
              </div>
            </div>

            <!-- Medals -->
            <div
              class="flex items-center justify-center gap-6 py-3 border-y border-default"
            >
              <div class="text-center">
                <span class="text-2xl">🥇</span>
                <p class="font-bold">{{ selectedTeam.gold || 0 }}</p>
              </div>
              <div class="text-center">
                <span class="text-2xl">🥈</span>
                <p class="font-bold">{{ selectedTeam.silver || 0 }}</p>
              </div>
              <div class="text-center">
                <span class="text-2xl">🥉</span>
                <p class="font-bold">{{ selectedTeam.bronze || 0 }}</p>
              </div>
            </div>

            <!-- Coach -->
            <div class="flex items-center gap-3">
              <UAvatar :text="getInitials(selectedTeam.coach)" size="sm" />
              <div>
                <p class="text-sm text-muted">Coach</p>
                <p class="font-medium text-highlighted">
                  {{ selectedTeam.coach }}
                </p>
              </div>
            </div>
          </div>
        </UCard>

        <!-- Team Roster -->
        <UCard v-if="selectedTeam && teamAthletes.length > 0">
          <template #header>
            <div class="flex items-center justify-between">
              <h3 class="font-semibold text-highlighted">Roster</h3>
              <UBadge variant="subtle" color="neutral">
                {{ teamAthletes.length }} athletes
              </UBadge>
            </div>
          </template>
          <div class="space-y-2 max-h-64 overflow-y-auto">
            <div
              v-for="athlete in teamAthletes"
              :key="athlete.id"
              class="flex items-center gap-3 p-2 rounded-lg hover:bg-elevated transition-colors"
            >
              <UAvatar :text="getInitials(athlete.name)" size="xs" />
              <div class="flex-1 min-w-0">
                <p class="font-medium text-highlighted truncate">
                  {{ athlete.name }}
                </p>
                <p class="text-xs text-muted">
                  {{ athlete.events.join(", ") || "No events" }}
                </p>
              </div>
            </div>
          </div>
        </UCard>

        <UEmpty v-if="!selectedTeam" title="Select a team to view details" icon="i-lucide-flag"></UEmpty>
      </div>
    </div>

    <UModal v-model:open="showAddModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-plus" class="text-primary" />
              <h3 class="font-semibold text-highlighted">Add New Team</h3>
            </div>
          </template>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <UFormField label="Team Code" required>
                <UInput
                  v-model="teamForm.code"
                  placeholder="e.g., NAC"
                  class="uppercase"
                />
              </UFormField>
              <UFormField label="LSC">
                <UInput v-model="teamForm.lsc" placeholder="e.g., SE" />
              </UFormField>
            </div>

            <UFormField label="Team Name" required>
              <UInput
                v-model="teamForm.name"
                placeholder="e.g., Nashville Aquatic Club"
              />
            </UFormField>

            <UFormField label="Short Name">
              <UInput
                v-model="teamForm.shortName"
                placeholder="e.g., Nashville AC"
              />
            </UFormField>

            <UFormField label="Coach">
              <UInput v-model="teamForm.coach" placeholder="Coach name" />
            </UFormField>
          </div>

          <template #footer>
            <div class="flex justify-end gap-2">
              <UButton
                variant="outline"
                color="neutral"
                @click="showAddModal = false"
              >
                Cancel
              </UButton>
              <UButton color="primary" :loading="isSaving" @click="createTeam">
                Add Team
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>

    <!-- Edit Team Modal -->
    <UModal v-model:open="showEditModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-pencil" class="text-primary" />
              <h3 class="font-semibold text-highlighted">Edit Team</h3>
            </div>
          </template>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <UFormField label="Team Code" required>
                <UInput
                  v-model="teamForm.code"
                  placeholder="e.g., NAC"
                  class="uppercase"
                />
              </UFormField>
              <UFormField label="LSC">
                <UInput v-model="teamForm.lsc" placeholder="e.g., SE" />
              </UFormField>
            </div>

            <UFormField label="Team Name" required>
              <UInput
                v-model="teamForm.name"
                placeholder="e.g., Nashville Aquatic Club"
              />
            </UFormField>

            <UFormField label="Short Name">
              <UInput
                v-model="teamForm.shortName"
                placeholder="e.g., Nashville AC"
              />
            </UFormField>

            <UFormField label="Coach">
              <UInput v-model="teamForm.coach" placeholder="Coach name" />
            </UFormField>
          </div>

          <template #footer>
            <div class="flex justify-end gap-2">
              <UButton
                variant="outline"
                color="neutral"
                @click="showEditModal = false"
              >
                Cancel
              </UButton>
              <UButton color="primary" :loading="isSaving" @click="updateTeam">
                Save Changes
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>
  </div>
</template>
