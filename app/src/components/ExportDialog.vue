<script setup lang="ts">
import { computed, ref } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { buildBackup, buildTemplateFile } from '@/core/backup';
import { useBackupStore } from '@/stores/backup.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useTemplatesStore } from '@/stores/templates.store';
import { useUsageStore } from '@/stores/usage.store';
import type { RadioGroupItem } from '@nuxt/ui';

const emit = defineEmits<{
    /** The file was exported. */
    done: [];
}>();

const toast = useToast();
const backupStore = useBackupStore();
const settingsStore = useSettingsStore();
const templatesStore = useTemplatesStore();
const usageStore = useUsageStore();

/**
 * Whether there is anything for a templates-only export.
 */
const hasPersonal = computed(() => templatesStore.personal.length > 0);

/**
 * The chosen export; Full backup when there are no personal templates yet.
 */
const kind = ref<'templates' | 'backup'>(hasPersonal.value ? 'templates' : 'backup');

/**
 * The two export choices.
 */
const kindItems = computed<RadioGroupItem[]>(() => [
    {
        label: 'Templates only',
        description: hasPersonal.value
            ? `${templatesStore.personal.length} personal templates and their categories, as a template file to share or host as a team URL.`
            : 'There are no personal templates yet.',
        value: 'templates',
        disabled: !hasPersonal.value
    },
    {
        label: 'Full backup',
        description: 'Personal templates, categories, settings, favourites and usage, to restore in another browser.',
        value: 'backup'
    }
]);

/**
 * Offers a JSON value as a file download; nothing leaves the browser.
 */
function download(value: unknown, filename: string) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

/**
 * Builds the chosen file, downloads it and notes the export for the backup reminder.
 * The date in the file name is the UTC date.
 */
function exportFile() {
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const file = buildTemplateFile(templatesStore.personal, templatesStore.personalCategories, templatesStore.categories, now);
    if (kind.value === 'templates') {
        download(file, `soc-mate-templates-${date}.json`);
    } else {
        download(buildBackup(file, settingsStore.settings, usageStore.usage, now), `soc-mate-backup-${date}.json`);
    }
    void backupStore.markExported();
    toast.add({ title: 'Exported', description: kind.value === 'templates' ? 'Templates only' : 'Full backup', icon: 'i-lucide-check', color: 'success', duration: 2000 });
    emit('done');
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <URadioGroup v-model="kind" :items="kindItems" variant="card" />
        <div class="flex justify-end">
            <UButton label="Export" icon="i-lucide-download" @click="exportFile" />
        </div>
    </div>
</template>
