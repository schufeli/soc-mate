<script setup lang="ts">
import { computed } from 'vue';
import type { TemplateSource } from '@/core/template';

const props = defineProps<{
    /** Where the template comes from. */
    source: TemplateSource;
}>();

/**
 * The badge text for each source.
 */
const labels: Record<TemplateSource, string> = {
    starter: 'Starter',
    team: 'Team',
    personal: 'Personal',
    customised: 'Customised'
};

/**
 * Starter and team templates are filled, the analyst's own ones outlined.
 */
const variant = computed(() => props.source === 'starter' || props.source === 'team' ? 'subtle' : 'outline');
</script>

<template>
    <UBadge :label="labels[source]" color="neutral" :variant="variant" size="sm" />
</template>
