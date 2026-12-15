<script setup lang="ts">
import { computed } from 'vue';
import type { Placeholder, PlaceholderType } from '@/core/template';
import type { SelectItem } from '@nuxt/ui';

const props = withDefaults(defineProps<{
    /** The placeholder being edited. */
    placeholder: Placeholder;
    /** Validation errors by field (`label`, `default`, `options`). */
    errors?: Record<string, string>;
    /** Whether the body no longer uses this placeholder. */
    isUnused?: boolean;
}>(), {
    errors: () => ({}),
    isUnused: false
});

const emit = defineEmits<{
    /** A field changed; carries the whole placeholder. */
    update: [placeholder: Placeholder];
    /** Remove was requested for an unused placeholder. */
    remove: [];
}>();

/**
 * The placeholder as it is written in the body (built here, since braces end a template interpolation).
 */
const token = computed(() => `{{${props.placeholder.key}}}`);

/**
 * The input types a placeholder can have in the fill-in form.
 */
const typeItems: SelectItem[] = [
    { label: 'Text', value: 'text', icon: 'i-lucide-type' },
    { label: 'Multiline text', value: 'multiline', icon: 'i-lucide-text' },
    { label: 'Choice', value: 'select', icon: 'i-lucide-list' },
    { label: 'Number', value: 'number', icon: 'i-lucide-hash' }
];

/**
 * Emits the placeholder with one field changed. Empty text becomes "not set".
 */
function change(changes: Partial<Placeholder>) {
    const next: Placeholder = { ...props.placeholder, ...changes };
    if (next.label === '') delete next.label;
    if (next.default === '') delete next.default;
    emit('update', next);
}

/**
 * Changes the type; only a choice keeps its options.
 */
function changeType(type: PlaceholderType) {
    const next: Placeholder = { ...props.placeholder, type };
    if (type === 'select') next.options = props.placeholder.options ?? [];
    else delete next.options;
    emit('update', next);
}
</script>

<template>
    <div class="flex flex-col gap-3 rounded-md border border-default p-3">
        <div class="flex items-center gap-2">
            <span class="font-mono text-sm text-highlighted">{{ token }}</span>
            <UBadge v-if="isUnused" label="Not in text" color="warning" variant="subtle" size="sm" />
            <UButton v-if="isUnused" icon="i-lucide-trash-2" label="Remove" color="neutral" variant="ghost" size="sm"
                class="ms-auto" @click="emit('remove')" />
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
            <UFormField label="Label" :error="errors.label" help="Shown in the form; the key if empty.">
                <UInput :model-value="placeholder.label ?? ''" :placeholder="placeholder.key" class="w-full"
                    @update:model-value="change({ label: String($event) })" />
            </UFormField>
            <UFormField label="Type">
                <USelect :model-value="placeholder.type" :items="typeItems" class="w-full"
                    @update:model-value="changeType($event as PlaceholderType)" />
            </UFormField>
            <UFormField v-if="placeholder.type === 'select'" label="Options" :error="errors.options" class="sm:col-span-2"
                help="Press Enter after each option.">
                <UInputTags :model-value="placeholder.options ?? []" class="w-full"
                    @update:model-value="change({ options: $event.map(String) })" />
            </UFormField>
            <UFormField label="Default value" :error="errors.default"
                help="Optional. Can be {{clipboard}}, {{date}} or {{time}}.">
                <UInput :model-value="placeholder.default ?? ''" class="w-full" :ui="{ base: 'font-mono' }"
                    autocomplete="off" spellcheck="false" @update:model-value="change({ default: String($event) })" />
            </UFormField>
            <UFormField label="Required">
                <USwitch :model-value="placeholder.required" label="Must be filled before copying"
                    @update:model-value="change({ required: $event })" />
            </UFormField>
        </div>
    </div>
</template>
