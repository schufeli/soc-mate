<script setup lang="ts">
import { computed } from 'vue';
import { compareTemplates } from '@/core/compare';
import { useTemplatesStore } from '@/stores/templates.store';
import type { DefangMode, Template } from '@/core/template';

const props = defineProps<{
    /** The analyst's customised copy. */
    mine: Template;
    /** The current starter/team version. */
    theirs: Template;
    /** What the starter/team version is called: 'starter' or 'team'. */
    sourceName: string;
}>();

const emit = defineEmits<{
    /** Keep the customised copy as it is. */
    keep: [];
    /** Replace the customised copy with the starter/team version. */
    revert: [];
}>();

const templatesStore = useTemplatesStore();

/**
 * What differs between the two versions, in form order.
 */
const changes = computed(() => compareTemplates(props.mine, props.theirs));

/**
 * Field names as the editor shows them.
 */
const fieldLabels: Record<string, string> = {
    title: 'Title',
    category: 'Category',
    tags: 'Tags',
    defang: 'Defanging',
    body: 'Text',
    placeholders: 'Fields'
};

/**
 * Defang modes as the editor names them.
 */
const defangLabels: Record<DefangMode, string> = {
    inherit: 'Follow the global setting',
    always: 'Always defang',
    never: 'Never defang'
};

/**
 * A changed value as readable text.
 */
function display(field: string, value: string | string[] | undefined): string {
    if (field === 'category') return templatesStore.categoryLabel(value as string | undefined);
    if (field === 'defang') return defangLabels[value as DefangMode];
    if (Array.isArray(value)) return value.length ? value.join(', ') : 'None';
    return value ?? '';
}

/**
 * The marker in front of a diff line, so the change does not rely on colour alone.
 */
const markers = { same: ' ', removed: '-', added: '+' } as const;

/**
 * The capitalised name of the starter/team version, for labels.
 */
const theirLabel = computed(() => `${props.sourceName[0].toUpperCase()}${props.sourceName.slice(1)} version`);
</script>

<template>
    <div class="flex flex-col gap-4">
        <p v-if="!changes.length" class="text-sm text-muted">The two versions are the same.</p>

        <dl class="flex flex-col gap-4">
            <div v-for="change in changes" :key="change.field" class="flex flex-col gap-1.5">
                <dt class="text-xs font-semibold text-muted">{{ fieldLabels[change.field] }}</dt>

                <dd v-if="change.field === 'body'" class="flex flex-col gap-1">
                    <div class="overflow-x-auto rounded-md border border-default bg-muted py-2 font-mono text-xs">
                        <div v-for="(line, index) in change.lines" :key="index" class="whitespace-pre px-3" :class="{
                            'bg-error/10 text-default': line.type === 'removed',
                            'bg-success/10 text-default': line.type === 'added',
                            'text-muted': line.type === 'same'
                        }"><span aria-hidden="true" class="select-none">{{ markers[line.type] }} </span><span
                            v-if="line.type !== 'same'" class="sr-only">{{ line.type === 'removed' ? 'Only in yours: ' : `Only in the ${sourceName} version: ` }}</span>{{ line.text }}</div>
                    </div>
                    <p class="text-xs text-muted">
                        <span class="font-mono">-</span> only in yours, <span class="font-mono">+</span> only in the {{ sourceName }} version
                    </p>
                </dd>

                <dd v-else-if="change.field === 'placeholders'" class="flex flex-col gap-0.5 text-sm">
                    <span v-if="change.added.length">
                        <span class="text-muted">Only in the {{ sourceName }} version:</span>
                        <span class="font-mono">{{ change.added.join(', ') }}</span>
                    </span>
                    <span v-if="change.removed.length">
                        <span class="text-muted">Only in yours:</span> <span class="font-mono">{{ change.removed.join(', ') }}</span>
                    </span>
                    <span v-if="change.changed.length">
                        <span class="text-muted">Set up differently:</span> <span class="font-mono">{{ change.changed.join(', ') }}</span>
                    </span>
                </dd>

                <dd v-else class="grid gap-2 text-sm sm:grid-cols-2">
                    <div class="flex flex-col rounded-md border border-default px-3 py-2">
                        <span class="text-xs text-muted">Yours</span>
                        <span class="break-words">{{ display(change.field, change.mine) }}</span>
                    </div>
                    <div class="flex flex-col rounded-md border border-default px-3 py-2">
                        <span class="text-xs text-muted">{{ theirLabel }}</span>
                        <span class="break-words">{{ display(change.field, change.theirs) }}</span>
                    </div>
                </dd>
            </div>
        </dl>

        <div class="flex flex-wrap justify-end gap-2">
            <UButton :label="`Use ${sourceName} version`" icon="i-lucide-undo-2" color="neutral" variant="outline"
                @click="emit('revert')" />
            <UButton label="Keep mine" icon="i-lucide-check" @click="emit('keep')" />
        </div>
    </div>
</template>
