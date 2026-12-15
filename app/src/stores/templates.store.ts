import { computed, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import { parsePersonalTemplates, parseTemplateFile } from '@/core/parser';
import { createTemplateSearch } from '@/core/search';
import { useAppStore } from '@/stores/app.store';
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
     * The categories for the filter and the template header.
     */
    const categories = shallowRef<Category[]>(parsed.ok ? parsed.file.categories : []);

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
     * Reads the personal templates; unreadable ones are dropped.
     */
    async function load() {
        try {
            personal.value = parsePersonalTemplates(await dexieStorage.loadTemplates());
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
        } catch (err) {
            useAppStore().setStorageError(err);
        }
        if (renamedFrom) await useUsageStore().rename(renamedFrom, template.id);
    }

    /**
     * Deletes a personal template with its usage and filled values.
     */
    async function remove(id: string) {
        personal.value = personal.value.filter(template => template.id !== id);
        useFillStore().reset(id);
        try {
            await dexieStorage.deleteTemplate(id);
        } catch (err) {
            useAppStore().setStorageError(err);
        }
        await useUsageStore().forget(id);
    }

    return { templates, categories, issues, search, load, getById, sourceOf, categoryLabel, save, remove };
});
