/**
 * Ready-made date/time formats offered in the settings; anything else is a custom pattern.
 * The example shows 2026-12-15 14:32.
 */
export const DATE_TIME_PRESETS = [
    { id: 'iso', example: '2026-12-15 14:32', dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm' },
    { id: 'dotted', example: '15.12.2026 14:32', dateFormat: 'DD.MM.YYYY', timeFormat: 'HH:mm' },
    { id: 'us', example: '12/15/2026 2:32 PM', dateFormat: 'MM/DD/YYYY', timeFormat: 'h:mm A' }
] as const;
