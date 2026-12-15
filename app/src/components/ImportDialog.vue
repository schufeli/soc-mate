<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { defineShortcuts, useToast } from '@nuxt/ui/composables';
import { readImportFile } from '@/core/backup';
import { applyImport, mergeUsage, planImport } from '@/core/import';
import { useSettingsStore } from '@/stores/settings.store';
import { useTemplatesStore } from '@/stores/templates.store';
import { useUsageStore } from '@/stores/usage.store';
import type { ImportFile } from '@/core/backup';
import type { ImportChoice, ImportItem } from '@/core/import';
import type { RadioGroupItem } from '@nuxt/ui';

const emit = defineEmits<{
    /** The import was applied. */
    done: [];
}>();

const toast = useToast();
const settingsStore = useSettingsStore();
const templatesStore = useTemplatesStore();
const usageStore = useUsageStore();

/**
 * The chosen file.
 */
const file = ref<File | null>(null);

/**
 * The file as read, or why it was rejected.
 */
const result = ref<ImportFile | null>(null);

/**
 * The choice per conflicting template ID; Keep mine unless changed.
 */
const choices = ref<Record<string, ImportChoice>>({});

/**
 * Backup only: whether its settings replace the current ones.
 */
const restoreSettings = ref(true);

/**
 * Backup only: whether its favourites and usage are merged in.
 */
const restoreUsage = ref(true);

/**
 * A new file is read as text and checked; it is never rendered as HTML.
 */
watch(file, async value => {
    choices.value = {};
    result.value = value ? readImportFile(await value.text()) : null;
});

/**
 * What the import would do, compared with the current library.
 */
const plan = computed(() => result.value?.ok
    ? planImport(result.value.file, {
        templates: templatesStore.templates,
        categories: templatesStore.categories,
        personalIds: new Set(templatesStore.personal.map(template => template.id))
    })
    : null);

/**
 * The templates that need a choice.
 */
const conflicts = computed(() => plan.value?.items.filter(item => item.status === 'conflict') ?? []);

/**
 * How many templates are new, up to date, conflicting, or were skipped as invalid.
 */
const counts = computed(() => ({
    new: plan.value?.items.filter(item => item.status === 'new').length ?? 0,
    identical: plan.value?.items.filter(item => item.status === 'identical').length ?? 0,
    conflicts: conflicts.value.length,
    invalid: new Set(result.value?.issues
        .filter(issue => issue.severity === 'error' && /(^|\.)templates\[\d+\]/.test(issue.path))
        .map(issue => issue.path.replace(/\].*$/, ''))).size
}));

/**
 * Problems found in the file, as text.
 */
const issues = computed(() => result.value?.issues ?? []);

/**
 * The choices for one conflict; a starter template cannot be replaced.
 */
function choiceItems(item: ImportItem): RadioGroupItem[] {
    return [
        ...(item.conflictWith === 'personal' ? [{ label: 'Replace', value: 'replace' }] : []),
        { label: 'Keep mine', value: 'keep-mine' },
        { label: 'Keep both', value: 'keep-both' }
    ];
}

/**
 * Sets the same choice for every conflict; Replace keeps starter templates.
 */
function applyToAll(choice: ImportChoice) {
    choices.value = Object.fromEntries(conflicts.value.map(item => [
        item.template.id,
        choice === 'replace' && item.conflictWith === 'starter' ? 'keep-mine' : choice
    ]));
}

/**
 * Options for "Apply to all".
 */
const applyToAllItems = [
    { label: 'Replace all', value: 'replace' },
    { label: 'Keep mine for all', value: 'keep-mine' },
    { label: 'Keep both for all', value: 'keep-both' }
];

/**
 * Applies the import with the chosen resolutions.
 */
async function importFile() {
    const read = result.value;
    if (!read?.ok || !plan.value) return;
    const applied = applyImport(plan.value, choices.value, new Set(templatesStore.templates.map(template => template.id)));
    await templatesStore.importTemplates(applied.templates, applied.categories);
    if (read.kind === 'backup') {
        if (restoreSettings.value) await settingsStore.update(read.settings);
        if (restoreUsage.value) await usageStore.importUsage(mergeUsage(usageStore.usage, read.usage, applied.idMap));
    }
    const count = applied.templates.length;
    toast.add({ title: 'Imported', description: count === 1 ? '1 template' : `${count} templates`, icon: 'i-lucide-check', color: 'success', duration: 3000 });
    emit('done');
}

defineShortcuts({
    meta_enter: { usingInput: true, handler: () => { importFile(); } }
});
</script>

<template>
    <div class="flex flex-col gap-4">
        <UFileUpload v-model="file" accept=".json,application/json" label="Choose a file"
            description="A SOC-MATE template file or full backup (.json). It is read in this browser only."
            icon="i-lucide-file-json" class="w-full" />

        <UAlert v-if="result && !result.ok" color="error" variant="subtle" icon="i-lucide-circle-alert"
            title="This file can't be imported">
            <template #description>
                <ul class="flex flex-col gap-1">
                    <li v-for="(issue, index) in issues" :key="index"><span class="font-mono">{{ issue.path }}</span>: {{ issue.message }}</li>
                </ul>
            </template>
        </UAlert>

        <template v-if="result?.ok && plan">
            <p class="text-sm text-muted">
                {{ result.kind === 'backup' ? 'Full backup' : 'Template file' }}:
                {{ counts.new }} new, {{ counts.identical }} already up to date, {{ counts.conflicts }} conflicts<template
                    v-if="counts.invalid">, {{ counts.invalid }} skipped as invalid</template>.
            </p>

            <UCollapsible v-if="issues.length" class="flex flex-col gap-2">
                <UButton :label="`${issues.length} problems found in the file`" icon="i-lucide-triangle-alert"
                    trailing-icon="i-lucide-chevron-down" color="warning" variant="link" class="self-start p-0" />
                <template #content>
                    <ul class="flex flex-col gap-1 text-xs text-muted">
                        <li v-for="(issue, index) in issues" :key="index">
                            <span class="font-mono">{{ issue.path }}</span>: {{ issue.message }}
                        </li>
                    </ul>
                </template>
            </UCollapsible>

            <section v-if="conflicts.length" class="flex flex-col gap-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-sm font-semibold text-highlighted">Conflicts</h3>
                    <USelect :items="applyToAllItems" placeholder="Apply to all…" size="sm" class="w-48"
                        @update:model-value="applyToAll($event as ImportChoice)" />
                </div>
                <ul class="flex flex-col gap-2">
                    <li v-for="item in conflicts" :key="item.template.id"
                        class="flex flex-col gap-2 rounded-md border border-default p-3">
                        <div class="flex items-center gap-2">
                            <span class="min-w-0 flex-1 truncate text-sm">{{ item.template.title }}</span>
                            <UBadge :label="item.conflictWith === 'starter' ? 'Starter' : 'Personal'" color="neutral"
                                :variant="item.conflictWith === 'starter' ? 'subtle' : 'outline'" size="sm" />
                        </div>
                        <URadioGroup :model-value="choices[item.template.id] ?? 'keep-mine'" :items="choiceItems(item)"
                            orientation="horizontal" size="sm" :aria-label="`Resolve ${item.template.title}`"
                            @update:model-value="choices[item.template.id] = $event as ImportChoice" />
                    </li>
                </ul>
            </section>

            <section v-if="result.kind === 'backup'" class="flex flex-col gap-3">
                <USwitch v-model="restoreSettings" label="Restore settings"
                    description="Replaces the current defanging and date & time settings." />
                <USwitch v-model="restoreUsage" label="Restore favourites and usage"
                    description="Merged with the current ones: nothing is lost." />
            </section>

            <div class="flex items-center justify-end gap-3">
                <span class="flex items-center gap-1 text-xs text-muted"><UKbd value="meta" /> <UKbd value="enter" /></span>
                <UButton label="Import" icon="i-lucide-upload" @click="importFile" />
            </div>
        </template>
    </div>
</template>
