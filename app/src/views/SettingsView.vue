<script setup lang="ts">
import { computed } from 'vue';
import { useNow } from '@vueuse/core';
import { DATE_TIME_PRESETS } from '@/core/datetime.constant';
import { formatDate, formatTime } from '@/core/datetime';
import { useAppStore } from '@/stores/app.store';
import { useSettingsStore } from '@/stores/settings.store';
import type { ThemeMode } from '@/stores/app.store';
import type { Settings } from '@/core/settings';
import type { RadioGroupItem, SelectItem } from '@nuxt/ui';

const appStore = useAppStore();
const settingsStore = useSettingsStore();

/**
 * The current moment for the live example, updated every few seconds.
 */
const now = useNow({ interval: 5000 });

/**
 * Theme options; System follows the OS setting.
 */
const themeItems: RadioGroupItem[] = [
    { label: 'Light', value: 'light', icon: 'i-lucide-sun' },
    { label: 'Dark', value: 'dark', icon: 'i-lucide-moon' },
    { label: 'System', value: 'system', icon: 'i-lucide-monitor' }
];

/**
 * Time zone options; the local one names the zone the browser reports.
 */
const timeZoneItems = computed<RadioGroupItem[]>(() => [
    { label: 'UTC', value: 'utc' },
    { label: `Local (${settingsStore.localTimeZone})`, value: 'local' }
]);

/**
 * Format options: the presets, shown by example, and a custom pattern.
 */
const formatItems: SelectItem[] = [
    ...DATE_TIME_PRESETS.map(preset => ({ label: preset.example, value: preset.id })),
    { label: 'Custom pattern', value: 'custom' }
];

/**
 * Selected theme mode.
 */
const theme = computed<ThemeMode>({
    get: () => appStore.theme,
    set: mode => appStore.setTheme(mode)
});

/**
 * A two-way binding to one setting, saved on every change.
 */
function setting<K extends keyof Settings>(key: K) {
    return computed<Settings[K]>({
        get: () => settingsStore.settings[key],
        set: value => { settingsStore.update({ [key]: value }); }
    });
}

const defang = setting('defang');
const timeZone = setting('timeZone');
const dateTimePreset = setting('dateTimePreset');
const customDateFormat = setting('customDateFormat');
const customTimeFormat = setting('customTimeFormat');
const showZone = setting('showZone');

/**
 * What `{{date}} {{time}}` gives right now with these settings.
 */
const example = computed(() =>
    `${formatDate(now.value, settingsStore.dateTimeSettings)} ${formatTime(now.value, settingsStore.dateTimeSettings)}`
);
</script>

<template>
    <div class="flex max-w-2xl flex-col gap-4">
        <h1 class="text-xl font-semibold text-highlighted">Settings</h1>

        <section class="flex flex-col gap-4 rounded-md border border-default bg-default p-4">
            <h2 class="text-base font-semibold text-highlighted">Appearance</h2>
            <UFormField label="Theme">
                <URadioGroup v-model="theme" :items="themeItems" orientation="horizontal" variant="card"
                    :ui="{ item: 'flex-1' }" />
            </UFormField>
        </section>

        <section class="flex flex-col gap-4 rounded-md border border-default bg-default p-4">
            <h2 class="text-base font-semibold text-highlighted">Copy &amp; defanging</h2>
            <USwitch v-model="defang" label="Defang copied values"
                description="Makes URLs, domains, IPs and email addresses in filled values unclickable, e.g. hxxps://evil[.]com. Templates can override this." />
        </section>

        <section class="flex flex-col gap-4 rounded-md border border-default bg-default p-4">
            <h2 class="text-base font-semibold text-highlighted">Date &amp; time</h2>
            <UFormField label="Time zone">
                <URadioGroup v-model="timeZone" :items="timeZoneItems" orientation="horizontal" variant="card"
                    :ui="{ item: 'flex-1' }" />
            </UFormField>
            <UFormField label="Format">
                <USelect v-model="dateTimePreset" :items="formatItems" class="w-full sm:w-64" />
            </UFormField>
            <div v-if="dateTimePreset === 'custom'" class="flex flex-col gap-4 sm:flex-row">
                <UFormField label="Date pattern" class="flex-1">
                    <UInput v-model.lazy="customDateFormat" class="w-full" :ui="{ base: 'font-mono' }" />
                </UFormField>
                <UFormField label="Time pattern" class="flex-1">
                    <UInput v-model.lazy="customTimeFormat" class="w-full" :ui="{ base: 'font-mono' }" />
                </UFormField>
            </div>
            <p v-if="dateTimePreset === 'custom'" class="text-xs text-muted">
                Tokens: <span class="font-mono">YYYY MM M DD D HH H hh h mm ss A</span>.
                Put other text in brackets, e.g. <span class="font-mono">[at]</span>.
            </p>
            <USwitch v-model="showZone" label="Show the time zone after the time" />
            <div class="rounded-md bg-elevated px-3 py-2 text-sm">
                <span class="text-muted">Example: </span>
                <span class="font-mono text-highlighted">{{ example }}</span>
            </div>
        </section>
    </div>
</template>
