<script setup>
import { ref, computed, onMounted, inject, watch } from "vue";

// Inject meet context
const meetContext = inject("meetContext");
const { activeMeetId } = meetContext;

const events = ref([]);
const search = ref("");
const selectedEvent = ref(null);
const isLoading = ref(true);
const showAddModal = ref(false);
const showEditModal = ref(false);
const isSaving = ref(false);

// Form data
const eventForm = ref({
  number: "",
  name: "",
  gender: "Men",
  ageGroup: "",
  distance: "",
  stroke: "",
});

const genderOptions = [
  { label: "Men", value: "Men" },
  { label: "Women", value: "Women" },
  { label: "Mixed", value: "Mixed" },
];

const strokeOptions = [
  { label: "Freestyle", value: "Freestyle" },
  { label: "Backstroke", value: "Backstroke" },
  { label: "Breaststroke", value: "Breaststroke" },
  { label: "Butterfly", value: "Butterfly" },
  { label: "Individual Medley", value: "IM" },
  { label: "Medley Relay", value: "Medley Relay" },
  { label: "Freestyle Relay", value: "Free Relay" },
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
    const eventsResult = await window.electronAPI.db.getEvents(meetId);

    if (eventsResult.success) {
      events.value = eventsResult.data.map((e) => ({
        ...e,
        number: e.number || e.eventNumber,
        entries: e.entryCount || 0,
      }));
    }
  } catch (error) {
    console.error("Failed to load data:", error);
  } finally {
    isLoading.value = false;
  }
};

const resetForm = () => {
  eventForm.value = {
    number: "",
    name: "",
    gender: "Men",
    ageGroup: "",
    distance: "",
    stroke: "",
  };
};

const openAddModal = () => {
  resetForm();
  // Auto-generate next event number
  const maxNum = events.value.reduce(
    (max, e) => Math.max(max, e.number || 0),
    0
  );
  eventForm.value.number = maxNum + 1;
  showAddModal.value = true;
};

const openEditModal = (event) => {
  selectedEvent.value = event;
  eventForm.value = {
    number: event.number,
    name: event.name,
    gender: event.gender || "Men",
    ageGroup: event.ageGroup || "",
    distance: event.distance || "",
    stroke: event.stroke || "",
  };
  showEditModal.value = true;
};

const createEvent = async () => {
  if (!eventForm.value.name.trim()) return;

  isSaving.value = true;
  try {
    const result = await window.electronAPI.db.createEvent({
      number: parseInt(eventForm.value.number) || events.value.length + 1,
      name: eventForm.value.name.trim(),
      gender: eventForm.value.gender,
      ageGroup: eventForm.value.ageGroup.trim() || null,
      distance: eventForm.value.distance.trim() || null,
      stroke: eventForm.value.stroke || null,
      status: "unseeded",
      meetId: activeMeetId.value,
    });

    if (result.success) {
      showAddModal.value = false;
      await loadData();
    }
  } catch (error) {
    console.error("Failed to create event:", error);
  } finally {
    isSaving.value = false;
  }
};

const updateEvent = async () => {
  if (!selectedEvent.value || !eventForm.value.name.trim()) return;

  isSaving.value = true;
  try {
    const result = await window.electronAPI.db.updateEvent(
      selectedEvent.value.id,
      {
        number: parseInt(eventForm.value.number),
        name: eventForm.value.name.trim(),
        gender: eventForm.value.gender,
        ageGroup: eventForm.value.ageGroup.trim() || null,
        distance: eventForm.value.distance.trim() || null,
        stroke: eventForm.value.stroke || null,
      }
    );

    if (result.success) {
      showEditModal.value = false;
      selectedEvent.value = null;
      await loadData();
    }
  } catch (error) {
    console.error("Failed to update event:", error);
  } finally {
    isSaving.value = false;
  }
};

const filteredEvents = computed(() => {
  return events.value.filter((event) => {
    const matchesSearch =
      event.name.toLowerCase().includes(search.value.toLowerCase()) ||
      (event.gender &&
        event.gender.toLowerCase().includes(search.value.toLowerCase()));
    return matchesSearch;
  });
});

const columns = [
  { accessorKey: "number", header: "#" },
  { accessorKey: "name", header: "Event Name" },
  { accessorKey: "gender", header: "Gender" },
  { accessorKey: "ageGroup", header: "Age Group" },
  { accessorKey: "entries", header: "Entries" },
  { accessorKey: "actions", header: "" },
];
</script>

<template>
  <div class="space-y-6">
    <!-- Toolbar -->
    <div class="flex items-center justify-between">
      <div class="flex gap-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Search events..."
          class="w-64"
        />
      </div>
      <div class="flex gap-2">
        <UButton icon="i-lucide-download" variant="outline" color="neutral">
          Export
        </UButton>
        <UButton icon="i-lucide-plus" @click="openAddModal">
          Add Event
        </UButton>
      </div>
    </div>

    <!-- Events Table -->
    <UCard :ui="{ body: 'p-0' }">
      <UTable :data="filteredEvents" :columns="columns">
        <template #number-cell="{ row }">
          <span class="font-mono font-medium">{{ row.original.number }}</span>
        </template>
        <template #name-cell="{ row }">
          <span class="font-medium text-highlighted">{{
            row.original.name
          }}</span>
        </template>
        <template #gender-cell="{ row }">
          <UBadge
            :color="row.original.gender === 'Men' ? 'info' : 'error'"
            variant="subtle"
          >
            {{ row.original.gender }}
          </UBadge>
        </template>
        <template #entries-cell="{ row }">
          <div class="flex items-center gap-2">
            <UIcon name="i-lucide-users" class="text-muted" />
            <span>{{ row.original.entries }}</span>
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
            <UIcon name="i-lucide-calendar" class="text-primary text-lg" />
          </div>
          <div>
            <p class="text-2xl font-bold text-highlighted">
              {{ events.length }}
            </p>
            <p class="text-sm text-muted">Total Events</p>
          </div>
        </div>
      </UCard>
      <UCard>
        <div class="flex items-center gap-3">
          <div
            class="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center"
          >
            <UIcon name="i-lucide-users" class="text-info text-lg" />
          </div>
          <div>
            <p class="text-2xl font-bold text-highlighted">
              {{ events.reduce((sum, e) => sum + (e.entries || 0), 0) }}
            </p>
            <p class="text-sm text-muted">Total Entries</p>
          </div>
        </div>
      </UCard>
    </div>

    <!-- Add Event Modal -->
    <UModal v-model:open="showAddModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-plus" class="text-primary" />
              <h3 class="font-semibold text-highlighted">Add New Event</h3>
            </div>
          </template>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <UFormField label="Event Number">
                <UInput v-model="eventForm.number" type="number" />
              </UFormField>
              <UFormField label="Gender">
                <USelectMenu
                  v-model="eventForm.gender"
                  :items="genderOptions"
                  value-key="value"
                />
              </UFormField>
            </div>

            <UFormField label="Event Name" required>
              <UInput
                v-model="eventForm.name"
                placeholder="e.g., 100 Freestyle"
              />
            </UFormField>

            <div class="grid grid-cols-2 gap-4">
              <UFormField label="Distance">
                <UInput v-model="eventForm.distance" placeholder="e.g., 100" />
              </UFormField>
              <UFormField label="Stroke">
                <USelectMenu
                  v-model="eventForm.stroke"
                  :items="strokeOptions"
                  value-key="value"
                  placeholder="Select stroke"
                  class="w-full"
                />
              </UFormField>
            </div>

            <UFormField label="Age Group">
              <UInput v-model="eventForm.ageGroup" placeholder="e.g., 15-18" />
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
              <UButton color="primary" :loading="isSaving" @click="createEvent">
                Create Event
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>

    <!-- Edit Event Modal -->
    <UModal v-model:open="showEditModal">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-pencil" class="text-primary" />
              <h3 class="font-semibold text-highlighted">Edit Event</h3>
            </div>
          </template>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <UFormField label="Event Number">
                <UInput v-model="eventForm.number" type="number" />
              </UFormField>
              <UFormField label="Gender">
                <USelectMenu
                  v-model="eventForm.gender"
                  :items="genderOptions"
                  value-key="value"
                />
              </UFormField>
            </div>

            <UFormField label="Event Name" required>
              <UInput
                v-model="eventForm.name"
                placeholder="e.g., 100 Freestyle"
              />
            </UFormField>

            <div class="grid grid-cols-2 gap-4">
              <UFormField label="Distance">
                <UInput v-model="eventForm.distance" placeholder="e.g., 100" />
              </UFormField>
              <UFormField label="Stroke">
                <USelectMenu
                  v-model="eventForm.stroke"
                  :items="strokeOptions"
                  value-key="value"
                  placeholder="Select stroke"
                />
              </UFormField>
            </div>

            <UFormField label="Age Group">
              <UInput v-model="eventForm.ageGroup" placeholder="e.g., 15-18" />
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
              <UButton color="primary" :loading="isSaving" @click="updateEvent">
                Save Changes
              </UButton>
            </div>
          </template>
        </UCard>
      </template>
    </UModal>
  </div>
</template>
