import { computed, ref, shallowRef, watch } from 'vue';
import { defineStore } from 'pinia';
import { useIntervalFn } from '@vueuse/core';
import { parseTemplateFile } from '@/core/parser';
import {
    DEFAULT_TEMPLATE_FILE, MAX_TEMPLATE_FILE_BYTES, SOURCE_FETCH_TIMEOUT_MS, SOURCE_REFRESH_MINUTES,
    parseSourceCache, readTemplateResponse, validateTemplateUrl
} from '@/core/source';
import { useAppStore } from '@/stores/app.store';
import { useSettingsStore } from '@/stores/settings.store';
import { dexieStorage } from '@/storage/dexieStorage';
import starterSet from '@/../public/default-templates.json';
import type { ParseIssue } from '@/core/parser';
import type { SourceCache } from '@/core/source';
import type { TemplateFile } from '@/core/template';

/**
 * A fetched and checked template file, or why it couldn't be used.
 */
type FetchResult = { ok: true; cache: SourceCache } | { ok: false; error: string };

/**
 * The template file in use, with its problems and when it was fetched (null for the built-in copy).
 */
interface CurrentSource {
    file: TemplateFile;
    issues: ParseIssue[];
    fetchedAt: string | null;
}

export const useSourceStore = defineStore('source', () => {
    const settingsStore = useSettingsStore();

    /**
     * The starter set built into the app, so it works offline from the first start.
     */
    const bundled = parseTemplateFile(starterSet);

    /**
     * The last good copy of the template URL's file, kept in the browser storage.
     */
    const cache = shallowRef<SourceCache | null>(null);

    /**
     * Whether a fetch is running.
     */
    const isLoading = ref(false);

    /**
     * Why the last refresh failed, or null; the last good copy stays in use.
     */
    const error = ref<string | null>(null);

    /**
     * Whether the default starter set is used rather than a team URL.
     */
    const isDefault = computed(() => settingsStore.settings.templateUrl === '');

    /**
     * The URL that is fetched: the team URL, or the starter set served next to the app.
     */
    const url = computed(() => isDefault.value
        ? new URL(`${import.meta.env.BASE_URL}${DEFAULT_TEMPLATE_FILE}`, window.location.origin).href
        : settingsStore.settings.templateUrl);

    /**
     * The file in use: the cached copy of the current URL, else the built-in starter set for the
     * default, else nothing until a team URL has been fetched once.
     */
    const current = computed<CurrentSource | null>(() => {
        if (cache.value?.url === url.value) return cache.value;
        if (isDefault.value && bundled.ok) return { file: bundled.file, issues: bundled.issues, fetchedAt: null };
        return null;
    });

    /**
     * The template file in use, or null.
     */
    const file = computed(() => current.value?.file ?? null);

    /**
     * Problems found in the file in use, shown in Settings.
     */
    const issues = computed(() => current.value?.issues ?? []);

    /**
     * When the file in use was fetched (UTC ISO), or null for the built-in copy.
     */
    const fetchedAt = computed(() => current.value?.fetchedAt ?? null);

    /**
     * Whether a team URL is set but no copy of it could be loaded yet: the library has no team templates.
     */
    const isMissing = computed(() => current.value === null && !isLoading.value);

    /**
     * Fetches a template file and checks it. The request carries no cookies and no referrer.
     */
    async function fetchFile(target: string): Promise<FetchResult> {
        let text: string;
        try {
            const response = await fetch(target, {
                credentials: 'omit',
                referrerPolicy: 'no-referrer',
                cache: 'no-cache',
                signal: AbortSignal.timeout(SOURCE_FETCH_TIMEOUT_MS)
            });
            if (!response.ok) return { ok: false, error: `The server answered with HTTP ${response.status}.` };
            if (Number(response.headers.get('content-length')) > MAX_TEMPLATE_FILE_BYTES) {
                return { ok: false, error: `The file is larger than ${MAX_TEMPLATE_FILE_BYTES / 1024 / 1024} MB.` };
            }
            text = await response.text();
        } catch (err) {
            console.error(err);
            return {
                ok: false,
                error: err instanceof DOMException && err.name === 'TimeoutError'
                    ? 'The server took too long to answer.'
                    : 'Couldn\'t reach the server. Check the URL and your connection, and that the server allows cross-origin requests (CORS).'
            };
        }
        const parsed = readTemplateResponse(text, new TextEncoder().encode(text).length);
        if (!parsed.ok) return { ok: false, error: `Not a usable template file: ${parsed.issues[0]?.message ?? 'unknown problem'}.` };
        return { ok: true, cache: { url: target, fetchedAt: new Date().toISOString(), text, file: parsed.file, issues: parsed.issues } };
    }

    /**
     * Keeps a good copy and saves it.
     */
    async function keep(next: SourceCache) {
        cache.value = next;
        try {
            await dexieStorage.saveSourceCache({ url: next.url, fetchedAt: next.fetchedAt, text: next.text });
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Reads the cached copy; an unreadable one is dropped.
     */
    async function load() {
        try {
            cache.value = parseSourceCache(await dexieStorage.loadSourceCache());
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Fetches the current URL again. A failure keeps the last good copy and sets the error.
     * The result is dropped if the URL changed meanwhile.
     */
    async function refresh() {
        if (isLoading.value) return;
        const target = url.value;
        isLoading.value = true;
        const result = await fetchFile(target);
        isLoading.value = false;
        if (target !== url.value) return;
        if (result.ok) {
            error.value = null;
            await keep(result.cache);
        } else {
            error.value = result.error;
        }
    }

    /**
     * Switches to a team URL, but only once its file was fetched and read; otherwise the
     * current source stays. Returns why it failed, or null.
     */
    async function setUrl(input: string): Promise<string | null> {
        const check = validateTemplateUrl(input);
        if (!check.ok) return check.error;
        if (isLoading.value) return 'The template file is being updated; try again in a moment.';
        isLoading.value = true;
        const result = await fetchFile(check.url);
        isLoading.value = false;
        if (!result.ok) return result.error;
        error.value = null;
        await keep(result.cache);
        await settingsStore.update({ templateUrl: check.url });
        return null;
    }

    /**
     * Switches back to the default starter set.
     */
    async function useStarterSet() {
        error.value = null;
        await settingsStore.update({ templateUrl: '' });
    }

    /**
     * Refreshes every few minutes while the app is open; started after mount.
     */
    const timer = useIntervalFn(refresh, SOURCE_REFRESH_MINUTES * 60 * 1000, { immediate: false });

    /**
     * Fetches the file once and starts the timer.
     */
    function start() {
        timer.resume();
        void refresh();
    }

    /**
     * A URL changed elsewhere (Use starter set, a restored backup) is fetched at once,
     * unless its copy is already here.
     */
    watch(url, next => {
        if (cache.value?.url !== next) void refresh();
    });

    return { url, isDefault, isLoading, error, file, issues, fetchedAt, isMissing, load, refresh, setUrl, useStarterSet, start };
});
