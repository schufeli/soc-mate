<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '@/stores/app.store';
import type { ButtonProps } from '@nuxt/ui';

const appStore = useAppStore();

/** Recovery options for the error page. */
const actions = computed<ButtonProps[]>(() => [
    { label: 'Try again', icon: 'i-lucide-rotate-ccw', onClick: () => appStore.clearError() },
    { label: 'Back to home', icon: 'i-lucide-arrow-left', color: 'neutral', variant: 'subtle', to: '/' },
    { label: 'Reload page', icon: 'i-lucide-refresh-cw', color: 'neutral', variant: 'ghost', onClick: () => window.location.reload() }
]);
</script>

<template>
    <UEmpty
        v-if="appStore.error"
        icon="i-lucide-triangle-alert"
        title="Something went wrong"
        :description="appStore.error.message || 'An unexpected error occurred.'"
        :actions="actions"
        variant="naked"
    >
        <template #footer>
            <div class="flex w-full max-w-2xl flex-col gap-2">
                <UCollapsible v-if="appStore.error.stack">
                    <UButton label="Details" icon="i-lucide-chevron-down" color="neutral" variant="link" size="sm" />
                    <template #content>
                        <pre class="max-h-64 overflow-auto rounded-md bg-elevated p-3 text-left text-xs text-muted whitespace-pre-wrap break-all">{{ appStore.error.stack }}</pre>
                    </template>
                </UCollapsible>
            </div>
        </template>
    </UEmpty>
</template>
