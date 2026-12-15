<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '@/stores/app.store';
import type { RadioGroupItem } from '@nuxt/ui';

const appStore = useAppStore();

/**
 * Theme currently applied. Follows the OS until the user picks one, then stays explicit.
 */
const theme = computed<'light' | 'dark'>({
    get: () => appStore.isDark ? 'dark' : 'light',
    set: mode => appStore.setTheme(mode)
});

/**
 * Theme options; no 'system' option on purpose, the OS only decides the default.
 */
const themeItems: RadioGroupItem[] = [
    { label: 'Light', value: 'light', icon: 'i-lucide-sun' },
    { label: 'Dark', value: 'dark', icon: 'i-lucide-moon' }
];
</script>

<template>
    <UModal title="Settings">
        <UButton icon="i-lucide-settings" aria-label="Settings" color="neutral" variant="ghost" />

        <template #body>
            <div class="flex flex-col gap-6">
                <UFormField label="Theme">
                    <URadioGroup v-model="theme" :items="themeItems" orientation="horizontal" variant="card"
                        :ui="{ item: 'flex-1' }" />
                </UFormField>
            </div>
        </template>
    </UModal>
</template>
