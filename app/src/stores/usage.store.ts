import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { parseUsage } from '@/core/usage';
import { useAppStore } from '@/stores/app.store';
import { dexieStorage } from '@/storage/dexieStorage';
import type { TemplateUsage } from '@/core/usage';

export const useUsageStore = defineStore('usage', () => {
    /**
     * Favourites, last use and use count per template; local only, used only for sorting.
     */
    const usage = ref<TemplateUsage[]>([]);

    /**
     * Usage by template ID, for quick lookups while rendering the list.
     */
    const usageById = computed(() => new Map(usage.value.map(entry => [entry.templateId, entry])));

    /**
     * Reads the stored usage; unreadable records are dropped.
     */
    async function load() {
        try {
            usage.value = parseUsage(await dexieStorage.loadUsage());
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Applies a change to one template's usage record, creating it if needed, and saves it.
     */
    async function change(templateId: string, apply: (entry: TemplateUsage) => TemplateUsage) {
        const current = usageById.value.get(templateId) ?? { templateId, favourite: false, useCount: 0 };
        const next = apply({ ...current });
        usage.value = [...usage.value.filter(entry => entry.templateId !== templateId), next];
        try {
            await dexieStorage.saveUsage(next);
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Whether a template is pinned to the top of the library.
     */
    function isFavourite(templateId: string): boolean {
        return usageById.value.get(templateId)?.favourite ?? false;
    }

    /**
     * Pins a template to the top of the library, or unpins it.
     */
    function toggleFavourite(templateId: string) {
        return change(templateId, entry => ({ ...entry, favourite: !entry.favourite }));
    }

    /**
     * Records that a template was copied, for Recently used.
     */
    function recordUse(templateId: string) {
        return change(templateId, entry => ({ ...entry, lastUsed: new Date().toISOString(), useCount: entry.useCount + 1 }));
    }

    /**
     * Moves a template's usage to its new ID after the ID was changed in the editor.
     */
    async function rename(oldId: string, newId: string) {
        const current = usageById.value.get(oldId);
        if (!current) return;
        const next = { ...current, templateId: newId };
        usage.value = [...usage.value.filter(entry => entry.templateId !== oldId && entry.templateId !== newId), next];
        try {
            await dexieStorage.saveUsage(next);
            await dexieStorage.deleteUsage(oldId);
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Removes the usage of a deleted template.
     */
    async function forget(templateId: string) {
        if (!usageById.value.has(templateId)) return;
        usage.value = usage.value.filter(entry => entry.templateId !== templateId);
        try {
            await dexieStorage.deleteUsage(templateId);
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Saves usage records merged from an imported backup.
     */
    async function importUsage(records: TemplateUsage[]) {
        const ids = new Set(records.map(entry => entry.templateId));
        usage.value = [...usage.value.filter(entry => !ids.has(entry.templateId)), ...records];
        try {
            await Promise.all(records.map(entry => dexieStorage.saveUsage(entry)));
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    return { usage, load, isFavourite, toggleFavourite, recordUse, rename, forget, importUsage };
});
