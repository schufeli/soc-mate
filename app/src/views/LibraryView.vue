<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useActiveElement, useElementSize, useTimeoutFn } from '@vueuse/core';
import { defineShortcuts, useToast } from '@nuxt/ui/composables';
import { hasPlaceholders } from '@/core/placeholders';
import { useFillStore } from '@/stores/fill.store';
import { useTemplatesStore } from '@/stores/templates.store';
import type { Template } from '@/core/template';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const fillStore = useFillStore();
const templatesStore = useTemplatesStore();

/**
 * The page container; its width decides between one and two panes.
 */
const container = useTemplateRef<HTMLElement>('container');

/**
 * The list pane, to focus its search.
 */
const list = useTemplateRef<{ focusSearch: () => void }>('list');

/**
 * The detail pane, to focus its fields.
 */
const detail = useTemplateRef<{ focusField: (key?: string) => Promise<void> }>('detail');

const { width } = useElementSize(container);

/**
 * Whether list and detail are shown side by side (48rem, the `@3xl` container breakpoint).
 */
const isWide = computed(() => width.value >= 768);

/**
 * The element with the focus, to keep Esc for closing menus and dialogs.
 */
const activeElement = useActiveElement();

/**
 * ID of the template in the URL, if any.
 */
const templateId = computed(() => typeof route.params.templateId === 'string' ? route.params.templateId : undefined);

/**
 * The template shown in the detail pane.
 */
const template = computed(() => templateId.value ? templatesStore.getById(templateId.value) : undefined);

/**
 * Whether the detail pane shows the editor (new, duplicate or edit) instead of the form.
 */
const isEditing = computed(() => route.name === 'library-new' || route.name === 'library-edit');

/**
 * The template a new one is duplicated from (`?from=<id>`).
 */
const copyOf = computed(() => route.name === 'library-new' && typeof route.query.from === 'string'
    ? templatesStore.getById(route.query.from)
    : undefined);

/**
 * Whether the template in the URL can be edited (only personal ones can).
 */
const isEditable = computed(() => !!template.value && templatesStore.sourceOf(template.value.id) === 'personal');

/**
 * The editor, to save with the keyboard.
 */
const editor = useTemplateRef<{ save: () => Promise<void> }>('editor');

/**
 * Whether the Copy button shows its confirmation.
 */
const justCopied = ref(false);
const { start: endCopiedState } = useTimeoutFn(() => { justCopied.value = false; }, 2000, { immediate: false });

/**
 * Opening a template sets its defaults once per session (and reads the clipboard if it needs it).
 */
watch([template, isEditing], ([value, editing]) => { if (value && !editing) fillStore.open(value); }, { immediate: true });

/**
 * Shows a template in the detail pane.
 */
function show(target: Template) {
    return router.push({ name: 'library', params: { templateId: target.id } });
}

/**
 * Copies a template's text and confirms it; invalid values get the focus instead.
 */
async function copy(target: Template) {
    const result = await fillStore.copy(target);
    if (result.ok) {
        justCopied.value = true;
        endCopiedState();
        toast.add({ title: 'Copied', description: target.title, icon: 'i-lucide-check', color: 'success', duration: 2000 });
    } else if (result.reason === 'invalid') {
        if (template.value?.id !== target.id) await show(target);
        await detail.value?.focusField();
    } else {
        toast.add({ title: 'Could not copy', description: 'The browser blocked access to the clipboard.', icon: 'i-lucide-circle-alert', color: 'error' });
    }
}

/**
 * A template chosen in the list: opened, then copied right away if there is nothing to fill.
 */
async function select(target: Template) {
    await show(target);
    if (!hasPlaceholders(target)) {
        await copy(target);
        return;
    }
    await fillStore.open(target);
    await detail.value?.focusField();
}

/**
 * Back to the list in the narrow layout.
 */
async function back() {
    await router.push({ name: 'library' });
    list.value?.focusSearch();
}

/**
 * Esc: clears the form for the next alert and returns to the search, with an Undo.
 */
async function clear() {
    const target = template.value;
    if (!target) {
        list.value?.focusSearch();
        return;
    }
    await fillStore.clear(target);
    if (!isWide.value) await router.push({ name: 'library' });
    list.value?.focusSearch();
    toast.add({
        title: 'Form cleared',
        description: target.title,
        icon: 'i-lucide-eraser',
        duration: 5000,
        actions: [{
            label: 'Undo',
            icon: 'i-lucide-undo-2',
            color: 'neutral',
            variant: 'outline',
            onClick: () => {
                fillStore.undoClear();
                show(target);
            }
        }]
    });
}

/**
 * After saving, the saved template is shown.
 */
async function saved(target: Template) {
    await show(target);
    await detail.value?.focusField();
}

/**
 * Leaves the editor: back to the edited or duplicated template, else to the list.
 */
async function cancel() {
    const target = template.value ?? copyOf.value;
    if (target) await show(target);
    else await back();
}

/**
 * After deleting, back to the list.
 */
async function deleted() {
    await router.push({ name: 'library' });
    list.value?.focusSearch();
}

/**
 * Whether the focus is inside a menu, list box or dialog, which Esc should close instead.
 */
const isInPopup = computed(() => !!activeElement.value?.closest('[role="listbox"], [role="menu"], [role="dialog"]'));

defineShortcuts(computed(() => isEditing.value
    ? {
        meta_enter: isInPopup.value ? undefined : { usingInput: true, handler: () => { editor.value?.save(); } },
        escape: isInPopup.value ? undefined : { usingInput: true, handler: () => { cancel(); } }
    }
    : {
        '/': () => list.value?.focusSearch(),
        meta_k: { usingInput: true, handler: () => list.value?.focusSearch() },
        meta_enter: isInPopup.value ? undefined : { usingInput: true, handler: () => { if (template.value) copy(template.value); } },
        escape: isInPopup.value ? undefined : { usingInput: true, handler: () => { clear(); } }
    }));
</script>

<template>
    <div ref="container" class="@container flex min-h-0 flex-1 flex-col">
        <div class="flex min-h-0 flex-1 gap-4">
            <TemplateList ref="list" :selected-id="templateId" class="w-full @3xl:w-88 @3xl:shrink-0"
                :class="templateId || isEditing ? 'hidden @3xl:flex' : 'flex'" @select="select" />

            <TemplateEditor v-if="route.name === 'library-new'" ref="editor" :key="`new-${copyOf?.id ?? ''}`"
                :copy-of="copyOf" class="flex-1 lg:overflow-y-auto" @saved="saved" @cancel="cancel" />

            <TemplateEditor v-else-if="isEditing && isEditable" ref="editor" :key="`edit-${templateId}`"
                :template="template" class="flex-1 lg:overflow-y-auto" @saved="saved" @cancel="cancel" />

            <div v-else-if="isEditing && template" class="flex flex-1 flex-col rounded-md border border-default bg-default">
                <UEmpty icon="i-lucide-lock" variant="naked" title="Starter templates can't be edited"
                    description="Duplicate it to make your own version."
                    :actions="[
                        { label: 'Duplicate', icon: 'i-lucide-copy-plus', to: { name: 'library-new', query: { from: template.id } } },
                        { label: 'Back', icon: 'i-lucide-arrow-left', color: 'neutral', variant: 'subtle', to: { name: 'library', params: { templateId: template.id } } }
                    ]" />
            </div>

            <TemplateDetail v-else-if="template" ref="detail" :key="template.id" :template="template" :just-copied="justCopied"
                class="flex-1 lg:overflow-y-auto" @copy="copy(template)" @back="back" @deleted="deleted" />

            <div v-else-if="templateId" class="flex flex-1 flex-col rounded-md border border-default bg-default">
                <UEmpty icon="i-lucide-file-question" variant="naked" title="Template not found"
                    :description="`There is no template with the ID ${templateId}.`"
                    :actions="[{ label: 'Back to library', icon: 'i-lucide-arrow-left', color: 'neutral', variant: 'subtle', to: { name: 'library' } }]" />
            </div>

            <div v-else class="hidden flex-1 rounded-md border border-default bg-default @3xl:flex">
                <UEmpty icon="i-lucide-text-cursor-input" variant="naked" title="Choose a template"
                    description="Search with / and press Enter to open a template." class="flex-1" />
            </div>
        </div>
    </div>
</template>
