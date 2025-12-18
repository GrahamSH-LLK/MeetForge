<script setup>
import { ref, computed, onMounted, inject, watch } from "vue";

// Inject meet context
const meetContext = inject("meetContext");
const { activeMeetId } = meetContext;

const athletes = ref([]);
const importedTeams = ref([]);
const search = ref("");
const teamFilter = ref("all");
const isImporting = ref(false);
const isLoading = ref(true);
const isSaving = ref(false);
const importError = ref(null);
const importSuccess = ref(null);
const showAddModal = ref(false);
const showEditModal = ref(false);
const showDeleteModal = ref(false);
const selectedAthlete = ref(null);

// Form data
const athleteForm = ref({
  firstName: "",
  lastName: "",
  gender: "M",
  age: "",
  teamId: null,
  usasId: "",
});

const genderOptions = [
  { label: "Male", value: "M" },
  { label: "Female", value: "F" },
];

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
    const [athletesResult, teamsResult] = await Promise.all([
      window.electronAPI.db.getAthletes(meetId),
      window.electronAPI.db.getTeams(meetId),
    ]);

    if (athletesResult.success) {
      athletes.value = athletesResult.data.map((a) => ({
        ...a,
        name: `${a.firstName} ${a.lastName}`,
        events: a.events || [],
      }));
    }

    if (teamsResult.success) {
      importedTeams.value = teamsResult.data;
    }
  } catch (error) {
    console.error("Failed to load data:", error);
  } finally {
    isLoading.value = false;
  }
};

const teamOptions = computed(() => [
  { label: "All Teams", value: "all" },
  ...importedTeams.value.map((t) => ({ label: t.name, value: t.name })),
]);

const teamSelectOptions = computed(() => [
  { label: "No Team", value: null },
  ...importedTeams.value.map((t) => ({ label: t.name, value: t.id })),
]);

const resetForm = () => {
  athleteForm.value = {
    firstName: "",
    lastName: "",
    gender: "M",
    age: "",
    teamId: null,
    usasId: "",
  };
};

const openAddModal = () => {
  resetForm();
  showAddModal.value = true;
};

const openEditModal = (athlete) => {
  selectedAthlete.value = athlete;
  athleteForm.value = {
    firstName: athlete.firstName,
    lastName: athlete.lastName,
    gender: athlete.gender || "M",
    age: athlete.age || "",
    teamId: athlete.teamId || null,
    usasId: athlete.usasId || "",
  };
  showEditModal.value = true;
};

const openDeleteModal = (athlete) => {
  selectedAthlete.value = athlete;
  showDeleteModal.value = true;
};

const createAthlete = async () => {
  if (!athleteForm.value.firstName.trim() || !athleteForm.value.lastName.trim())
    return;

  isSaving.value = true;
  try {
    const result = await window.electronAPI.db.createAthlete({
      firstName: athleteForm.value.firstName.trim(),
      lastName: athleteForm.value.lastName.trim(),
      gender: athleteForm.value.gender,
      age: athleteForm.value.age ? parseInt(athleteForm.value.age) : null,
      teamId: athleteForm.value.teamId,
      usasId: athleteForm.value.usasId.trim() || null,
      meetId: activeMeetId.value,
    });

    if (result.success) {
      showAddModal.value = false;
      await loadData();
    }
  } catch (error) {
    console.error("Failed to create athlete:", error);
  } finally {
    isSaving.value = false;
  }
};

const updateAthlete = async () => {
  if (!selectedAthlete.value) return;

  isSaving.value = true;
  try {
    const result = await window.electronAPI.db.updateAthlete(
      selectedAthlete.value.id,
      {
        firstName: athleteForm.value.firstName.trim(),
        lastName: athleteForm.value.lastName.trim(),
        gender: athleteForm.value.gender,
        age: athleteForm.value.age ? parseInt(athleteForm.value.age) : null,
        teamId: athleteForm.value.teamId,
        usasId: athleteForm.value.usasId.trim() || null,
      }
    );

    if (result.success) {
      showEditModal.value = false;
      selectedAthlete.value = null;
      await loadData();
    }
  } catch (error) {
    console.error("Failed to update athlete:", error);
  } finally {
    isSaving.value = false;
  }
};

const deleteAthlete = async () => {
  if (!selectedAthlete.value) return;

  isSaving.value = true;
  try {
    const result = await window.electronAPI.db.deleteAthlete(
      selectedAthlete.value.id
    );

    if (result.success) {
      showDeleteModal.value = false;
      selectedAthlete.value = null;
      await loadData();
    }
  } catch (error) {
    console.error("Failed to delete athlete:", error);
  } finally {
    isSaving.value = false;
  }
};

const filteredAthletes = computed(() => {
  return athletes.value.filter((athlete) => {
    const matchesSearch = athlete.name
      .toLowerCase()
      .includes(search.value.toLowerCase());
    const matchesTeam =
      teamFilter.value === "all" || athlete.team === teamFilter.value;
    return matchesSearch && matchesTeam;
  });
});

const columns = [
  { accessorKey: "name", header: "Athlete" },
  { accessorKey: "team", header: "Team" },
  { accessorKey: "gender", header: "Gender" },
  { accessorKey: "events", header: "Events" },
  { accessorKey: "actions", header: "" },
];

const getInitials = (name) => {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("");
};

const importHy3File = async () => {
  isImporting.value = true;
  importError.value = null;
  importSuccess.value = null;

  try {
    // Open file dialog
    const fileResult = await window.electronAPI.openHy3File();

    if (fileResult.canceled) {
      isImporting.value = false;
      return;
    }

    // Import directly to database
    const importResult = await window.electronAPI.db.importHy3(
      fileResult.filePath
    );

    if (!importResult.success) {
      importError.value = importResult.error;
      isImporting.value = false;
      return;
    }

    // Reload data from database
    await loadData();

    importSuccess.value = `Successfully imported ${importResult.athleteCount || 0} athletes`;

    // Clear success message after 5 seconds
    setTimeout(() => {
      importSuccess.value = null;
    }, 5000);
  } catch (error) {
    importError.value = error.message || "Failed to import file";
  } finally {
    isImporting.value = false;
  }
};
</script>

<template>
  <div class=" space-y-6">
    <!-- Import Status Messages -->
    <UAlert
      v-if="importError"
      color="error"
      icon="i-lucide-alert-circle"
      title="Import Failed"
      :description="importError"
      :close-button="{ icon: 'i-lucide-x', color: 'error', variant: 'link' }"
      @close="importError = null"
    />

    <UAlert
      v-if="importSuccess"
      color="success"
      icon="i-lucide-check-circle"
      title="Import Successful"
      :description="importSuccess"
      :close-button="{ icon: 'i-lucide-x', color: 'success', variant: 'link' }"
      @close="importSuccess = null"
    />

    <!-- Toolbar -->
    <div class="flex items-center justify-between">
      <div class="flex gap-4">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Search athletes..."
          class="w-64"
        />
        <USelectMenu
          v-model="teamFilter"
          :items="teamOptions"
          value-key="value"
          class="w-48"
        />
      </div>
      <div class="flex gap-2">
        <UButton
          icon="i-lucide-upload"
          variant="outline"
          color="neutral"
          :loading="isImporting"
          @click="importHy3File"
        >
          Import HY3
        </UButton>
        <UButton icon="i-lucide-user-plus" @click="openAddModal">
          Add Athlete
        </UButton>
      </div>
    </div>

    <!-- Athletes Table -->
    <UCard :ui="{ body: 'p-0' }">
      <UTable :data="filteredAthletes" :columns="columns">
        <template #name-cell="{ row }">
          <div class="flex items-center gap-3">
            <UAvatar :text="getInitials(row.original.name)" size="sm" />
            <div>
              <p class="font-medium text-highlighted">
                {{ row.original.name }}
              </p>
              <p class="text-xs text-muted">
                ID: ATH-{{ String(row.original.id).padStart(4, "0") }}
              </p>
            </div>
          </div>
        </template>
        <template #team-cell="{ row }">
          <UBadge variant="subtle" color="neutral">
            {{ row.original.team }}
          </UBadge>
        </template>
        <template #gender-cell="{ row }">
          <UIcon
            :name="
              row.original.gender === 'M' ? 'i-lucide-user' : 'i-lucide-user'
            "
            :class="row.original.gender === 'M' ? 'text-info' : 'text-error'"
          />
        </template>
        <template #events-cell="{ row }">
          <div class="flex flex-wrap gap-1">
            <UBadge
              v-for="event in row.original.events.slice(0, 2)"
              :key="event"
              variant="outline"
              color="neutral"
              size="xs"
            >
              {{ event }}
            </UBadge>
            <UBadge
              v-if="row.original.events.length > 2"
              variant="outline"
              color="neutral"
              size="xs"
            >
              +{{ row.original.events.length - 2 }}
            </UBadge>
          </div>
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end gap-1">
            <UTooltip text="Edit">
              <UButton
                icon="i-lucide-pencil"
                variant="ghost"
                color="neutral"
                size="xs"
                @click="openEditModal(row.original)"
              />
            </UTooltip>
            <UTooltip text="Delete">
              <UButton
                icon="i-lucide-trash-2"
                variant="ghost"
                color="error"
                size="xs"
                @click="openDeleteModal(row.original)"
              />
            </UTooltip>
          </div>
        </template>
      </UTable>
    </UCard>

    <!-- Summary Stats -->
    <div class="grid grid-cols-2 gap-4">
      <UCard>
        <div class="flex items-center gap-3">
          <div
            class="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"
          >
            <UIcon name="i-lucide-users" class="text-primary text-lg" />
          </div>
          <div>
            <p class="text-2xl font-bold text-highlighted">
              {{ athletes.length }}
            </p>
            <p class="text-sm text-muted">Total Athletes</p>
          </div>
        </div>
      </UCard>
      <UCard>
        <div class="flex items-center gap-3">
          <div
            class="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center"
          >
            <UIcon name="i-lucide-flag" class="text-info text-lg" />
          </div>
          <div>
            <p class="text-2xl font-bold text-highlighted">
              {{ [...new Set(athletes.map((a) => a.team))].length }}
            </p>
            <p class="text-sm text-muted">Teams Represented</p>
          </div>
        </div>
      </UCard>
    </div>

    <!-- Add Athlete Modal -->
    <UModal v-model:open="showAddModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-user-plus" class="text-primary" />
              <h3 class="font-semibold text-highlighted">Add New Athlete</h3>
            </div>
          </template>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <UFormField label="First Name" required>
                <UInput
                  v-model="athleteForm.firstName"
                  placeholder="First name"
                />
              </UFormField>
              <UFormField label="Last Name" required>
                <UInput
                  v-model="athleteForm.lastName"
                  placeholder="Last name"
                />
              </UFormField>
            </div>

            <div class="grid grid-cols-3 gap-4">
              <UFormField label="Gender">
                <USelectMenu
                  v-model="athleteForm.gender"
                  :items="genderOptions"
                  value-key="value"
                />
              </UFormField>
              <UFormField label="Age">
                <UInput
                  v-model="athleteForm.age"
                  type="number"
                  placeholder="Age"
                />
              </UFormField>
              <UFormField label="USAS ID">
                <UInput v-model="athleteForm.usasId" placeholder="USAS ID" />
              </UFormField>
            </div>

            <UFormField label="Team">
              <USelectMenu
                v-model="athleteForm.teamId"
                :items="teamSelectOptions"
                value-key="value"
                placeholder="Select team"
              />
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
              <UButton
                color="primary"
                :loading="isSaving"
                @click="createAthlete"
              >
                Add Athlete
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>

    <!-- Edit Athlete Modal -->
    <UModal v-model:open="showEditModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-pencil" class="text-primary" />
              <h3 class="font-semibold text-highlighted">Edit Athlete</h3>
            </div>
          </template>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <UFormField label="First Name" required>
                <UInput
                  v-model="athleteForm.firstName"
                  placeholder="First name"
                />
              </UFormField>
              <UFormField label="Last Name" required>
                <UInput
                  v-model="athleteForm.lastName"
                  placeholder="Last name"
                />
              </UFormField>
            </div>

            <div class="grid grid-cols-3 gap-4">
              <UFormField label="Gender">
                <USelectMenu
                  v-model="athleteForm.gender"
                  :items="genderOptions"
                  value-key="value"
                />
              </UFormField>
              <UFormField label="Age">
                <UInput
                  v-model="athleteForm.age"
                  type="number"
                  placeholder="Age"
                />
              </UFormField>
              <UFormField label="USAS ID">
                <UInput v-model="athleteForm.usasId" placeholder="USAS ID" />
              </UFormField>
            </div>

            <UFormField label="Team">
              <USelectMenu
                v-model="athleteForm.teamId"
                :items="teamSelectOptions"
                value-key="value"
                placeholder="Select team"
              />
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
              <UButton
                color="primary"
                :loading="isSaving"
                @click="updateAthlete"
              >
                Save Changes
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>

    <!-- Delete Confirmation Modal -->
    <UModal v-model:open="showDeleteModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-alert-triangle" class="text-error" />
              <h3 class="font-semibold text-highlighted">Delete Athlete</h3>
            </div>
          </template>

          <p class="text-muted">
            Are you sure you want to delete
            <strong class="text-highlighted">{{ selectedAthlete?.name }}</strong
            >? This will also remove all their event entries. This action cannot
            be undone.
          </p>

          <template #footer>
            <div class="flex justify-end gap-2">
              <UButton
                variant="outline"
                color="neutral"
                @click="showDeleteModal = false"
              >
                Cancel
              </UButton>
              <UButton color="error" :loading="isSaving" @click="deleteAthlete">
                Delete Athlete
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>
  </div>
</template>
