<script setup>
import { ref, provide, onMounted, computed, onUnmounted } from "vue";
import { useRouter, useRoute } from "vue-router";

const router = useRouter();
const route = useRoute();

// Global meet context
const meets = ref([]);
const activeMeetId = ref(null);
const isLoadingMeets = ref(true);

const activeMeet = computed(() => {
  return meets.value.find((m) => m.id === activeMeetId.value) || null;
});

// Load meets on app start
onMounted(async () => {
  await loadMeets();
  window.addEventListener("keydown", handleKeyboardShortcuts);
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeyboardShortcuts);
});

// Keyboard shortcuts (g+key pattern)
let lastKey = "";
let lastKeyTime = 0;

const handleKeyboardShortcuts = (e) => {
  // Ignore if typing in input
  if (
    e.target.tagName === "INPUT" ||
    e.target.tagName === "TEXTAREA" ||
    e.target.isContentEditable
  ) {
    return;
  }

  const now = Date.now();
  const key = e.key.toLowerCase();

  // g+key shortcuts (within 500ms)
  if (lastKey === "g" && now - lastKeyTime < 500) {
    switch (key) {
      case "h":
        router.push("/");
        break;
      case "e":
        router.push("/events");
        break;
      case "a":
        router.push("/athletes");
        break;
      case "t":
        router.push("/teams");
        break;
      case "r":
        router.push("/run");
        break;
      case "s":
        router.push("/settings");
        break;
    }
    lastKey = "";
    return;
  }

  lastKey = key;
  lastKeyTime = now;
};

const loadMeets = async () => {
  isLoadingMeets.value = true;
  try {
    const result = await window.electronAPI.db.getMeets();
    if (result.success) {
      meets.value = result.data;
      // Auto-select first meet if none selected
      if (!activeMeetId.value && result.data.length > 0) {
        activeMeetId.value = result.data[0].id;
      }
    }
  } catch (error) {
    console.error("Failed to load meets:", error);
  } finally {
    isLoadingMeets.value = false;
  }
};

const setActiveMeet = (meetId) => {
  activeMeetId.value = meetId;
};

const refreshMeets = async () => {
  await loadMeets();
};

// Provide meet context to all child components
provide("meetContext", {
  meets,
  activeMeetId,
  activeMeet,
  isLoadingMeets,
  setActiveMeet,
  refreshMeets,
});

// Format meets for selector
const meetOptions = computed(() => {
  return meets.value.map((meet) => ({
    label: meet.name || `Meet ${meet.id}`,
    value: meet.id,
    avatar: { text: (meet.name || "M").substring(0, 2).toUpperCase() },
  }));
});

const selectedMeetId = computed({
  get: () => activeMeetId.value,
  set: (value) => setActiveMeet(value),
});

const selectedMeetOption = computed(() => {
  return meetOptions.value.find((m) => m.value === selectedMeetId.value);
});

// Navigation items
const mainNavItems = computed(() => [
  [
    {
      label: "Dashboard",
      icon: "i-lucide-layout-dashboard",
      to: "/",
      active: route.path === "/" || route.name === "dashboard",
      badge: null,
      kbds: ["G", "H"],
    },
    {
      label: "Events",
      icon: "i-lucide-calendar",
      to: "/events",
      active: route.name === "events",
      kbds: ["G", "E"],
    },
    {
      label: "Athletes",
      icon: "i-lucide-users",
      to: "/athletes",
      active: route.name === "athletes",
      kbds: ["G", "A"],
    },
    {
      label: "Teams",
      icon: "i-lucide-flag",
      to: "/teams",
      active: route.name === "teams",
      kbds: ["G", "T"],
    },
  ],
  [
    {
      label: "Run Meet",
      icon: "i-lucide-play-circle",
      to: "/run",
      active: route.name === "run",
      kbds: ["G", "R"],
    },
    {
      label: "Results",
      icon: "i-lucide-trophy",
      to: "/results",
      active: route.name === "results",
    },
  ],
]);

const bottomNavItems = computed(() => [
  [
    {
      label: "Settings",
      icon: "i-lucide-settings",
      to: "/settings",
      active: route.name === "settings",
      kbds: ["G", "S"],
    },
  ],
]);

const getPageTitle = computed(() => {
  const titles = {
    dashboard: "Dashboard",
    events: "Events",
    athletes: "Athletes",
    teams: "Teams",
    run: "Run Meet",
    results: "Results",
    settings: "Settings",
    adjust: "Adjust Heats & Lanes",
  };
  return titles[route.name] || "MeetForge";
});

const isAdjustPage = computed(() => route.name === "adjust");
</script>

<template>
  <UApp>
    <UDashboardGroup>
      <UDashboardSidebar
        collapsible
        resizable
        class="bg-elevated"
        v-if="!isAdjustPage"
      >
        <!-- Header with app logo and meet selector -->
        <template #header="{ collapsed }">
          <UDropdownMenu
            v-if="!collapsed"
            :items="[
              meetOptions.map((meet) => ({
                ...meet,
                type: 'checkbox',
                checked: meet.value === selectedMeetId,
                onSelect: () => (selectedMeetId = meet.value),
              })),
            ]"
            :content="{ align: 'start' }"
          >
            <UButton
              variant="ghost"
              class="w-full justify-start data-[state=open]:bg-elevated-muted"
            >
              <UAvatar
                icon="i-lucide-waves"
                size="2xs"
                :ui="{ icon: 'text-white' }"
                class="bg-primary"
              />
              <span class="truncate font-semibold">{{
                selectedMeetOption?.label || "Select Meet"
              }}</span>
              <UIcon
                name="i-lucide-chevrons-up-down"
                class="ml-auto size-4 text-muted"
              />
            </UButton>
          </UDropdownMenu>
          <UAvatar
            v-else
            icon="i-lucide-waves"
            size="2xs"
            :ui="{ icon: 'text-white' }"
            class="bg-primary mx-auto"
          />
        </template>

        <!-- Main navigation -->
        <template #default="{ collapsed }">
          <UNavigationMenu
            orientation="vertical"
            :items="mainNavItems"
            highlight
            :collapsed="collapsed"
            color="primary"
          />
        </template>

        <!-- Footer with settings -->
        <template #footer="{ collapsed }">
          <UNavigationMenu
            orientation="vertical"
            :items="bottomNavItems"
            highlight
            color="primary"
            :collapsed="collapsed"
          />
        </template>
      </UDashboardSidebar>

      <UDashboardPanel id="main-panel" grow>
        <template #header>
          <UDashboardNavbar :title="getPageTitle">
            <template #leading>
              <UDashboardSidebarCollapse v-if="!isAdjustPage" />
            </template>
          </UDashboardNavbar>
        </template>

        <template #body>
          <RouterView />
        </template>
      </UDashboardPanel>
    </UDashboardGroup>
  </UApp>
</template>

<style>
html,
body,
#app {
  height: 100%;
  margin: 0;
  padding: 0;
}
</style>
