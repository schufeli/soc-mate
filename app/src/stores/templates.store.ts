import { computed, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { createCategory, sortCategories } from '@/core/category';
import { parsePersonalCategories, parsePersonalTemplates, parseTemplateFile } from '@/core/parser';
import { createTemplateSearch } from '@/core/search';
import { useAppStore } from '@/stores/app.store';
import { useBackupStore } from '@/stores/backup.store';
import { useFillStore } from '@/stores/fill.store';
import { useUsageStore } from '@/stores/usage.store';
import { dexieStorage } from '@/storage/dexieStorage';
import starterSet from '@/../public/default-templates.json';
import type { Category, Template } from '@/core/template';
import type { ParseIssue } from '@/core/parser';

/**
 * Where a template comes from: the built-in starter set, or written by the analyst.
 */
export type TemplateSource = 'starter' | 'personal';

export const useTemplatesStore = defineStore('templates', () => {
    /**
     * The starter set, built into the app so it works offline from the first start.
     */
    const parsed = parseTemplateFile(starterSet);

    /**
     * The starter templates; read-only.
     */
    const starter = parsed.ok ? parsed.file.templates : [];

    /**
     * The analyst's own templates, kept in the browser storage.
     */
    const personal = shallowRef<Template[]>([]);

    /**
     * All templates the analyst can use: the personal ones, then the starter set.
     */
    const templates = computed(() => {
        const personalIds = new Set(personal.value.map(template => template.id));
        return [...personal.value, ...starter.filter(template => !personalIds.has(template.id))];
    });

    /**
     * The starter set's categories; read-only.
     */
    const starterCategories = parsed.ok ? parsed.file.categories : [];

    /**
     * The analyst's own categories, kept in the browser storage.
     */
    const personalCategories = shallowRef<Category[]>([]);

    /**
     * All categories for the filter, the editor and the template header, sorted by label.
     */
    const categories = computed(() => sortCategories([...starterCategories, ...personalCategories.value]));

    /**
     * Problems found in the starter set; logged once, since only the developer can fix them.
     */
    const issues = shallowRef<ParseIssue[]>(parsed.issues);
    if (parsed.issues.length) console.warn('Starter set issues', parsed.issues);

    /**
     * Typo-tolerant search over the current templates.
     */
    const search = computed(() => createTemplateSearch(templates.value));

    /**
     * Reads the personal templates and categories; unreadable ones are dropped.
     */
    async function load() {
        try {
            const [storedTemplates, storedCategories] = await Promise.all([dexieStorage.loadTemplates(), dexieStorage.loadCategories()]);
            personal.value = parsePersonalTemplates(storedTemplates);
            const starterIds = new Set(starterCategories.map(category => category.id));
            personalCategories.value = parsePersonalCategories(storedCategories).filter(category => !starterIds.has(category.id));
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
     * Where a template comes from.
     */
    function sourceOf(id: string): TemplateSource {
        return personal.value.some(template => template.id === id) ? 'personal' : 'starter';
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
        personalCategories.value = [...personalCategories.value, category];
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
        personalCategories.value = personalCategories.value.map(category => category.id === id ? next : category);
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
        personalCategories.value = personalCategories.value.filter(category => category.id !== id);
        try {
            await Promise.all(moved.map(template => dexieStorage.saveTemplate(template)));
            await dexieStorage.deleteCategory(id);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Saves a personal template, new or edited. When its ID changed, the old one is removed
     * and its favourite and recent use move to the new ID. Filled values start fresh.
     */
    async function save(template: Template, previousId?: string) {
        const renamedFrom = previousId !== undefined && previousId !== template.id ? previousId : undefined;
        personal.value = [...personal.value.filter(item => item.id !== template.id && item.id !== renamedFrom), template];
        useFillStore().reset(template.id);
        if (renamedFrom) useFillStore().reset(renamedFrom);
        try {
            await dexieStorage.saveTemplate(template);
            if (renamedFrom) await dexieStorage.deleteTemplate(renamedFrom);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
        if (renamedFrom) await useUsageStore().rename(renamedFrom, template.id);
    }

    /**
     * Saves imported templates (new or replacing personal ones) and adds the imported categories.
     */
    async function importTemplates(imported: Template[], newCategories: Category[]) {
        const ids = new Set(imported.map(template => template.id));
        personal.value = [...personal.value.filter(template => !ids.has(template.id)), ...imported];
        personalCategories.value = [...personalCategories.value, ...newCategories];
        ids.forEach(id => useFillStore().reset(id));
        try {
            await Promise.all([
                ...imported.map(template => dexieStorage.saveTemplate(template)),
                ...newCategories.map(category => dexieStorage.saveCategory(category))
            ]);
            if (imported.length || newCategories.length) await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Deletes a personal template with its usage and filled values.
     */
    async function remove(id: string) {
        personal.value = personal.value.filter(template => template.id !== id);
        useFillStore().reset(id);
        try {
            await dexieStorage.deleteTemplate(id);
            await useBackupStore().markChanged();
        } catch (err) {
            useAppStore().setStorageError(err);
        }
        await useUsageStore().forget(id);
    }

    return {
        templates, personal, categories, personalCategories, issues, search, load, getById, sourceOf, categoryLabel, save, remove,
        isPersonalCategory, templateCountIn, addCategory, renameCategory, removeCategory, importTemplates
    };
});
