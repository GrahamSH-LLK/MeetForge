<script setup>
import { computed, inject } from "vue";

const props = defineProps({
  collapsed: Boolean,
  currentPage: String,
});

const emit = defineEmits(["update:collapsed", "update:currentPage"]);

// Inject meet context from App.vue
const meetContext = inject("meetContext");
const { meets, activeMeetId, activeMeet, setActiveMeet } = meetContext;

// Format meets for selector
const meetOptions = computed(() => {
  return meets.value.map((meet) => ({
    label: meet.name || `Meet ${meet.id}`,
    value: meet.id,
  }));
});

const selectedMeetId = computed({
  get: () => activeMeetId.value,
  set: (value) => setActiveMeet(value),
});

const mainNavItems = computed(() => [
  [
    {
      label: "Navigation",
      type: "label",
    },
    {
      label: "Dashboard",
      icon: "i-lucide-layout-dashboard",
      value: "dashboard",
      active: props.currentPage === "dashboard",
      onSelect: () => emit("update:currentPage", "dashboard"),
    },
    {
      label: "Events",
      icon: "i-lucide-calendar",
      value: "events",
      active: props.currentPage === "events",
      onSelect: () => emit("update:currentPage", "events"),
    },
    {
      label: "Athletes",
      icon: "i-lucide-users",
      value: "athletes",
      active: props.currentPage === "athletes",
      onSelect: () => emit("update:currentPage", "athletes"),
    },
    {
      label: "Teams",
      icon: "i-lucide-flag",
      value: "teams",
      active: props.currentPage === "teams",
      onSelect: () => emit("update:currentPage", "teams"),
    },
    {
      label: "Run Meet",
      icon: "i-lucide-play-circle",
      value: "run",
      active: props.currentPage === "run",
      onSelect: () => emit("update:currentPage", "run"),
    },
    {
      label: "Results",
      icon: "i-lucide-trophy",
      value: "results",
      active: props.currentPage === "results",
      onSelect: () => emit("update:currentPage", "results"),
    },
  ],
]);

const bottomNavItems = computed(() => [
  [
    {
      label: "Settings",
      icon: "i-lucide-settings",
      value: "settings",
      active: props.currentPage === "settings",
      onSelect: () => emit("update:currentPage", "settings"),
    },
  ],
]);
</script>

<template>
  <aside
    class="flex flex-col h-full border-e border-default bg-elevated transition-all duration-200"
    :class="collapsed ? 'w-16' : 'w-64'"
  >
    <!-- Header -->
    <div class="h-16 flex items-center px-4 border-b border-default">
      <div v-if="!collapsed" class="flex items-center gap-3">
        <UAvatar
          icon="i-lucide-waves"
          size="sm"
          :ui="{ icon: 'text-white' }"
          class="bg-primary"
        />
        <span class="font-bold text-lg text-highlighted">MeetForge</span>
      </div>
      <UAvatar
        v-else
        icon="i-lucide-waves"
        size="sm"
        :ui="{ icon: 'text-white' }"
        class="bg-primary mx-auto"
      />
    </div>

    <!-- Meet Selector -->
    <div
      v-if="!collapsed && meetOptions.length > 0"
      class="px-3 py-3 border-b border-default"
    >
      <p class="text-xs text-muted mb-2 uppercase tracking-wide">
        Current Meet
      </p>
      <USelectMenu
        v-model="selectedMeetId"
        :items="meetOptions"
        value-key="value"
        placeholder="Select a meet"
        class="w-full"
        size="sm"
      />
    </div>
    <div
      v-else-if="collapsed && activeMeet"
      class="py-3 flex justify-center border-b border-default"
    >
      <UTooltip :text="activeMeet.name || 'No meet'">
        <UAvatar
          :text="(activeMeet.name || 'M').substring(0, 2).toUpperCase()"
          size="xs"
        />
      </UTooltip>
    </div>

    <!-- Navigation -->
    <nav class="flex-1 py-2 overflow-y-auto">
      <UNavigationMenu
        orientation="vertical"
        :collapsed="collapsed"
        :tooltip="collapsed"
        :items="mainNavItems"
        highlight
        color="primary"
        class="w-full"
      />
    </nav>

    <!-- Bottom Navigation -->
    <div class="py-2 border-t border-default">
      <UNavigationMenu
        orientation="vertical"
        :collapsed="collapsed"
        :tooltip="collapsed"
        :items="bottomNavItems"
        highlight
        color="primary"
        class="w-full"
      />

      <!-- Collapse Toggle -->
      <div class="px-2 mt-2">
        <UButton
          :icon="
            collapsed ? 'i-lucide-panel-right-open' : 'i-lucide-panel-left-open'
          "
          :label="collapsed ? '' : 'Collapse'"
          variant="ghost"
          color="neutral"
          block
          :ui="{ base: 'justify-start' }"
          @click="emit('update:collapsed', !collapsed)"
        />
      </div>
    </div>
  </aside>
</template>
