<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { buildLibrary } from '@/core/library';
import { FIRST_START_SHORTCUTS } from '@/constants/shortcuts.constant';
import { useAppStore } from '@/stores/app.store';
import { useSourceStore } from '@/stores/source.store';
import { useTemplatesStore } from '@/stores/templates.store';
import { useUsageStore } from '@/stores/usage.store';
import type { Template, TemplateSource } from '@/core/template';
import type { LibrarySourceFilter } from '@/stores/app.store';
import type { CommandPaletteGroup, DropdownMenuItem, SelectItem } from '@nuxt/ui';

const props = defineProps<{
    /** ID of the template shown in the detail pane, marked in the list. */
    selectedId?: string;
}>();

const emit = defineEmits<{
    /** A template was chosen with Enter or a click. */
    select: [template: Template];
}>();

const appStore = useAppStore();
const sourceStore = useSourceStore();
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
 * Source filter options; the template URL's is named after the source in use.
 */
const sourceItems = computed<{ label: string; value: LibrarySourceFilter }[]>(() => [
    { label: sourceStore.isDefault ? 'Starter' : 'Team', value: 'source' },
    { label: 'Personal', value: 'personal' },
    { label: 'Customised', value: 'customised' },
    { label: 'Updated', value: 'updated' }
]);

/**
 * What the source filter shows: All sources, the one selected source, or how many are selected.
 */
const sourceLabel = computed(() => {
    const selected = appStore.librarySources;
    if (selected.length === 0) return 'All sources';
    if (selected.length === 1) return sourceItems.value.find(item => item.value === selected[0])?.label;
    return `${selected.length} sources`;
});

/**
 * The source filter as the library expects it; `source` becomes the starter set or the team URL.
 */
const sourceFilter = computed<(TemplateSource | 'updated')[]>(() => appStore.librarySources
    .map(source => source === 'source' ? (sourceStore.isDefault ? 'starter' : 'team') : source));

/**
 * Whether the category dialog is open.
 */
const isCategoryDialogOpen = ref(false);

/**
 * Whether the import dialog is open.
 */
const isImportDialogOpen = ref(false);

/**
 * Whether the export dialog is open.
 */
const isExportDialogOpen = ref(false);

/**
 * The ⋯ menu: categories, then import and export.
 */
const moreItems: DropdownMenuItem[][] = [
    [{ label: 'Manage categories', icon: 'i-lucide-tags', onSelect: () => { isCategoryDialogOpen.value = true; } }],
    [
        { label: 'Import…', icon: 'i-lucide-upload', onSelect: () => { isImportDialogOpen.value = true; } },
        { label: 'Export…', icon: 'i-lucide-download', onSelect: () => { isExportDialogOpen.value = true; } }
    ]
];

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
 * The library sections for the current search and filters.
 */
const sections = computed(() => buildLibrary(templatesStore.search, usageStore.usage, {
    query: query.value,
    category: category.value === 'all' ? null : category.value === 'uncategorised' ? '' : category.value,
    sources: sourceFilter.value
}, templatesStore.sourceOf, templatesStore.isUpdated));

/**
 * How many templates match, and of how many, for the list footer.
 */
const countText = computed(() => {
    const total = templatesStore.templates.length;
    const matching = sections.value.find(section => section.id === 'all' || section.id === 'results')?.templates.length ?? 0;
    return matching === total ? `${total} templates` : `${matching} of ${total} templates`;
});

/**
 * The palette groups: search results, or Favourites, Recently used and All templates.
 * Each item carries its template, for the trailing slot.
 */
const groups = computed<CommandPaletteGroup[]>(() => {
    return sections.value.map(section => ({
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
        <UAlert v-if="!appStore.isHintDismissed" color="neutral" variant="subtle" icon="i-lucide-keyboard"
            title="Works with the keyboard" close class="rounded-none border-b border-default"
            :ui="{ root: 'ring-0' }" @update:open="appStore.dismissHint()">
            <template #description>
                <span class="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span v-for="shortcut in FIRST_START_SHORTCUTS" :key="shortcut.label" class="flex items-center gap-1">
                        <UKbd v-for="key in shortcut.keys" :key="key" :value="key" /> {{ shortcut.label }}
                    </span>
                </span>
            </template>
        </UAlert>
        <div class="flex items-center gap-2 border-b border-default bg-elevated/50 px-3 py-2">
            <USelect v-model="category" :items="categoryItems" size="sm" class="min-w-0 flex-1"
                aria-label="Filter by category" />
            <USelect :model-value="appStore.librarySources" :items="sourceItems" multiple size="sm"
                class="w-32 shrink-0" aria-label="Filter by source"
                @update:model-value="appStore.setLibrarySources($event as LibrarySourceFilter[])">
                {{ sourceLabel }}
            </USelect>
            <UDropdownMenu :items="moreItems">
                <UButton icon="i-lucide-ellipsis" aria-label="More actions" size="sm" color="neutral" variant="ghost" />
            </UDropdownMenu>
            <UButton icon="i-lucide-plus" label="New" aria-label="New template" size="sm" color="neutral" variant="outline"
                :to="{ name: 'library-new' }" />
        </div>
        <UCommandPalette v-model:search-term="query" :groups="groups" placeholder="Search templates  ( / )"
            icon="i-lucide-search" :autofocus="false" class="min-h-0 flex-1"
            :ui="{ input: '[&>input]:h-11', itemDescription: 'text-xs' }">
            <template #item-trailing="{ item }">
                <UIcon v-if="usageStore.isFavourite(item.template.id)" name="i-lucide-star" class="size-4 text-muted"
                    aria-label="Favourite" />
                <UIcon v-if="templatesStore.isUpdated(item.template.id)" name="i-lucide-git-compare"
                    class="size-4 text-muted" :aria-label="`${sourceStore.isDefault ? 'Starter' : 'Team'} version updated`" />
                <SourceBadge :source="templatesStore.sourceOf(item.template.id)" />
            </template>
            <template #empty="{ searchTerm }">
                <UEmpty icon="i-lucide-search-x" variant="naked" title="No templates found"
                    :description="searchTerm ? 'Try another word or check the filters.' : 'No templates match these filters.'" />
            </template>
            <template #footer>
                <span class="text-xs text-muted">{{ countText }}</span>
            </template>
        </UCommandPalette>

        <UModal v-model:open="isCategoryDialogOpen" title="Categories"
            description="Rename or delete your own categories. Starter categories can't be changed.">
            <template #body>
                <CategoryManager />
            </template>
        </UModal>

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
