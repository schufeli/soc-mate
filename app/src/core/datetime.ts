/**
 * How `{{date}}` and `{{time}}` are written. The time zone is `'UTC'` or the IANA name
 * the browser reports (e.g. `'Europe/Zurich'`); it is passed in, never read from the runtime.
 */
export interface DateTimeSettings {
    timeZone: string;
    dateFormat: string;
    timeFormat: string;
    showZone: boolean;
}

/**
 * Pattern tokens (Day.js style) and `[literal text]`; longer tokens come first so `MM` wins over `M`.
 */
const TOKEN_PATTERN = /\[([^\]]*)\]|YYYY|MM|M|DD|D|HH|H|hh|h|mm|ss|A/g;

/**
 * One formatter per time zone; creating Intl formatters is expensive and the zone rarely changes.
 */
const partFormatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Numeric calendar and clock parts of a moment in a time zone. The locale only decides
 * how Intl names the parts internally; nothing locale-specific reaches the output.
 */
function dateParts(date: Date, timeZone: string): Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number> {
    let formatter = partFormatters.get(timeZone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
            hourCycle: 'h23'
        });
        partFormatters.set(timeZone, formatter);
    }

    const parts = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, part.value]));
    return {
        year: Number(parts.year),
        month: Number(parts.month),
        day: Number(parts.day),
        hour: Number(parts.hour),
        minute: Number(parts.minute),
        second: Number(parts.second)
    };
}

/**
 * Pads a number to two digits.
 */
function pad(value: number): string {
    return String(value).padStart(2, '0');
}

/**
 * Formats a moment with a Day.js-style pattern in the given time zone.
 * Tokens: YYYY, MM/M, DD/D, HH/H (24 h), hh/h (12 h), mm, ss, A (AM/PM); text in [brackets] is kept as is.
 */
export function formatDateTime(date: Date, pattern: string, timeZone: string): string {
    const parts = dateParts(date, timeZone);
    const hour12 = parts.hour % 12 || 12;

    return pattern.replace(TOKEN_PATTERN, (token: string, literal: string | undefined) => {
        if (literal !== undefined) return literal;
        switch (token) {
            case 'YYYY': return String(parts.year).padStart(4, '0');
            case 'MM': return pad(parts.month);
            case 'M': return String(parts.month);
            case 'DD': return pad(parts.day);
            case 'D': return String(parts.day);
            case 'HH': return pad(parts.hour);
            case 'H': return String(parts.hour);
            case 'hh': return pad(hour12);
            case 'h': return String(hour12);
            case 'mm': return pad(parts.minute);
            case 'ss': return pad(parts.second);
            default: return parts.hour < 12 ? 'AM' : 'PM';
        }
    });
}

/**
 * The time-zone suffix: `UTC`, or the offset of a local zone at that moment (e.g. `UTC+01:00`),
 * which also tells the reader whether summer time applied.
 */
export function formatZone(date: Date, timeZone: string): string {
    if (timeZone === 'UTC') return 'UTC';

    const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
        .formatToParts(date)
        .find(part => part.type === 'timeZoneName')?.value ?? 'GMT';
    const offset = name.replace(/^GMT/, '');
    return `UTC${offset || '+00:00'}`;
}

/**
 * The value of `{{date}}`.
 */
export function formatDate(date: Date, settings: DateTimeSettings): string {
    return formatDateTime(date, settings.dateFormat, settings.timeZone);
}

/**
 * The value of `{{time}}`, with the time-zone suffix if enabled.
 */
export function formatTime(date: Date, settings: DateTimeSettings): string {
    const time = formatDateTime(date, settings.timeFormat, settings.timeZone);
    return settings.showZone ? `${time} ${formatZone(date, settings.timeZone)}` : time;
}
