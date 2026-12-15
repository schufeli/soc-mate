import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatTime, formatZone } from '@/core/datetime';
import { DATE_TIME_PRESETS } from '@/core/datetime.constant';

/**
 * 2026-12-15 14:32:07 UTC.
 */
const moment = new Date('2026-12-15T14:32:07Z');

describe('formatDateTime', () => {
    it('formats every token', () => {
        expect(formatDateTime(moment, 'YYYY MM M DD D HH H hh h mm ss A', 'UTC')).toBe('2026 12 12 15 15 14 14 02 2 32 07 PM');
    });

    it('pads and handles midnight and noon on the 12-hour clock', () => {
        expect(formatDateTime(new Date('2026-01-05T00:05:00Z'), 'M/D h:mm A', 'UTC')).toBe('1/5 12:05 AM');
        expect(formatDateTime(new Date('2026-01-05T12:00:00Z'), 'hh:mm A', 'UTC')).toBe('12:00 PM');
        expect(formatDateTime(new Date('2026-01-05T00:05:00Z'), 'HH:mm', 'UTC')).toBe('00:05');
    });

    it('keeps [literal] text and other characters', () => {
        expect(formatDateTime(moment, '[Day] D [of] MMMM, YYYY', 'UTC')).toBe('Day 15 of 1212, 2026');
        expect(formatDateTime(moment, 'YYYY-MM-DD[T]HH:mm[Z]', 'UTC')).toBe('2026-12-15T14:32Z');
    });

    it('uses the given time zone, including the date change', () => {
        expect(formatDateTime(moment, 'YYYY-MM-DD HH:mm', 'Europe/Zurich')).toBe('2026-12-15 15:32');
        expect(formatDateTime(moment, 'YYYY-MM-DD HH:mm', 'Pacific/Kiritimati')).toBe('2026-12-16 04:32');
        expect(formatDateTime(moment, 'MM/DD/YYYY h:mm A', 'America/New_York')).toBe('12/15/2026 9:32 AM');
    });

    it('follows summer time', () => {
        expect(formatDateTime(new Date('2026-03-29T00:30:00Z'), 'HH:mm', 'Europe/Zurich')).toBe('01:30');
        expect(formatDateTime(new Date('2026-03-29T01:30:00Z'), 'HH:mm', 'Europe/Zurich')).toBe('03:30');
    });
});

describe('formatZone', () => {
    it('writes UTC or the offset at that moment', () => {
        expect(formatZone(moment, 'UTC')).toBe('UTC');
        expect(formatZone(moment, 'Europe/Zurich')).toBe('UTC+01:00');
        expect(formatZone(new Date('2026-07-01T12:00:00Z'), 'Europe/Zurich')).toBe('UTC+02:00');
        expect(formatZone(moment, 'America/New_York')).toBe('UTC-05:00');
        expect(formatZone(moment, 'Asia/Kolkata')).toBe('UTC+05:30');
        expect(formatZone(moment, 'Europe/London')).toBe('UTC+00:00');
    });
});

describe('formatDate and formatTime', () => {
    it('produce the preset examples', () => {
        const atExample = new Date('2026-12-15T14:32:00Z');
        for (const preset of DATE_TIME_PRESETS) {
            const settings = { timeZone: 'UTC', dateFormat: preset.dateFormat, timeFormat: preset.timeFormat, showZone: false };
            expect(`${formatDate(atExample, settings)} ${formatTime(atExample, settings)}`).toBe(preset.example);
        }
    });

    it('appends the zone suffix to the time only when enabled', () => {
        const settings = { timeZone: 'Europe/Zurich', dateFormat: 'DD.MM.YYYY', timeFormat: 'HH:mm', showZone: true };
        expect(formatTime(moment, settings)).toBe('15:32 UTC+01:00');
        expect(formatDate(moment, settings)).toBe('15.12.2026');
    });
});
