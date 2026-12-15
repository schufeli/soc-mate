<script setup lang="ts">
import { computed, ref } from 'vue';
import { useNow } from '@vueuse/core';
import { useToast } from '@nuxt/ui/composables';
import { DATE_TIME_PRESETS } from '@/core/datetime.constant';
import { formatDate, formatTime } from '@/core/datetime';
import { useAppStore } from '@/stores/app.store';
import { useBackupStore } from '@/stores/backup.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useSourceStore } from '@/stores/source.store';
import type { ThemeMode } from '@/stores/app.store';
import type { Settings } from '@/core/settings';
import type { RadioGroupItem, SelectItem } from '@nuxt/ui';

const appStore = useAppStore();
const backupStore = useBackupStore();
const settingsStore = useSettingsStore();
const sourceStore = useSourceStore();
const toast = useToast();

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

/**
 * The defang switch's explanation. Kept here because vue-tsc misreads `//` in a static template attribute.
 */
const defangDescription = 'Makes URLs, domains, IPs and email addresses in filled values unclickable, e.g. hxxps://evil[.]com. Templates can override this.';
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

/**
 * Whether the export dialog is open.
 */
const isExportDialogOpen = ref(false);

/**
 * Whether the import dialog is open.
 */
const isImportDialogOpen = ref(false);

/**
 * A stored UTC time in the analyst's date and time format.
 */
function formatMoment(iso: string): string {
    const date = new Date(iso);
    return `${formatDate(date, settingsStore.dateTimeSettings)} ${formatTime(date, settingsStore.dateTimeSettings)}`;
}

/**
 * The last export in the analyst's date and time format, or "Never".
 */
const lastExported = computed(() => {
    const at = backupStore.state.lastExportedAt;
    return at === null ? 'Never' : formatMoment(at);
});

/**
 * The team URL as typed; loaded only with the Load button.
 */
const urlInput = ref(settingsStore.settings.templateUrl);

/**
 * Why the typed URL couldn't be used, or null.
 */
const urlError = ref<string | null>(null);

/**
 * Example and hint for the URL field. Kept here because vue-tsc misreads `//` in a static template attribute.
 */
const urlPlaceholder = 'https://example.com/team-templates.json';
const urlHelp = 'A template file on https://. The server must allow cross-origin requests (CORS). Your personal templates always stay.';

/**
 * When the file in use was fetched, or that the built-in copy is used.
 */
const sourceUpdated = computed(() => {
    if (sourceStore.fetchedAt) return formatMoment(sourceStore.fetchedAt);
    return sourceStore.file ? 'Built-in copy' : 'Not loaded yet';
});

/**
 * Why the last refresh failed, and which copy is used meanwhile.
 */
const sourceErrorText = computed(() => {
    if (!sourceStore.file) return `${sourceStore.error} No templates from this URL are available yet.`;
    return sourceStore.fetchedAt
        ? `${sourceStore.error} Using the copy from ${formatMoment(sourceStore.fetchedAt)}.`
        : `${sourceStore.error} Using the built-in copy.`;
});

/**
 * Fetches the typed URL and switches to it if its file can be read; otherwise shows why.
 */
async function loadUrl() {
    urlError.value = await sourceStore.setUrl(urlInput.value);
    if (urlError.value) return;
    urlInput.value = settingsStore.settings.templateUrl;
    toast.add({
        title: 'Template source changed',
        description: `${sourceStore.file?.templates.length ?? 0} templates from ${sourceStore.file?.name ?? 'the team URL'}`,
        icon: 'i-lucide-check',
        color: 'success',
        duration: 3000
    });
}

/**
 * Switches back to the default starter set.
 */
async function useStarterSet() {
    urlError.value = null;
    urlInput.value = '';
    await sourceStore.useStarterSet();
}

/**
 * What the persistent-storage status means for the analyst.
 */
const persistenceText = computed(() => {
    switch (backupStore.persistence) {
        case 'persisted': return 'Persistent: the browser won\'t clear your data on its own.';
        case 'not-persisted': return 'Not persistent: the browser may clear your data when space runs low. Export regularly.';
        case 'unsupported': return 'This browser doesn\'t support persistent storage. Export regularly.';
        default: return 'Checking…';
    }
});
</script>

<template>
    <div class="mx-auto flex w-full max-w-2xl flex-col gap-4">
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
            <USwitch v-model="defang" label="Defang copied values" :description="defangDescription" />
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
            <div v-if="dateTimePreset === 'custom'" class="flex flex-col gap-2">
                <div class="flex flex-col gap-4 sm:flex-row">
                    <UFormField label="Date pattern" class="flex-1">
                        <UInput v-model.lazy="customDateFormat" class="w-full" :ui="{ base: 'font-mono' }" />
                    </UFormField>
                    <UFormField label="Time pattern" class="flex-1">
                        <UInput v-model.lazy="customTimeFormat" class="w-full" :ui="{ base: 'font-mono' }" />
                    </UFormField>
                </div>
                <p class="text-xs text-muted">
                    Tokens: <span class="font-mono">YYYY MM M DD D HH H hh h mm ss A</span>.
                    Put other text in brackets, e.g. <span class="font-mono">[at]</span>.
                </p>
            </div>
            <USwitch v-model="showZone" label="Show the time zone after the time" />
            <div class="rounded-md bg-elevated px-3 py-2 text-sm">
                <span class="text-muted">Example: </span>
                <span class="font-mono text-highlighted">{{ example }}</span>
            </div>
        </section>

        <section class="flex flex-col gap-4 rounded-md border border-default bg-default p-4">
            <div class="flex flex-col gap-1">
                <h2 class="text-base font-semibold text-highlighted">Template source</h2>
                <p class="text-sm text-muted">
                    The library uses one template file: the SOC-MATE starter set, or a file your team hosts.
                    It is checked for updates every 15 minutes and kept for offline use.
                </p>
            </div>
            <div class="flex flex-col gap-3">
                <div class="flex flex-col gap-1 text-sm">
                    <div class="flex flex-wrap items-center gap-2">
                        <UBadge :label="sourceStore.isDefault ? 'Starter set' : 'Team URL'" color="neutral"
                            variant="subtle" size="sm" />
                        <span class="text-highlighted">{{ sourceStore.file?.name ?? 'No file loaded' }}</span>
                        <span v-if="sourceStore.file" class="text-muted">
                            {{ sourceStore.file.templates.length }} templates
                        </span>
                    </div>
                    <span class="break-all font-mono text-xs text-muted">{{ sourceStore.url }}</span>
                    <span><span class="text-muted">Last update:</span> {{ sourceUpdated }}</span>
                </div>
                <UAlert v-if="sourceStore.error" color="warning" variant="subtle" icon="i-lucide-cloud-off"
                    title="The template file couldn't be updated" :description="sourceErrorText" />
                <UCollapsible v-if="sourceStore.issues.length" class="flex flex-col gap-2">
                    <UButton :label="`${sourceStore.issues.length} problems found in the file`"
                        icon="i-lucide-triangle-alert" trailing-icon="i-lucide-chevron-down" color="warning"
                        variant="link" class="self-start p-0" />
                    <template #content>
                        <ul class="flex flex-col gap-1 text-xs text-muted">
                            <li v-for="(issue, index) in sourceStore.issues" :key="index">
                                <span class="font-mono">{{ issue.path }}</span>: {{ issue.message }}
                            </li>
                        </ul>
                    </template>
                </UCollapsible>
                <div class="flex flex-wrap gap-2">
                    <UButton label="Refresh now" icon="i-lucide-refresh-cw" color="neutral" variant="outline"
                        :loading="sourceStore.isLoading" @click="sourceStore.refresh()" />
                    <UButton v-if="!sourceStore.isDefault" label="Use starter set" icon="i-lucide-rotate-ccw"
                        color="neutral" variant="outline" @click="useStarterSet" />
                </div>
            </div>
            <UFormField label="Team URL" :help="urlHelp" :error="urlError ?? false" class="mt-2">
                <div class="flex flex-col gap-2 sm:flex-row">
                    <UInput v-model="urlInput" :placeholder="urlPlaceholder" class="min-w-0 flex-1"
                        :ui="{ base: 'font-mono' }" @keydown.enter="loadUrl" />
                    <UButton label="Load" icon="i-lucide-link" :loading="sourceStore.isLoading" @click="loadUrl" />
                </div>
            </UFormField>
        </section>

        <section class="flex flex-col gap-4 rounded-md border border-default bg-default p-4">
            <div class="flex flex-col gap-1">
                <h2 class="text-base font-semibold text-highlighted">Storage &amp; backup</h2>
                <p class="text-sm text-muted">
                    Your templates, categories, settings and favourites are kept in this browser only.
                    Export a backup to keep them safe or move them to another browser.
                </p>
            </div>
            <div class="flex flex-col gap-2 text-sm">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="text-muted">Last export:</span>
                    <span class="text-highlighted">{{ lastExported }}</span>
                    <UBadge v-if="backupStore.state.hasUnexportedChanges" label="Changes not exported yet"
                        color="warning" variant="subtle" size="sm" />
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <UIcon
                        :name="backupStore.persistence === 'persisted' ? 'i-lucide-shield-check' : 'i-lucide-shield-alert'"
                        class="size-4 shrink-0"
                        :class="backupStore.persistence === 'persisted' ? 'text-muted' : 'text-warning'" />
                    <span class="min-w-0 flex-1">{{ persistenceText }}</span>
                    <UButton v-if="backupStore.persistence === 'not-persisted'" label="Try again" color="neutral"
                        variant="outline" size="sm" @click="backupStore.requestPersistence()" />
                </div>
            </div>
            <div class="flex flex-wrap gap-2">
                <UButton label="Export…" icon="i-lucide-download" @click="isExportDialogOpen = true" />
                <UButton label="Import…" icon="i-lucide-upload" color="neutral" variant="outline"
                    @click="isImportDialogOpen = true" />
            </div>
        </section>

        <UModal v-model:open="isImportDialogOpen" title="Import"
            description="Templates are compared with your library before anything changes." :ui="{ content: 'max-w-2xl' }">
            <template #body>
                <ImportDialog @done="isImportDialogOpen = false" />
            </template>
        </UModal>

        <UModal v-model:open="isExportDialogOpen" title="Export" description="The file is saved to your downloads.">
            <template #body>
                <ExportDialog @done="isExportDialogOpen = false" />
            </template>
        </UModal>
    </div>
</template>
