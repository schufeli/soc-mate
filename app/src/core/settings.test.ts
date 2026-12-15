import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings, toDateTimeSettings } from '@/core/settings';

describe('parseSettings', () => {
    it('uses the defaults for nothing stored', () => {
        expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
        expect(DEFAULT_SETTINGS).toEqual({
            defang: true, timeZone: 'utc', dateTimePreset: 'iso', customDateFormat: 'YYYY-MM-DD', customTimeFormat: 'HH:mm', showZone: true, templateUrl: ''
        });
    });

    it('keeps valid fields and replaces only the invalid ones', () => {
        expect(parseSettings({ defang: false, timeZone: 'mars', customTimeFormat: '', unknown: 1 }))
            .toEqual({ ...DEFAULT_SETTINGS, defang: false });
    });
});

describe('toDateTimeSettings', () => {
    it('uses UTC or the given local zone', () => {
        expect(toDateTimeSettings(DEFAULT_SETTINGS, 'Europe/Zurich').timeZone).toBe('UTC');
        expect(toDateTimeSettings({ ...DEFAULT_SETTINGS, timeZone: 'local' }, 'Europe/Zurich').timeZone).toBe('Europe/Zurich');
    });

    it('takes the formats from the preset, or the custom patterns', () => {
        expect(toDateTimeSettings({ ...DEFAULT_SETTINGS, dateTimePreset: 'us' }, 'UTC'))
            .toMatchObject({ dateFormat: 'MM/DD/YYYY', timeFormat: 'h:mm A' });
        expect(toDateTimeSettings({ ...DEFAULT_SETTINGS, dateTimePreset: 'custom', customDateFormat: 'D.M.YY', customTimeFormat: 'HH[h]mm' }, 'UTC'))
            .toMatchObject({ dateFormat: 'D.M.YY', timeFormat: 'HH[h]mm' });
    });
});
