<script setup lang="ts">
import { computed } from 'vue';
import { formatDate, formatTime } from '@/core/datetime';
import { SHORTCUTS } from '@/constants/shortcuts.constant';
import { useBackupStore } from '@/stores/backup.store';
import { useSettingsStore } from '@/stores/settings.store';

const backupStore = useBackupStore();
const settingsStore = useSettingsStore();

/**
 * The app version from package.json.
 */
const version = __APP_VERSION__;

/**
 * The last export in the analyst's date and time format, or "Never".
 */
const lastExported = computed(() => {
    const at = backupStore.state.lastExportedAt;
    if (at === null) return 'Never';
    const date = new Date(at);
    return `${formatDate(date, settingsStore.dateTimeSettings)} ${formatTime(date, settingsStore.dateTimeSettings)}`;
});

/**
 * The persistent-storage status in a few words.
 */
const persistenceText = computed(() => {
    switch (backupStore.persistence) {
        case 'persisted': return 'Persistent';
        case 'not-persisted': return 'Not persistent, the browser may clear it';
        case 'unsupported': return 'Not supported by this browser';
        default: return 'Checking…';
    }
});
</script>

<template>
    <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <h1 class="text-xl font-semibold text-highlighted">About</h1>

        <section class="flex flex-col gap-2 rounded-md border border-default bg-default p-4">
            <h2 class="text-base font-semibold text-highlighted">SOC-MATE</h2>
            <p class="text-sm text-muted">
                Templates for the sentences you write over and over: find a template, fill in its placeholders,
                copy the finished text and paste it anywhere.
            </p>
            <p class="text-sm"><span class="text-muted">Version</span> <span class="font-mono">{{ version }}</span></p>
        </section>

        <section class="flex flex-col gap-4 rounded-md border border-default bg-default p-4">
            <h2 class="text-base font-semibold text-highlighted">Keyboard shortcuts</h2>
            <dl class="flex flex-col gap-2 text-sm">
                <div v-for="shortcut in SHORTCUTS" :key="shortcut.keys.join('+')"
                    class="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
                    <dt class="flex shrink-0 items-center gap-1 sm:w-28">
                        <UKbd v-for="key in shortcut.keys" :key="key" :value="key" />
                    </dt>
                    <dd class="text-default">{{ shortcut.label }}</dd>
                </div>
            </dl>
        </section>

        <section class="flex flex-col gap-2 rounded-md border border-default bg-default p-4">
            <h2 class="text-base font-semibold text-highlighted">Privacy</h2>
            <ul class="flex list-disc flex-col gap-1 ps-5 text-sm text-default">
                <li>No account, no tracking, no analytics.</li>
                <li>Everything you type and copy stays in this browser.</li>
                <li>The only request the app makes is for the template file: the starter set from this site, or your team's URL.</li>
            </ul>
        </section>

        <section class="flex flex-col gap-4 rounded-md border border-default bg-default p-4">
            <h2 class="text-base font-semibold text-highlighted">Your data</h2>
            <p class="text-sm text-muted">
                Your templates, categories, settings and favourites are stored in this browser (IndexedDB).
                Clearing the site data or switching browsers removes them, so export a backup now and then.
            </p>
            <div class="flex flex-col gap-1 text-sm">
                <span><span class="text-muted">Storage:</span> {{ persistenceText }}</span>
                <span><span class="text-muted">Last export:</span> {{ lastExported }}</span>
            </div>
            <UButton label="Open settings" icon="i-lucide-settings" color="neutral" variant="outline"
                :to="{ name: 'settings' }" class="self-start" />
        </section>
    </div>
</template>
