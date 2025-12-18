<script setup>
import { ref, computed, onMounted, watch, inject } from "vue";

// Inject meet context
const meetContext = inject("meetContext");
const { activeMeetId, activeMeet } = meetContext;

// State
const currentMeet = computed(() => activeMeet.value);
const isLoading = ref(true);
const isSaving = ref(false);
const saveStatus = ref("");

// Meet Settings
const meetName = ref("");
const meetDate = ref("");
const meetLocation = ref("");

// Timing Settings
const timingSystem = ref("manual");
const timingOptions = [
  { label: "Manual Entry", value: "manual" },
  { label: "Colorado Timing", value: "colorado" },
  { label: "Omega Timing", value: "omega" },
  { label: "IST Timing", value: "ist" },
];

const laneCount = ref("8");
const laneOptions = [
  { label: "6 Lanes", value: "6" },
  { label: "8 Lanes", value: "8" },
  { label: "10 Lanes", value: "10" },
];

const courseType = ref("lcm");
const courseOptions = [
  { label: "Long Course Meters (LCM)", value: "lcm" },
  { label: "Short Course Meters (SCM)", value: "scm" },
  { label: "Short Course Yards (SCY)", value: "scy" },
];

// Scoring Settings
const scoringSystem = ref("standard");
const scoringOptions = [
  { label: "Standard (20-17-16-15...)", value: "standard" },
  { label: "Dual Meet (5-3-1)", value: "dual" },
  { label: "Championship (32-28-27...)", value: "championship" },
  { label: "Custom", value: "custom" },
];

const autoAdvance = ref(true);
const showSeedTimes = ref(true);
const showTeamCodes = ref(true);

// Export Settings
const exportFormat = ref("pdf");
const exportOptions = [
  { label: "PDF", value: "pdf" },
  { label: "Excel", value: "excel" },
  { label: "CSV", value: "csv" },
  { label: "HY-TEK (.hy3)", value: "hytek" },
];

// Load data on mount and when meet changes
onMounted(async () => {
  await loadMeetInfo();
  await loadSettings();
});

watch(activeMeetId, async () => {
  await loadMeetInfo();
  await loadSettings();
});

const loadMeetInfo = async () => {
  if (currentMeet.value) {
    meetName.value = currentMeet.value.name || "";
    meetDate.value = currentMeet.value.date || "";
    meetLocation.value = currentMeet.value.location || "";
  }
};

const loadSettings = async () => {
  isLoading.value = true;
  try {
    const meetId = activeMeetId.value;
    const result = await window.electronAPI.db.getAllSettings(meetId);

    if (result.success && result.data) {
      const settings = result.data;
      // Timing
      timingSystem.value = settings.timingSystem || "manual";
      laneCount.value = settings.laneCount || "8";
      courseType.value = settings.courseType || "lcm";
      autoAdvance.value = settings.autoAdvance !== "false";
      // Scoring
      scoringSystem.value = settings.scoringSystem || "standard";
      // Display
      darkMode.value = settings.darkMode !== "false";
      showSeedTimes.value = settings.showSeedTimes !== "false";
      showTeamCodes.value = settings.showTeamCodes !== "false";
      // Export
      exportFormat.value = settings.exportFormat || "pdf";
    }
  } catch (error) {
    console.error("Failed to load settings:", error);
  } finally {
    isLoading.value = false;
  }
};

const saveSettings = async () => {
  isSaving.value = true;
  saveStatus.value = "";

  try {
    const meetId = activeMeetId.value;

    // Save all settings
    const settingsToSave = {
      timingSystem: timingSystem.value,
      laneCount: laneCount.value,
      courseType: courseType.value,
      autoAdvance: String(autoAdvance.value),
      scoringSystem: scoringSystem.value,
      darkMode: String(darkMode.value),
      showSeedTimes: String(showSeedTimes.value),
      showTeamCodes: String(showTeamCodes.value),
      exportFormat: exportFormat.value,
    };

    const result = await window.electronAPI.db.setSettings(
      settingsToSave,
      meetId
    );

    if (result.success) {
      saveStatus.value = "success";
      setTimeout(() => {
        saveStatus.value = "";
      }, 2000);
    } else {
      saveStatus.value = "error";
    }
  } catch (error) {
    console.error("Failed to save settings:", error);
    saveStatus.value = "error";
  } finally {
    isSaving.value = false;
  }
};

const resetResults = async () => {
  // TODO: Implement reset results
  console.log("Reset results not yet implemented");
};

const deleteMeet = async () => {
  // TODO: Implement delete meet
  console.log("Delete meet not yet implemented");
};
</script>

<template>
  <div class="p-6 space-y-6 max-w-4xl">
    <!-- Meet Information -->
    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-trophy" class="text-primary" />
          <h3 class="font-semibold text-highlighted">Meet Information</h3>
        </div>
      </template>

      <div class="space-y-4">
        <UFormField label="Meet Name">
          <UInput v-model="meetName" class="w-full" />
        </UFormField>

        <div class="grid grid-cols-2 gap-4">
          <UFormField label="Date">
            <UInput v-model="meetDate" type="date" />
          </UFormField>
          <UFormField label="Location">
            <UInput v-model="meetLocation" />
          </UFormField>
        </div>

        <UFormField label="Course Type">
          <USelectMenu
            v-model="courseType"
            :items="courseOptions"
            value-key="value"
            class="w-full"
          />
        </UFormField>
      </div>
    </UCard>

    <!-- Timing Settings -->
    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-timer" class="text-primary" />
          <h3 class="font-semibold text-highlighted">Timing Settings</h3>
        </div>
      </template>

      <div class="space-y-4">
        <UFormField label="Timing System">
          <USelectMenu
            v-model="timingSystem"
            :items="timingOptions"
            value-key="value"
            class="w-full"
          />
        </UFormField>

        <UFormField label="Number of Lanes">
          <USelectMenu
            v-model="laneCount"
            :items="laneOptions"
            value-key="value"
            class="w-full"
          />
        </UFormField>

        <div class="flex items-center justify-between py-2">
          <div>
            <p class="font-medium text-highlighted">Auto-advance Heats</p>
            <p class="text-sm text-muted">
              Automatically move to next heat after results confirmed
            </p>
          </div>
          <USwitch v-model="autoAdvance" />
        </div>
      </div>
    </UCard>

    <!-- Scoring Settings -->
    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-calculator" class="text-primary" />
          <h3 class="font-semibold text-highlighted">Scoring</h3>
        </div>
      </template>

      <div class="space-y-4">
        <UFormField label="Scoring System">
          <USelectMenu
            v-model="scoringSystem"
            :items="scoringOptions"
            value-key="value"
            class="w-full"
          />
        </UFormField>

        <UCard variant="subtle" :ui="{ body: 'p-4' }">
          <div class="flex items-start gap-3">
            <UIcon name="i-lucide-info" class="text-info mt-0.5" />
            <div class="text-sm">
              <p class="font-medium text-highlighted">Standard Scoring</p>
              <p class="text-muted">
                1st: 20 pts, 2nd: 17 pts, 3rd: 16 pts, 4th: 15 pts, 5th: 14 pts,
                6th: 13 pts, 7th: 12 pts, 8th: 11 pts
              </p>
            </div>
          </div>
        </UCard>
      </div>
    </UCard>

    <!-- Display Settings -->
    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-monitor" class="text-primary" />
          <h3 class="font-semibold text-highlighted">Display</h3>
        </div>
      </template>

      <div class="space-y-4">
        <div class="flex items-center justify-between py-2">
          <div>
            <p class="font-medium text-highlighted">Dark Mode</p>
            <p class="text-sm text-muted">Use dark theme for the application</p>
          </div>
          <UColorModeSwitch />
        </div>

        <USeparator />

        <div class="flex items-center justify-between py-2">
          <div>
            <p class="font-medium text-highlighted">Show Seed Times</p>
            <p class="text-sm text-muted">Display seed times in heat sheets</p>
          </div>
          <USwitch v-model="showSeedTimes" />
        </div>

        <USeparator />

        <div class="flex items-center justify-between py-2">
          <div>
            <p class="font-medium text-highlighted">Show Team Codes</p>
            <p class="text-sm text-muted">
              Display team abbreviations instead of full names
            </p>
          </div>
          <USwitch v-model="showTeamCodes" />
        </div>
      </div>
    </UCard>

    <!-- Export Settings -->
    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-download" class="text-primary" />
          <h3 class="font-semibold text-highlighted">Export</h3>
        </div>
      </template>

      <div class="space-y-4">
        <UFormField label="Default Export Format">
          <USelectMenu
            v-model="exportFormat"
            :items="exportOptions"
            value-key="value"
            class="w-full"
          />
        </UFormField>

        <div class="flex gap-2">
          <UButton icon="i-lucide-file-text" variant="outline" color="neutral">
            Export Results
          </UButton>
          <UButton icon="i-lucide-users" variant="outline" color="neutral">
            Export Entries
          </UButton>
          <UButton icon="i-lucide-database" variant="outline" color="neutral">
            Backup Meet
          </UButton>
        </div>
      </div>
    </UCard>

    <!-- Danger Zone -->
    <UCard>
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon name="i-lucide-alert-triangle" class="text-error" />
          <h3 class="font-semibold text-error">Danger Zone</h3>
        </div>
      </template>

      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <p class="font-medium text-highlighted">Reset All Results</p>
            <p class="text-sm text-muted">
              Clear all times and places. This cannot be undone.
            </p>
          </div>
          <UButton color="error" variant="outline" @click="resetResults">
            Reset Results
          </UButton>
        </div>

        <USeparator />

        <div class="flex items-center justify-between">
          <div>
            <p class="font-medium text-highlighted">Delete Meet</p>
            <p class="text-sm text-muted">
              Permanently delete this meet and all associated data.
            </p>
          </div>
          <UButton color="error" variant="solid" @click="deleteMeet">
            Delete Meet
          </UButton>
        </div>
      </div>
    </UCard>

    <!-- Save Button -->
    <div class="flex items-center justify-end gap-4 pt-4">
      <span
        v-if="saveStatus === 'success'"
        class="text-sm text-success flex items-center gap-1"
      >
        <UIcon name="i-lucide-check-circle" />
        Settings saved!
      </span>
      <span
        v-if="saveStatus === 'error'"
        class="text-sm text-error flex items-center gap-1"
      >
        <UIcon name="i-lucide-alert-circle" />
        Failed to save settings
      </span>
      <div class="flex gap-2">
        <UButton
          variant="outline"
          color="neutral"
          @click="loadSettings"
          :disabled="isSaving"
        >
          Cancel
        </UButton>
        <UButton icon="i-lucide-save" :loading="isSaving" @click="saveSettings">
          Save Changes
        </UButton>
      </div>
    </div>
  </div>
</template>
