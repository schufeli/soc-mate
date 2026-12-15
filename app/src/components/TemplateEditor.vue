<script setup lang="ts">
import { computed, nextTick, ref, toRaw, useTemplateRef, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';
import { useEventListener, useNow } from '@vueuse/core';
import { validateCategoryLabel } from '@/core/category';
import { shouldDefang } from '@/core/defang';
import { validateTemplate } from '@/core/parser';
import { initialValues, renderTemplate, syncPlaceholders } from '@/core/placeholders';
import { toSlug, uniqueSlug } from '@/core/slug';
import { useSettingsStore } from '@/stores/settings.store';
import { useSourceStore } from '@/stores/source.store';
import { useTemplatesStore } from '@/stores/templates.store';
import type { Placeholder, Template } from '@/core/template';
import type { SelectItem } from '@nuxt/ui';

const props = defineProps<{
    /** The template being edited (personal or customised), or the starter/team template to customise; missing for a new one. */
    template?: Template;
    /** A template to start a new one from (Duplicate). */
    copyOf?: Template;
    /** Whether `template` is a starter/team template, saved as a customised copy. */
    customising?: boolean;
}>();

const emit = defineEmits<{
    /** The template was saved. */
    saved: [template: Template];
    /** Cancel was requested. */
    cancel: [];
}>();

const settingsStore = useSettingsStore();
const sourceStore = useSourceStore();
const templatesStore = useTemplatesStore();

/**
 * The form container, used to move the focus to a field.
 */
const form = useTemplateRef<HTMLElement>('form');

/**
 * The current moment for `{{date}}` and `{{time}}` in the preview.
 */
const now = useNow({ interval: 30000 });

/**
 * Whether this creates a new template (also when duplicating).
 */
const isNew = !props.template;

/**
 * IDs a generated ID avoids: every other template's, so a new or duplicated template never
 * customises a starter/team template by accident.
 */
const takenIds = computed(() => new Set(templatesStore.templates.map(item => item.id).filter(id => id !== props.template?.id)));

/**
 * IDs the template may not take: every other personal template's. Taking a starter/team ID customises that template.
 */
const personalIds = computed(() => new Set(templatesStore.personal.map(item => item.id).filter(id => id !== props.template?.id)));

/**
 * Whether the ID can't be changed: a customised copy keeps the ID of its starter/team template.
 */
const isIdLocked = !isNew && !!props.template && !!templatesStore.sourceTemplate(props.template.id);

/**
 * What the template URL's templates are called here.
 */
const sourceName = computed(() => sourceStore.isDefault ? 'starter' : 'team');

/**
 * The template the form starts from: the edited one, a copy, or an empty one.
 */
function startingDraft(): Template {
    if (props.template) return structuredClone(toRaw(props.template));
    if (props.copyOf) {
        const title = `${props.copyOf.title} (copy)`;
        return { ...structuredClone(toRaw(props.copyOf)), title, id: uniqueSlug(toSlug(title), takenIds.value) };
    }
    return { id: '', title: '', tags: [], defang: 'inherit', body: '', placeholders: [] };
}

/**
 * The template as edited in the form; saved only with Save.
 */
const draft = ref<Template>(startingDraft());

/**
 * Whether the ID was typed by hand. A new template's ID follows its title until then.
 */
const isIdEdited = ref(!isNew);

/**
 * Whether Save was pressed; from then on, empty required fields are marked too.
 */
const isSaveAttempted = ref(false);

/**
 * The draft as it would be stored: no category for Uncategorised, no empty options list.
 */
const input = computed(() => ({
    ...draft.value,
    category: draft.value.category || undefined,
    placeholders: draft.value.placeholders.map(placeholder => placeholder.options?.length === 0 ? { ...placeholder, options: undefined } : placeholder)
}));

/**
 * The stored form of the starting draft, to tell whether anything changed.
 */
const savedState = ref(JSON.stringify(input.value));

/**
 * Whether the form has changes that are not saved.
 */
const isDirty = computed(() => JSON.stringify(input.value) !== savedState.value);

/**
 * Live validation with the same rules as template files.
 */
const validation = computed(() => validateTemplate(
    input.value,
    personalIds.value,
    new Set(templatesStore.categories.map(category => category.id))
));

/**
 * Error messages by path (`title`, `placeholders[0].options`). A new template shows them only after Save.
 */
const errors = computed<Record<string, string>>(() => {
    if (isNew && !isSaveAttempted.value) return {};
    const entries = validation.value.issues.filter(issue => issue.severity === 'error').map(issue => [issue.path, issue.message]);
    return Object.fromEntries(entries.reverse());
});

/**
 * Warnings that do not block saving, e.g. an unused placeholder.
 */
const warnings = computed(() => validation.value.issues.filter(issue => issue.severity === 'warning'));

/**
 * The starter/team template that saving would customise, because the draft took its ID.
 */
const customises = computed(() => {
    if (draft.value.id === props.template?.id || templatesStore.personal.some(item => item.id === draft.value.id)) return undefined;
    return templatesStore.sourceTemplate(draft.value.id);
});

/**
 * Errors that belong to no field in the form.
 */
const otherErrors = computed(() => Object.entries(errors.value)
    .filter(([path]) => !['id', 'title', 'body'].includes(path) && !path.startsWith('placeholders['))
    .map(([, message]) => message));

/**
 * One placeholder's errors by field name (`label`, `default`, `options`).
 */
function placeholderErrors(index: number): Record<string, string> {
    const prefix = `placeholders[${index}].`;
    return Object.fromEntries(Object.entries(errors.value)
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, message]) => [path.slice(prefix.length).split(/[.[]/)[0], message]));
}

/**
 * Keys the body uses, to mark placeholders that are no longer in it.
 */
const usedKeys = computed(() => new Set(syncPlaceholders(draft.value.body, []).map(placeholder => placeholder.key)));

/**
 * Category options; templates without one are Uncategorised.
 */
const categoryItems = computed<SelectItem[]>(() => [
    { label: 'Uncategorised', value: 'uncategorised' },
    ...templatesStore.categories.map(category => ({ label: category.label, value: category.id }))
]);

/**
 * Per-template defanging options.
 */
const defangItems: SelectItem[] = [
    { label: 'Follow the global setting', value: 'inherit' },
    { label: 'Always defang', value: 'always' },
    { label: 'Never defang', value: 'never' }
];

/**
 * The category as the select shows it.
 */
const category = computed({
    get: () => draft.value.category || 'uncategorised',
    set: value => { draft.value.category = value === 'uncategorised' ? undefined : value; }
});

/**
 * The preview with the default values, as the form would open.
 */
const segments = computed(() => {
    const dateTime = settingsStore.dateTimeSettings;
    return renderTemplate(draft.value, initialValues(draft.value, { now: now.value, dateTime }), {
        now: now.value,
        dateTime,
        defang: shouldDefang(draft.value.defang, settingsStore.settings.defang)
    });
});

/**
 * Field labels by key for the preview.
 */
const labels = computed(() => Object.fromEntries(draft.value.placeholders.map(placeholder => [placeholder.key, placeholder.label ?? placeholder.key])));

/**
 * Creates a category typed into the category field and selects it. It is saved right away,
 * even if this edit is cancelled. A name that exists already selects that category.
 */
async function createCategory(label: string) {
    if (validateCategoryLabel(label, templatesStore.categories)) {
        const lower = label.trim().toLowerCase();
        const existing = templatesStore.categories.find(item => item.label.trim().toLowerCase() === lower);
        if (existing) category.value = existing.id;
        return;
    }
    category.value = (await templatesStore.addCategory(label)).id;
}

/**
 * A new template's ID follows its title until it is typed by hand.
 */
watch(() => draft.value.title, title => {
    if (!isIdEdited.value) draft.value.id = uniqueSlug(toSlug(title), takenIds.value);
});

/**
 * Placeholders follow the `{{key}}` tokens in the body.
 */
watch(() => draft.value.body, body => {
    draft.value.placeholders = syncPlaceholders(body, draft.value.placeholders);
});

/**
 * Sets the ID typed by hand.
 */
function setId(value: string) {
    isIdEdited.value = true;
    draft.value.id = value;
}

/**
 * Replaces one placeholder's settings.
 */
function setPlaceholder(index: number, placeholder: Placeholder) {
    draft.value.placeholders[index] = placeholder;
}

/**
 * Removes a placeholder the body no longer uses.
 */
function removePlaceholder(index: number) {
    draft.value.placeholders.splice(index, 1);
}

/**
 * Moves the focus to the first field with an error, else to the title.
 */
async function focusField() {
    await nextTick();
    const target = form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?? form.value?.querySelector<HTMLElement>('input');
    target?.focus();
}

/**
 * Saves the template if it is valid; otherwise shows the errors and focuses the first one.
 */
async function save() {
    isSaveAttempted.value = true;
    const template = validation.value.template;
    if (!template) {
        await focusField();
        return;
    }
    savedState.value = JSON.stringify(input.value);
    // Emitted before waiting: a changed ID unmounts the editor once the store has the template.
    const saving = templatesStore.save(template, props.template?.id);
    emit('saved', template);
    await saving;
}

/**
 * Whether the dialog about unsaved changes is open.
 */
const isLeaveDialogOpen = ref(false);

/**
 * Answers the pending navigation once the analyst chose in the dialog.
 */
let answerLeave: ((leave: boolean) => void) | undefined;

/**
 * Closes the dialog and lets the navigation go on, or stops it.
 */
function answer(leave: boolean) {
    isLeaveDialogOpen.value = false;
    answerLeave?.(leave);
    answerLeave = undefined;
}

/**
 * Leaving the editor with unsaved changes asks first.
 */
function confirmLeave(): boolean | Promise<boolean> {
    if (!isDirty.value) return true;
    isLeaveDialogOpen.value = true;
    return new Promise(resolve => { answerLeave = resolve; });
}

onBeforeRouteLeave(confirmLeave);
onBeforeRouteUpdate(confirmLeave);

/**
 * Reloading or closing the tab with unsaved changes asks the browser to warn.
 */
useEventListener(window, 'beforeunload', event => {
    if (isDirty.value) event.preventDefault();
});

defineExpose({ save, focusField });
</script>

<template>
    <div class="flex min-w-0 flex-col gap-4 rounded-md border border-default bg-default p-4">
        <div class="flex flex-wrap items-center gap-2">
            <h1 class="text-xl font-semibold text-highlighted">
                {{ isNew ? 'New template' : customising ? 'Customise template' : 'Edit template' }}
            </h1>
        </div>

        <div ref="form" class="flex flex-col gap-4">
            <div class="grid gap-3 sm:grid-cols-2">
                <UFormField label="Title" required :error="errors.title">
                    <UInput v-model="draft.title" class="w-full" autocomplete="off" />
                </UFormField>
                <UFormField label="ID" required :error="errors.id"
                    :help="isIdLocked ? `Customised copies keep the ID of the ${sourceName} template.` : 'Used in the address and in exported files.'">
                    <UInput :model-value="draft.id" class="w-full" :ui="{ base: 'font-mono' }" autocomplete="off"
                        spellcheck="false" :disabled="isIdLocked" @update:model-value="setId(String($event))" />
                </UFormField>
                <UFormField label="Category">
                    <USelectMenu v-model="category" :items="categoryItems" value-key="value" create-item class="w-full"
                        @create="createCategory" />
                </UFormField>
                <UFormField label="Defanging">
                    <USelect v-model="draft.defang" :items="defangItems" class="w-full" />
                </UFormField>
                <UFormField label="Tags" help="Press Enter after each tag." class="sm:col-span-2">
                    <UInputTags v-model="draft.tags" class="w-full" />
                </UFormField>
            </div>

            <UFormField label="Text" required :error="errors.body"
                help="Write {{key}} for a field to fill in. {{clipboard}}, {{date}} and {{time}} are filled automatically.">
                <UTextarea v-model="draft.body" :rows="5" autoresize class="w-full" :ui="{ base: 'font-mono' }"
                    spellcheck="false" />
            </UFormField>

            <section v-if="draft.placeholders.length" class="flex flex-col gap-2">
                <h2 class="text-xs text-muted">Fields</h2>
                <PlaceholderFields v-for="(placeholder, index) in draft.placeholders" :key="placeholder.key"
                    :placeholder="placeholder" :errors="placeholderErrors(index)" :is-unused="!usedKeys.has(placeholder.key)"
                    @update="setPlaceholder(index, $event)" @remove="removePlaceholder(index)" />
            </section>
        </div>

        <section class="flex flex-col gap-2">
            <h2 class="text-xs text-muted">Preview</h2>
            <div class="rounded-md border border-default bg-muted p-3">
                <TemplatePreview v-if="segments.length" :segments="segments" :labels="labels" />
                <p v-else class="text-sm text-dimmed">The text appears here.</p>
            </div>
        </section>

        <UAlert v-if="otherErrors.length" color="error" variant="subtle" icon="i-lucide-circle-alert"
            title="This template can't be saved yet" :description="otherErrors.join(' ')" />
        <UAlert v-if="customises" color="warning" variant="subtle" icon="i-lucide-pencil-line"
            :title="`Saving will customise the ${sourceName} template “${customises.title}”`"
            :description="`Your version is shown instead of the ${sourceName} version. Revert brings it back.`" />
        <UAlert v-if="warnings.length" color="warning" variant="subtle" icon="i-lucide-triangle-alert"
            :title="warnings.map(warning => warning.message).join('. ')" />

        <div class="flex flex-wrap items-center gap-3">
            <UButton label="Save" icon="i-lucide-save" @click="save" />
            <UButton label="Cancel" color="neutral" variant="outline" @click="emit('cancel')" />
            <span class="flex items-center gap-1 text-xs text-muted">
                <UKbd value="meta" /> <UKbd value="enter" /> to save, <UKbd value="escape" /> to cancel
            </span>
        </div>

        <UModal :open="isLeaveDialogOpen" title="Discard changes?"
            description="This template has changes that are not saved."
            @update:open="(open: boolean) => { if (!open) answer(false); }">
            <template #footer>
                <div class="flex w-full justify-end gap-2">
                    <UButton label="Keep editing" color="neutral" variant="outline" @click="answer(false)" />
                    <UButton label="Discard" color="error" @click="answer(true)" />
                </div>
            </template>
        </UModal>
    </div>
</template>
