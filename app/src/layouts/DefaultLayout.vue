<script setup lang="ts">
import router from '@/router';
import { useAppStore } from '@/stores/app.store';
import { useBackupStore } from '@/stores/backup.store';
import { useSourceStore } from '@/stores/source.store';
import type { ButtonProps, NavigationMenuItem } from '@nuxt/ui';
import { storeToRefs } from 'pinia';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';
import type { RouteRecordName } from 'vue-router';

const appStore = useAppStore();
const backupStore = useBackupStore();
const sourceStore = useSourceStore();

const { isSidebarOpen } = storeToRefs(appStore);

const route = useRoute();

/**
 * Page content area; the scroll container from lg up.
 */
const content = useTemplateRef<HTMLElement>('content');

/**
 * Scrolls the content area back to the top on page changes (router scrollBehavior only resets the window).
 * Watches the path only, so query updates (search, filters, sorting) keep the scroll position.
 */
watch(() => route.path, () => {
    if (content.value) content.value.scrollTop = 0;
});

/**
 * Routes that should be shown in the sidebar navigation.
 */
const navRoutes = computed(() =>
    router.getRoutes().filter(route =>
        route.meta.onNavbar && route.name
    )
);

/**
 * Router target for a named navbar route.
 */
function navTarget(name: RouteRecordName) {
    return { name };
}

/**
 * Whether a navbar route is the current page, including its sub-pages (e.g. `library-edit` under `library`).
 */
function isNavActive(name: RouteRecordName): boolean {
    return String(route.name ?? '').startsWith(String(name));
}

/**
 * Sidebar navigation items built from the route meta.
 */
const navItems = computed<NavigationMenuItem[]>(() =>
    navRoutes.value.map(navRoute => ({
        label: navRoute.meta.title,
        icon: navRoute.meta.icon,
        to: navTarget(navRoute.name!),
        active: isNavActive(navRoute.name!)
    }))
);

/**
 * Whether the export dialog, opened from the backup reminder, is open.
 */
const isExportDialogOpen = ref(false);

/**
 * The backup reminder's text; it adds a warning when the browser refused persistent storage.
 */
const reminderDescription = computed(() =>
    backupStore.persistence === 'not-persisted'
        ? 'You have changes that haven\'t been exported. This browser may clear its data on its own.'
        : 'You have changes that haven\'t been exported.'
);

/**
 * The missing team templates' action: Settings shows why and lets the analyst switch back.
 */
const sourceActions: ButtonProps[] = [
    { label: 'Open settings', icon: 'i-lucide-settings', to: { name: 'settings' } }
];

/**
 * The backup reminder's actions: open the export dialog, or hide the reminder until the next start.
 */
const reminderActions: ButtonProps[] = [
    { label: 'Export now', icon: 'i-lucide-download', onClick: () => { isExportDialogOpen.value = true; } },
    { label: 'Later', color: 'neutral', variant: 'ghost', onClick: () => backupStore.dismissReminder() }
];
</script>
<template>
    <div class="flex min-h-dvh lg:h-dvh">
        <USidebar v-model:open="isSidebarOpen" collapsible="icon" rail breakpoint="sm"
            :ui="{ container: 'bg-default', body: 'p-0', footer: 'p-0' }">
            <template #header="{ state }">
                <RouterLink :to="navTarget('library')" aria-label="SOC-MATE, library"
                    class="flex min-w-0 flex-1 items-center gap-2 p-1.5 font-semibold text-highlighted"
                    :class="state === 'collapsed' && 'justify-center'">
                    <img :src="appStore.isDark ? '/logo-mark-dark.svg' : '/logo-mark.svg'" alt="" class="size-6 shrink-0" />
                    <span v-if="state === 'expanded'" class="truncate">SOC-MATE</span>
                </RouterLink>
            </template>
            <template #default="{ state }">
                <UNavigationMenu :key="state" :items="navItems" orientation="vertical" variant="link" color="neutral"
                    :collapsed="state === 'collapsed'" :ui="{
                        root: 'gap-0',
                        link: [
                            'rounded-none h-11 px-5 gap-3 overflow-hidden border-s-2 border-transparent',
                            'before:rounded-none before:inset-0',
                            'hover:before:bg-elevated/60',
                            'data-active:border-primary data-active:before:bg-elevated'
                        ],
                        linkLeadingIcon: 'size-5'
                    }" />
            </template>
            <template #footer="{ state }">
                <UButton :icon="state === 'expanded' ? 'i-lucide-chevron-left' : 'i-lucide-chevron-right'"
                    :aria-label="state === 'expanded' ? 'Collapse sidebar' : 'Expand sidebar'" color="neutral"
                    variant="ghost" block class="hidden sm:flex h-14 rounded-none border-t border-default"
                    :class="state === 'collapsed' && 'justify-center'" @click="appStore.toggleSidebar()" />
            </template>
        </USidebar>
        <main class="flex flex-1 min-w-0 flex-col lg:min-h-0">
            <UHeader :toggle="false"
                :ui="{ root: 'bg-default backdrop-blur-none pt-[env(safe-area-inset-top)]', container: 'max-w-none gap-2', left: 'min-w-0 flex-1', right: 'shrink-0 lg:flex-none' }">
                <template #left>
                    <UButton icon="i-lucide-menu" aria-label="Open navigation" color="neutral" variant="ghost"
                        class="sm:hidden" @click="appStore.toggleSidebar()" />
                </template>
            </UHeader>
            <div ref="content"
                class="flex-1 lg:flex lg:flex-col lg:min-h-0 lg:overflow-y-auto p-4 sm:p-6">
                <UAlert v-if="appStore.storageError" color="warning" variant="subtle" icon="i-lucide-database"
                    title="Changes can't be saved in this browser"
                    description="The app works, but new templates, settings and favourites are lost when the page is reloaded." class="mb-4" />
                <UAlert v-if="sourceStore.isMissing" color="warning" variant="subtle" icon="i-lucide-cloud-off"
                    title="Team templates aren't available"
                    :description="sourceStore.error ?? 'The team template file hasn\'t been loaded yet.'"
                    :actions="sourceActions" class="mb-4" />
                <UAlert v-if="backupStore.isReminderDue" color="neutral" variant="subtle" icon="i-lucide-archive"
                    title="Back up your templates" :description="reminderDescription" :actions="reminderActions"
                    class="mb-4" />
                <AppError v-if="appStore.error" />
                <RouterView v-else />
            </div>
        </main>

        <UModal v-model:open="isExportDialogOpen" title="Export" description="The file is saved to your downloads.">
            <template #body>
                <ExportDialog @done="isExportDialogOpen = false" />
            </template>
        </UModal>
    </div>
</template>