import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { useNow } from '@vueuse/core';
import { DEFAULT_BACKUP_STATE, isBackupDue, parseBackupState } from '@/core/backup';
import { useAppStore } from '@/stores/app.store';
import { useTemplatesStore } from '@/stores/templates.store';
import { dexieStorage } from '@/storage/dexieStorage';
import type { BackupState } from '@/core/backup';

/**
 * Whether the browser keeps this site's data until the analyst clears it.
 * 'unknown' until the browser has answered.
 */
export type Persistence = 'unknown' | 'persisted' | 'not-persisted' | 'unsupported';

export const useBackupStore = defineStore('backup', () => {
    /**
     * When the analyst last exported, and whether personal data changed since.
     */
    const state = ref<BackupState>({ ...DEFAULT_BACKUP_STATE });

    /**
     * The browser's answer to the persistent-storage request.
     */
    const persistence = ref<Persistence>('unknown');

    /**
     * Whether the analyst chose "Later" on the reminder; in memory only, so it returns on the next start.
     */
    const isReminderDismissed = ref(false);

    /**
     * The current moment, updated hourly, so an app left open for days still shows the reminder.
     */
    const now = useNow({ interval: 60 * 60 * 1000 });

    /**
     * Whether the backup reminder is shown: unexported changes, an old or no export,
     * something personal to export, and not dismissed.
     */
    const isReminderDue = computed(() => {
        const templatesStore = useTemplatesStore();
        const hasPersonal = templatesStore.personal.length > 0 || templatesStore.personalCategories.length > 0;
        return hasPersonal && !isReminderDismissed.value && isBackupDue(state.value, now.value);
    });

    /**
     * Reads the stored backup state; anything missing or invalid falls back to the default.
     */
    async function load() {
        try {
            state.value = parseBackupState(await dexieStorage.loadBackupState());
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Changes the backup state and saves it.
     */
    async function update(patch: Partial<BackupState>) {
        state.value = { ...state.value, ...patch };
        try {
            await dexieStorage.saveBackupState({ ...state.value });
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Notes that personal templates or categories changed; saved only the first time after an export.
     */
    async function markChanged() {
        if (state.value.hasUnexportedChanges) return;
        await update({ hasUnexportedChanges: true });
    }

    /**
     * Notes a successful export (either kind) at the current UTC time.
     */
    async function markExported() {
        await update({ lastExportedAt: new Date().toISOString(), hasUnexportedChanges: false });
    }

    /**
     * Hides the reminder until the next start.
     */
    function dismissReminder() {
        isReminderDismissed.value = true;
    }

    /**
     * Asks the browser to keep this site's data. Chromium decides on its own, without a prompt.
     */
    async function requestPersistence() {
        if (!navigator.storage?.persist) {
            persistence.value = 'unsupported';
            return;
        }
        try {
            const isPersisted = await navigator.storage.persisted() || await navigator.storage.persist();
            persistence.value = isPersisted ? 'persisted' : 'not-persisted';
        } catch (err) {
            console.error(err);
            persistence.value = 'not-persisted';
        }
    }

    return { state, persistence, isReminderDue, load, markChanged, markExported, dismissReminder, requestPersistence };
});
