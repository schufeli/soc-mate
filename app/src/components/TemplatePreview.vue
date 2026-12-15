<script setup lang="ts">
import type { Segment } from '@/core/placeholders';

withDefaults(defineProps<{
    /** The filled text in pieces, from the fill store. */
    segments: Segment[];
    /** Field labels by placeholder key, shown where a value is still missing. */
    labels?: Record<string, string>;
}>(), {
    labels: () => ({})
});
</script>

<template>
    <!-- Rendered as text only: values may be attacker-controlled. -->
    <div class="whitespace-pre-wrap break-words text-sm text-default" aria-live="polite"><template
        v-for="(segment, index) in segments" :key="index"><span v-if="segment.kind === 'text'">{{ segment.text }}</span><span
        v-else-if="segment.missing" class="text-dimmed">[{{ labels[segment.key] ?? segment.key }}]</span><span
        v-else class="rounded-xs bg-elevated px-0.5 font-mono text-highlighted">{{ segment.text }}</span></template></div>
</template>
