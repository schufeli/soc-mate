<script setup lang="ts">
import { useRoute } from 'vue-router';

const route = useRoute();
</script>

<template>
    <UEmpty
        icon="i-lucide-map-pin-off"
        title="Page not found"
        :actions="[{ label: 'Back to home', icon: 'i-lucide-arrow-left', variant: 'subtle', to: '/' }]"
        variant="naked"
    >
        <template #description>
            There is no page at <code class="text-highlighted">{{ route.fullPath }}</code>.
        </template>
    </UEmpty>
</template>
