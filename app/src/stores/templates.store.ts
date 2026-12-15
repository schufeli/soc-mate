import { computed, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { createCategory, sortCategories } from '@/core/category';
import { parsePersonalCategories, parsePersonalTemplates } from '@/core/parser';
import { isSourceUpdated } from '@/core/compare';
import { templateFingerprint } from '@/core/fingerprint';
import { createTemplateSearch } from '@/core/search';
import { useAppStore } from '@/stores/app.store';
import { useBackupStore } from '@/stores/backup.store';
import { useFillStore } from '@/stores/fill.store';
import { useSourceStore } from '@/stores/source.store';
import { useUsageStore } from '@/stores/usage.store';
import { dexieStorage } from '@/storage/dexieStorage';
import type { Category, StoredTemplate, Template, TemplateSource } from '@/core/template';

export const useTemplatesStore = defineStore('templates', () => {
    const sourceStore = useSourceStore();

    /**
     * The templates from the template URL (starter set or team); read-only.
     */
    const starter = computed(() => sourceStore.file?.templates ?? []);

    /**
     * The templates from the template URL by ID.
     */
    const starterById = computed(() => new Map(starter.value.map(template => [template.id, template])));

    /**
     * The analyst's own templates, kept in the browser storage.
     */
    const personal = shallowRef<Template[]>([]);

    /**
     * For customised copies: the fingerprint of the starter/team version each was made from, by ID.
     */
    const basedOn = shallowRef(new Map<string, string>());

    /**
     * All templates the analyst can use: the personal ones, then the ones from the template URL.
     */
    const templates = computed(() => {
        const personalIds = new Set(personal.value.map(template => template.id));
        return [...personal.value, ...starter.value.filter(template => !personalIds.has(template.id))];
    });

    /**
     * The categories from the template URL; read-only.
     */
    const starterCategories = computed(() => sourceStore.file?.categories ?? []);

    /**
     * The analyst's own categories as stored, including any whose ID the template URL now uses.
     */
    const storedCategories = shallowRef<Category[]>([]);

    /**
     * The analyst's own categories; one with the same ID as a category from the template URL is hidden.
     */
    const personalCategories = computed(() => {
        const sourceIds = new Set(starterCategories.value.map(category => category.id));
        return storedCategories.value.filter(category => !sourceIds.has(category.id));
    });

    /**
     * All categories for the filter, the editor and the template header, sorted by label.
     */
    const categories = computed(() => sortCategories([...starterCategories.value, ...personalCategories.value]));

    /**
     * Problems found in the file from the template URL; shown in Settings.
     */
    const issues = computed(() => sourceStore.issues);

    /**
     * Typo-tolerant search over the current templates.
     */
    const search = computed(() => createTemplateSearch(templates.value));

    /**
     * Reads the personal templates and categories; unreadable ones are dropped.
     */
    async function load() {
        try {
            const [storedTemplates, storedCategoryRows] = await Promise.all([dexieStorage.loadTemplates(), dexieStorage.loadCategories()]);
            const rows = parsePersonalTemplates(storedTemplates);
            personal.value = rows.map(row => row.template);
            basedOn.value = new Map(rows.flatMap(row => row.basedOn ? [[row.template.id, row.basedOn] as const] : []));
            storedCategories.value = parsePersonalCategories(storedCategoryRows);
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Finds a template by its ID.
     */
    function getById(id: string): Template | undefined {
        return templates.value.find(template => template.id === id);
    }

    /**
     * Where a template comes from. A personal template with the ID of a starter/team template is its customised copy.
     */
    function sourceOf(id: string): TemplateSource {
        if (personal.value.some(template => template.id === id)) return starterById.value.has(id) ? 'customised' : 'personal';
        return sourceStore.isDefault ? 'starter' : 'team';
    }

    /**
     * The starter/team version of a template, also when a customised copy is shown instead.
     */
    function sourceTemplate(id: string): Template | undefined {
        return starterById.value.get(id);
    }

    /**
     * Whether the starter/team version of a customised copy changed since the copy was made.
     */
    function isUpdated(id: string): boolean {
        const source = starterById.value.get(id);
        const mine = source && personal.value.find(template => template.id === id);
        return !!mine && isSourceUpdated(mine, source, basedOn.value.get(id));
    }

    /**
     * Keeps a customised copy as it is after its starter/team version changed: it is now based on
     * the current version, so the notice goes away until the next change. The fingerprint is never
     * exported, so this is not an unexported change.
     */
    async function keepMine(id: string) {
        const source = starterById.value.get(id);
        const mine = personal.value.find(template => template.id === id);
        if (!source || !mine) return;
        const row: StoredTemplate = { ...mine, basedOn: templateFingerprint(source) };
        rememberBasedOn([row]);
        try {
            await dexieStorage.saveTemplate(row);
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * A personal template as it is stored. One with the ID of a starter/team template keeps the
     * fingerprint it was based on, or gets the current version's when it has none yet.
     */
    function toStored(template: Template): StoredTemplate {
        const base = starterById.value.get(template.id);
        if (!base) return template;
        return { ...template, basedOn: basedOn.value.get(template.id) ?? templateFingerprint(base) };
    }

    /**
     * Keeps the fingerprints of saved templates; removed IDs lose theirs.
     */
    function rememberBasedOn(saved: StoredTemplate[], removedIds: string[] = []) {
        const next = new Map(basedOn.value);
        removedIds.forEach(id => next.delete(id));
        saved.forEach(row => { if (row.basedOn) next.set(row.id, row.basedOn); else next.delete(row.id); });
        basedOn.value = next;
    }

    /**
     * The label of a category, or "Uncategorised".
     */
    function categoryLabel(id: string | undefined): string {
        return categories.value.find(category => category.id === id)?.label ?? 'Uncategorised';
    }

    /**
     * Whether a category is the analyst's own, which can be renamed and deleted.
     */
    function isPersonalCategory(id: string): boolean {
        return personalCategories.value.some(category => category.id === id);
    }

    /**
     * How many templates are in a category.
     */
    function templateCountIn(categoryId: string): number {
        return templates.value.filter(template => template.category === categoryId).length;
    }

    /**
     * Creates a personal category; its ID is made from the label. The label must be checked first.
     */
    async function addCategory(label: string): Promise<Category> {
        const category = createCategory(label, categories.value);
        storedCategories.value = [...storedCategories.value, category];
        try {
            await dexieStorage.saveCategory(category);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
        return category;
    }

    /**
     * Changes a personal category's label; its ID stays, so its templates need no change.
     */
    async function renameCategory(id: string, label: string) {
        const current = personalCategories.value.find(category => category.id === id);
        if (!current) return;
        const next = { ...current, label: label.trim() };
        storedCategories.value = storedCategories.value.map(category => category.id === id ? next : category);
        try {
            await dexieStorage.saveCategory(next);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Deletes a personal category; its templates become Uncategorised.
     */
    async function removeCategory(id: string) {
        if (!isPersonalCategory(id)) return;
        const moved = personal.value.filter(template => template.category === id).map(template => {
            const next = { ...template };
            delete next.category;
            return next;
        });
        const movedIds = new Set(moved.map(template => template.id));
        personal.value = [...personal.value.filter(template => !movedIds.has(template.id)), ...moved];
        storedCategories.value = storedCategories.value.filter(category => category.id !== id);
        try {
            await Promise.all(moved.map(template => dexieStorage.saveTemplate(toStored(template))));
            await dexieStorage.deleteCategory(id);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Saves a personal template, new or edited; with the ID of a starter/team template it is a
     * customised copy. When its ID changed, the old one is removed and its favourite and recent use
     * move to the new ID. Filled values start fresh.
     */
    async function save(template: Template, previousId?: string) {
        const renamedFrom = previousId !== undefined && previousId !== template.id ? previousId : undefined;
        const row = toStored(template);
        rememberBasedOn([row], renamedFrom ? [renamedFrom] : []);
        personal.value = [...personal.value.filter(item => item.id !== template.id && item.id !== renamedFrom), template];
        useFillStore().reset(template.id);
        if (renamedFrom) useFillStore().reset(renamedFrom);
        try {
            await dexieStorage.saveTemplate(row);
            if (renamedFrom) await dexieStorage.deleteTemplate(renamedFrom);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
        if (renamedFrom) await useUsageStore().rename(renamedFrom, template.id);
    }

    /**
     * Saves imported templates (new, replacing personal ones, or as customised copies of starter/team
     * templates) and adds the imported categories.
     */
    async function importTemplates(imported: Template[], newCategories: Category[]) {
        const ids = new Set(imported.map(template => template.id));
        const rows = imported.map(toStored);
        rememberBasedOn(rows);
        personal.value = [...personal.value.filter(template => !ids.has(template.id)), ...imported];
        storedCategories.value = [...storedCategories.value, ...newCategories];
        ids.forEach(id => useFillStore().reset(id));
        try {
            await Promise.all([
                ...rows.map(row => dexieStorage.saveTemplate(row)),
                ...newCategories.map(category => dexieStorage.saveCategory(category))
            ]);
            if (imported.length || newCategories.length) await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Deletes a personal template with its usage and filled values. For a customised copy this
     * reverts to the starter/team version, which keeps the usage (same ID).
     */
    async function remove(id: string) {
        const isRevert = sourceOf(id) === 'customised';
        personal.value = personal.value.filter(template => template.id !== id);
        rememberBasedOn([], [id]);
        useFillStore().reset(id);
        try {
            await dexieStorage.deleteTemplate(id);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
        if (!isRevert) await useUsageStore().forget(id);
    }

    return {
        templates, personal, categories, personalCategories, issues, search, load, getById, sourceOf, sourceTemplate, categoryLabel,
        save, remove, isUpdated, keepMine, isPersonalCategory, templateCountIn, addCategory, renameCategory, removeCategory, importTemplates
    };
});
