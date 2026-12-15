<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { useNow } from '@vueuse/core';
import { shouldDefang } from '@/core/defang';
import { useFillStore } from '@/stores/fill.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useTemplatesStore } from '@/stores/templates.store';
import { useUsageStore } from '@/stores/usage.store';
import type { Template } from '@/core/template';

const props = withDefaults(defineProps<{
    /** The template to fill. */
    template: Template;
    /** Whether the text was copied a moment ago, to confirm on the button. */
    justCopied?: boolean;
}>(), {
    justCopied: false
});

const emit = defineEmits<{
    /** Copy was requested with the button. */
    copy: [];
    /** Back to the list (narrow layout only). */
    back: [];
    /** The template was deleted. */
    deleted: [];
}>();

const fillStore = useFillStore();
const settingsStore = useSettingsStore();
const templatesStore = useTemplatesStore();
const usageStore = useUsageStore();

/**
 * The form container, used to move the focus to a field.
 */
const form = useTemplateRef<HTMLElement>('form');

/**
 * The current moment for `{{date}}` and `{{time}}` in the preview; Copy takes a fresh one.
 */
const now = useNow({ interval: 30000 });

/**
 * This template's filled values.
 */
const values = computed(() => fillStore.values[props.template.id] ?? {});

/**
 * This template's validation errors from the last copy attempt.
 */
const errors = computed(() => fillStore.errors[props.template.id] ?? {});

/**
 * Whether the copied values are defanged, by the template's override or the global setting.
 */
const isDefanged = computed(() => shouldDefang(props.template.defang, settingsStore.settings.defang));

/**
 * Field labels by key; a placeholder without a label shows its key.
 */
const labels = computed(() => Object.fromEntries(props.template.placeholders.map(placeholder => [placeholder.key, placeholder.label ?? placeholder.key])));

/**
 * The live preview of the final text.
 */
const segments = computed(() => fillStore.preview(props.template, now.value));

/**
 * Whether this template is a favourite.
 */
const isFavourite = computed(() => usageStore.isFavourite(props.template.id));

/**
 * Whether this is the analyst's own template, which can be edited and deleted.
 */
const isPersonal = computed(() => templatesStore.sourceOf(props.template.id) === 'personal');

/**
 * Whether the delete confirmation is open.
 */
const isDeleteDialogOpen = ref(false);

/**
 * Deletes the template after confirmation.
 */
async function remove() {
    isDeleteDialogOpen.value = false;
    // Emitted before waiting: the detail pane unmounts once the store no longer has the template.
    const removing = templatesStore.remove(props.template.id);
    emit('deleted');
    await removing;
}

/**
 * Stores a changed field value; the inputs emit strings, the select its option.
 */
function setValue(key: string, value: unknown) {
    fillStore.setValue(props.template.id, key, value == null ? '' : String(value));
}

/**
 * Hint for a field whose clipboard default could not be read.
 */
function clipboardHint(defaultValue: string | undefined): string | undefined {
    return fillStore.isClipboardBlocked && defaultValue?.includes('{{clipboard}}')
        ? 'The clipboard could not be read. Paste the value here.'
        : undefined;
}

/**
 * Moves the focus to a field: the given one, else the first invalid one, else the first.
 */
async function focusField(key?: string) {
    await nextTick();
    const fields = form.value?.querySelectorAll<HTMLElement>('[data-key]');
    if (!fields?.length) return;
    const list = [...fields];
    const target = list.find(field => field.dataset.key === key)
        ?? list.find(field => errors.value[field.dataset.key ?? ''])
        ?? list[0];
    target.querySelector<HTMLElement>('input, textarea, button')?.focus();
}

defineExpose({ focusField });
</script>

<template>
    <div class="flex min-w-0 flex-col gap-4 rounded-md border border-default bg-default p-4">
        <div class="flex flex-wrap items-center gap-1 -mx-2 -mt-2">
            <UButton icon="i-lucide-arrow-left" label="Back" color="neutral" variant="ghost" class="@3xl:hidden"
                @click="emit('back')" />
            <UButton :icon="isFavourite ? 'i-lucide-star-off' : 'i-lucide-star'"
                :label="isFavourite ? 'Remove favourite' : 'Favourite'" color="neutral" variant="ghost"
                @click="usageStore.toggleFavourite(template.id)" />
            <UButton v-if="isPersonal" icon="i-lucide-pencil" label="Edit" color="neutral" variant="ghost"
                :to="{ name: 'library-edit', params: { templateId: template.id } }" />
            <UButton icon="i-lucide-copy-plus" label="Duplicate" color="neutral" variant="ghost"
                :to="{ name: 'library-new', query: { from: template.id } }" />
            <UButton v-if="isPersonal" icon="i-lucide-trash-2" label="Delete" color="neutral" variant="ghost"
                @click="isDeleteDialogOpen = true" />
        </div>

        <header class="flex flex-col gap-1">
            <h1 class="text-xl font-semibold text-highlighted">{{ template.title }}</h1>
            <div class="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                <span>{{ templatesStore.categoryLabel(template.category) }}</span>
                <UBadge v-for="tag in template.tags" :key="tag" :label="tag" color="neutral" variant="outline" size="sm" />
                <UBadge v-if="isDefanged" label="Defanged" icon="i-lucide-shield-check" color="neutral" variant="subtle" size="sm" />
            </div>
        </header>

        <div v-if="template.placeholders.length" ref="form" class="flex flex-col gap-3">
            <div v-for="placeholder in template.placeholders" :key="placeholder.key" :data-key="placeholder.key">
                <UFormField :label="labels[placeholder.key]" :required="placeholder.required"
                    :error="errors[placeholder.key]" :help="clipboardHint(placeholder.default)">
                    <UTextarea v-if="placeholder.type === 'multiline'" :model-value="values[placeholder.key]" :rows="3"
                        autoresize class="w-full"
                        @update:model-value="setValue(placeholder.key, $event)" />
                    <USelect v-else-if="placeholder.type === 'select'" :model-value="values[placeholder.key] || undefined"
                        :items="placeholder.options ?? []" placeholder="Choose…" class="w-full"
                        @update:model-value="setValue(placeholder.key, $event)" />
                    <UInput v-else :model-value="values[placeholder.key]" class="w-full" :ui="{ base: 'font-mono' }"
                        :inputmode="placeholder.type === 'number' ? 'decimal' : undefined" autocomplete="off" spellcheck="false"
                        @update:model-value="setValue(placeholder.key, $event)" />
                </UFormField>
            </div>
        </div>

        <section class="flex flex-col gap-2">
            <h2 class="text-xs text-muted">Preview</h2>
            <div class="rounded-md border border-default bg-muted p-3">
                <TemplatePreview :segments="segments" :labels="labels" />
            </div>
        </section>

        <div class="flex items-center gap-3">
            <UButton :label="justCopied ? 'Copied' : 'Copy'" :icon="justCopied ? 'i-lucide-check' : 'i-lucide-copy'"
                @click="emit('copy')" />
            <span class="flex items-center gap-1 text-xs text-muted">
                <UKbd value="meta" /> <UKbd value="enter" /> to copy, <UKbd value="escape" /> to clear
            </span>
        </div>

        <UModal v-model:open="isDeleteDialogOpen" title="Delete template?"
            :description="`${template.title} is removed from this browser. This can't be undone.`">
            <template #footer>
                <div class="flex w-full justify-end gap-2">
                    <UButton label="Cancel" color="neutral" variant="outline" @click="isDeleteDialogOpen = false" />
                    <UButton label="Delete" icon="i-lucide-trash-2" color="error" @click="remove" />
                </div>
            </template>
        </UModal>
    </div>
</template>
