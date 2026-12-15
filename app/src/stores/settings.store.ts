import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { DEFAULT_SETTINGS, parseSettings, toDateTimeSettings } from '@/core/settings';
import { useAppStore } from '@/stores/app.store';
import { dexieStorage } from '@/storage/dexieStorage';
import type { Settings } from '@/core/settings';

export const useSettingsStore = defineStore('settings', () => {
    /**
     * The personal settings, loaded from the browser storage before the app mounts.
     */
    const settings = ref<Settings>({ ...DEFAULT_SETTINGS });

    /**
     * The browser's time zone (IANA name), used when the analyst picks local time.
     */
    const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    /**
     * How `{{date}}` and `{{time}}` are written: the one central place for date/time display.
     */
    const dateTimeSettings = computed(() => toDateTimeSettings(settings.value, localTimeZone));

    /**
     * Reads the stored settings; anything missing or invalid falls back to the default.
     */
    async function load() {
        try {
            settings.value = parseSettings(await dexieStorage.loadSettings());
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    /**
     * Changes some settings and saves them.
     */
    async function update(patch: Partial<Settings>) {
        settings.value = parseSettings({ ...settings.value, ...patch });
        try {
            await dexieStorage.saveSettings({ ...settings.value });
        } catch (err) {
            useAppStore().setStorageError(err);
        }
    }

    return { settings, localTimeZone, dateTimeSettings, load, update };
});
