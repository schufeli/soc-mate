import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { useColorMode, useLocalStorage } from '@vueuse/core';

export type ThemeMode = 'light' | 'dark' | 'system';

/**
 * A source in the library's source filter: `source` is the starter set or the team URL, whichever is in use.
 */
export type LibrarySourceFilter = 'source' | 'personal' | 'customised' | 'updated';

/**
 * Every value the library's source filter accepts, to drop unknown ones read from localStorage.
 */
const LIBRARY_SOURCE_FILTERS: LibrarySourceFilter[] = ['source', 'personal', 'customised', 'updated'];

export const useAppStore = defineStore('app', () => {
    /**
     * Whether the sidebar is expanded (desktop) or open (mobile). Starts as the icon rail.
     */
    const isSidebarOpen = useLocalStorage('sidebar-open', false);

    /**
     * Whether the analyst closed the first-start hint above the library list.
     */
    const isHintDismissed = useLocalStorage('first-start-hint-dismissed', false);

    /**
     * The library's source filter as saved in localStorage; read through `librarySources`.
     */
    const storedLibrarySources = useLocalStorage<LibrarySourceFilter[]>('library-source-filter', []);

    /**
     * The sources the library list shows (empty for all sources), kept across reloads.
     */
    const librarySources = computed<LibrarySourceFilter[]>(() => Array.isArray(storedLibrarySources.value)
        ? LIBRARY_SOURCE_FILTERS.filter(source => storedLibrarySources.value.includes(source))
        : []);

    /**
     * Shares the color mode state with Nuxt UI (same default storage key).
     */
    const colorMode = useColorMode({ emitAuto: true });

    /**
     * Selected theme mode, 'system' follows the OS preference.
     */
    const theme = computed<ThemeMode>({
        get: () => colorMode.store.value === 'auto' ? 'system' : colorMode.store.value as ThemeMode,
        set: value => { colorMode.store.value = value === 'system' ? 'auto' : value; }
    });

    /**
     * Whether the dark theme is currently applied.
     */
    const isDark = computed(() => colorMode.state.value === 'dark');

    /**
     * The last uncaught error, shown by AppError in place of the page. In memory only.
     */
    const error = ref<Error | null>(null);

    /**
     * The last failure of the browser storage. Shown as a warning above the page, because
     * the app keeps working, but settings and favourites are lost on reload.
     */
    const storageError = ref<Error | null>(null);

    /**
     * Expands or collapses the sidebar.
     */
    function toggleSidebar() {
        isSidebarOpen.value = !isSidebarOpen.value;
    }

    /**
     * Hides the first-start hint for good.
     */
    function dismissHint() {
        isHintDismissed.value = true;
    }

    /**
     * Sets the sources the library list shows; an empty list shows all sources.
     */
    function setLibrarySources(sources: LibrarySourceFilter[]) {
        storedLibrarySources.value = sources;
    }

    /**
     * Sets the theme mode ('light', 'dark' or 'system').
     */
    function setTheme(mode: ThemeMode) {
        theme.value = mode;
    }

    /**
     * Switches between light and dark, based on the theme currently applied.
     */
    function toggleTheme() {
        theme.value = isDark.value ? 'light' : 'dark';
    }

    /**
     * Shows the error page for an uncaught error. Non-Error values are wrapped in an Error.
     */
    function setError(err: unknown) {
        error.value = err instanceof Error ? err : new Error(String(err));
    }

    /**
     * Hides the error page and renders the current route again.
     */
    function clearError() {
        error.value = null;
    }

    /**
     * Records a failed read or write of the browser storage; logged to the console only.
     */
    function setStorageError(err: unknown) {
        console.error(err);
        storageError.value = err instanceof Error ? err : new Error(String(err));
    }

    return {
        isSidebarOpen, isHintDismissed, librarySources, theme, isDark, error, storageError,
        toggleSidebar, dismissHint, setLibrarySources, setTheme, toggleTheme, setError, clearError, setStorageError
    };
});
