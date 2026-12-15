<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { buildLibrary } from '@/core/library';
import { useTemplatesStore } from '@/stores/templates.store';
import { useUsageStore } from '@/stores/usage.store';
import type { Template } from '@/core/template';
import type { CommandPaletteGroup, SelectItem } from '@nuxt/ui';

const props = defineProps<{
    /** ID of the template shown in the detail pane, marked in the list. */
    selectedId?: string;
}>();

const emit = defineEmits<{
    /** A template was chosen with Enter or a click. */
    select: [template: Template];
}>();

const templatesStore = useTemplatesStore();
const usageStore = useUsageStore();

/**
 * The wrapper element, used to reach the palette's search input.
 */
const root = useTemplateRef<HTMLElement>('root');

/**
 * The search text. Kept while templates are opened, so the analyst can go back to the results.
 */
const query = ref('');

/**
 * The category filter: `all`, a category ID, or `uncategorised`.
 */
const category = ref('all');

/**
 * Whether the category dialog is open.
 */
const isCategoryDialogOpen = ref(false);

/**
 * A filter on a category that was deleted goes back to all categories.
 */
watch(() => templatesStore.categories, categories => {
    if (category.value !== 'all' && category.value !== 'uncategorised' && !categories.some(item => item.id === category.value)) {
        category.value = 'all';
    }
});

/**
 * Category filter options; Uncategorised only appears when some template has no category.
 */
const categoryItems = computed<SelectItem[]>(() => [
    { label: 'All categories', value: 'all' },
    ...templatesStore.categories.map(item => ({ label: item.label, value: item.id })),
    ...(templatesStore.templates.some(template => !template.category) ? [{ label: 'Uncategorised', value: 'uncategorised' }] : [])
]);

/**
 * The palette groups: search results, or Favourites, Recently used and All templates.
 * Each item carries its template, for the trailing slot.
 */
const groups = computed<CommandPaletteGroup[]>(() => {
    const filter = { query: query.value, category: category.value === 'all' ? null : category.value === 'uncategorised' ? '' : category.value };
    return buildLibrary(templatesStore.search, usageStore.usage, filter).map(section => ({
        id: section.id,
        label: section.label,
        ignoreFilter: true,
        items: section.templates.map(template => ({
            label: template.title,
            description: templatesStore.categoryLabel(template.category),
            active: template.id === props.selectedId,
            template,
            onSelect: () => emit('select', template)
        }))
    }));
});

/**
 * Puts the cursor in the search box, keeping its text.
 */
function focusSearch() {
    const input = root.value?.querySelector('input');
    input?.focus();
    input?.select();
}

defineExpose({ focusSearch });
</script>

<template>
    <div ref="root" class="flex min-h-0 flex-col rounded-md border border-default bg-default">
        <div class="flex items-center gap-2 border-b border-default bg-elevated/50 px-3 py-2">
            <USelect v-model="category" :items="categoryItems" size="sm" class="min-w-0 flex-1"
                aria-label="Filter by category" />
            <UTooltip text="Manage categories">
                <UButton icon="i-lucide-tags" aria-label="Manage categories" size="sm" color="neutral" variant="ghost"
                    @click="isCategoryDialogOpen = true" />
            </UTooltip>
            <span class="shrink-0 text-xs text-muted">{{ templatesStore.templates.length }} templates</span>
            <UButton icon="i-lucide-plus" label="New" aria-label="New template" size="sm" color="neutral" variant="outline"
                :to="{ name: 'library-new' }" />
        </div>
        <UCommandPalette v-model:search-term="query" :groups="groups" placeholder="Search templates  ( / )"
            icon="i-lucide-search" :autofocus="false" class="min-h-0 flex-1"
            :ui="{ input: '[&>input]:h-11', itemDescription: 'text-xs' }">
            <template #item-trailing="{ item }">
                <UIcon v-if="usageStore.isFavourite(item.template.id)" name="i-lucide-star" class="size-4 text-muted"
                    aria-label="Favourite" />
                <UBadge v-if="templatesStore.sourceOf(item.template.id) === 'personal'" label="Personal" color="neutral"
                    variant="outline" size="sm" />
                <UBadge v-else label="Starter" color="neutral" variant="subtle" size="sm" />
            </template>
            <template #empty="{ searchTerm }">
                <UEmpty icon="i-lucide-search-x" variant="naked" title="No templates found"
                    :description="searchTerm ? 'Try another word or check the category filter.' : 'No templates in this category.'" />
            </template>
        </UCommandPalette>

        <UModal v-model:open="isCategoryDialogOpen" title="Categories"
            description="Rename or delete your own categories. Starter categories can't be changed.">
            <template #body>
                <CategoryManager />
            </template>
        </UModal>
    </div>
</template>
