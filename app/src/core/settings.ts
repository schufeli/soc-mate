import { z } from 'zod';
import { DATE_TIME_PRESETS } from '@/core/datetime.constant';
import type { DateTimeSettings } from '@/core/datetime';

/**
 * The personal app settings (the theme is kept separately by the color mode).
 * `templateUrl` is the team URL; empty means the default starter set.
 * Every field falls back to its default on its own, so stored data from an older
 * or broken version never resets the other settings.
 */
export const settingsSchema = z.object({
    defang: z.boolean().catch(true),
    timeZone: z.enum(['utc', 'local']).catch('utc'),
    dateTimePreset: z.enum(['iso', 'dotted', 'us', 'custom']).catch('iso'),
    customDateFormat: z.string().trim().min(1).catch('YYYY-MM-DD'),
    customTimeFormat: z.string().trim().min(1).catch('HH:mm'),
    showZone: z.boolean().catch(true),
    templateUrl: z.string().trim().catch('')
});

export type Settings = z.infer<typeof settingsSchema>;

/**
 * Settings for a first start: defanged output, UTC with the zone shown, ISO dates.
 */
export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});

/**
 * Reads stored settings, falling back to the defaults for anything missing or invalid.
 */
export function parseSettings(value: unknown): Settings {
    return settingsSchema.parse(typeof value === 'object' && value !== null ? value : {});
}

/**
 * The date/time settings for `{{date}}` and `{{time}}`. The local zone is passed in
 * (the browser's IANA name), so this stays free of browser APIs.
 */
export function toDateTimeSettings(settings: Settings, localTimeZone: string): DateTimeSettings {
    const preset = DATE_TIME_PRESETS.find(preset => preset.id === settings.dateTimePreset);
    return {
        timeZone: settings.timeZone === 'utc' ? 'UTC' : localTimeZone,
        dateFormat: preset?.dateFormat ?? settings.customDateFormat,
        timeFormat: preset?.timeFormat ?? settings.customTimeFormat,
        showZone: settings.showZone
    };
}
