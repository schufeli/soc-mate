<script setup lang="ts">
import { computed, ref } from 'vue';
import { validateCategoryLabel } from '@/core/category';
import { useTemplatesStore } from '@/stores/templates.store';
import type { Category } from '@/core/template';

const templatesStore = useTemplatesStore();

/**
 * Labels being typed for personal categories, by ID; saved on blur or Enter.
 */
const labels = ref<Record<string, string>>({});

/**
 * The label typed for a new category.
 */
const newLabel = ref('');

/**
 * Whether Add was pressed with an invalid label, so its error is shown.
 */
const isAddAttempted = ref(false);

/**
 * The category whose delete confirmation is shown, if any.
 */
const confirmingId = ref<string | null>(null);

/**
 * The problem with the new category's label, once Add was pressed.
 */
const newLabelError = computed(() => isAddAttempted.value ? validateCategoryLabel(newLabel.value, templatesStore.categories) : undefined);

/**
 * The label shown in a category's input: what is being typed, else the saved one.
 */
function labelOf(category: Category): string {
    return labels.value[category.id] ?? category.label;
}

/**
 * The problem with a label being typed for a category.
 */
function labelError(category: Category): string | undefined {
    return validateCategoryLabel(labelOf(category), templatesStore.categories, category.id);
}

/**
 * Saves a typed label if it is valid and changed; an invalid one keeps its error until fixed.
 */
async function rename(category: Category) {
    const label = labels.value[category.id];
    if (label === undefined || labelError(category)) return;
    if (label.trim() !== category.label) await templatesStore.renameCategory(category.id, label);
    delete labels.value[category.id];
}

/**
 * Creates the new category if its label is valid.
 */
async function add() {
    isAddAttempted.value = true;
    if (newLabelError.value) return;
    await templatesStore.addCategory(newLabel.value);
    newLabel.value = '';
    isAddAttempted.value = false;
}

/**
 * Deletes a category after the inline confirmation.
 */
async function remove(id: string) {
    confirmingId.value = null;
    delete labels.value[id];
    await templatesStore.removeCategory(id);
}

/**
 * The confirmation text: how many templates become Uncategorised.
 */
function deleteMessage(id: string): string {
    const count = templatesStore.templateCountIn(id);
    if (count === 0) return 'No templates use this category.';
    return count === 1 ? '1 template becomes Uncategorised.' : `${count} templates become Uncategorised.`;
}
</script>

<template>
    <div class="flex flex-col gap-4">
        <ul v-if="templatesStore.categories.length" class="flex flex-col gap-2">
            <li v-for="category in templatesStore.categories" :key="category.id">
                <div v-if="!templatesStore.isPersonalCategory(category.id)" class="flex h-8 items-center gap-2 px-1">
                    <span class="min-w-0 flex-1 truncate text-sm">{{ category.label }}</span>
                    <UBadge label="Starter" color="neutral" variant="subtle" size="sm" />
                </div>
                <div v-else-if="confirmingId === category.id"
                    class="flex flex-wrap items-center gap-2 rounded-md border border-default bg-elevated px-2 py-1.5">
                    <span class="min-w-0 flex-1 text-sm">
                        Delete <strong>{{ category.label }}</strong>? {{ deleteMessage(category.id) }}
                    </span>
                    <UButton label="Cancel" color="neutral" variant="outline" size="sm" @click="confirmingId = null" />
                    <UButton label="Delete" color="error" size="sm" @click="remove(category.id)" />
                </div>
                <UFormField v-else :error="labels[category.id] !== undefined ? labelError(category) : undefined">
                    <div class="flex items-center gap-2">
                        <UInput :model-value="labelOf(category)" :aria-label="`Name of ${category.label}`" size="sm"
                            class="min-w-0 flex-1" @update:model-value="labels[category.id] = String($event)"
                            @blur="rename(category)" @keydown.enter.prevent="rename(category)" />
                        <UButton icon="i-lucide-trash-2" :aria-label="`Delete ${category.label}`" color="neutral"
                            variant="ghost" size="sm" @click="confirmingId = category.id" />
                    </div>
                </UFormField>
            </li>
        </ul>
        <p v-else class="text-sm text-muted">No categories yet.</p>

        <UFormField label="Add category" :error="newLabelError">
            <div class="flex items-center gap-2">
                <UInput v-model="newLabel" placeholder="e.g. Phishing" size="sm" class="min-w-0 flex-1"
                    @keydown.enter.prevent="add" />
                <UButton icon="i-lucide-plus" label="Add" color="neutral" variant="outline" size="sm" @click="add" />
            </div>
        </UFormField>
    </div>
</template>
