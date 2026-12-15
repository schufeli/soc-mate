import { formatDate, formatTime } from '@/core/datetime';
import { defang } from '@/core/defang';
import { RESERVED_TOKENS, isNumeric } from '@/core/template';
import type { DateTimeSettings } from '@/core/datetime';
import type { Placeholder, Template } from '@/core/template';

/**
 * A `{{key}}` token: exactly two braces, no spaces. Anything else is literal text.
 */
const TOKEN_PATTERN = /\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}/g;

/**
 * Values the browser provides for the reserved tokens. Clipboard text is missing when
 * reading the clipboard is blocked; `{{clipboard}}` then stays empty and is filled by hand.
 */
export interface TokenContext {
    clipboard?: string;
    now: Date;
    dateTime: DateTimeSettings;
}

/**
 * Everything needed to produce the final text.
 */
export interface FillContext extends TokenContext {
    defang: boolean;
}

/**
 * A piece of the filled text: template prose, or an inserted value (placeholder or reserved token).
 * The preview can highlight values and missing fields without rendering HTML.
 */
export type Segment =
    | { kind: 'text'; text: string }
    | { kind: 'value'; key: string; text: string; missing: boolean };

/**
 * Whether a key is one of the automatic tokens.
 */
export function isReservedToken(key: string): boolean {
    return (RESERVED_TOKENS as readonly string[]).includes(key);
}

/**
 * The placeholder keys used in a body, in order of first use, without reserved tokens.
 */
export function findPlaceholderKeys(body: string): string[] {
    const keys = [...body.matchAll(TOKEN_PATTERN)].map(match => match[1]);
    return [...new Set(keys)].filter(key => !isReservedToken(key));
}

/**
 * Whether a placeholder still has nothing set but its key, as when it was first detected.
 */
function isUnconfigured(placeholder: Placeholder): boolean {
    return placeholder.type === 'text' && !placeholder.required && !placeholder.label
        && placeholder.default === undefined && placeholder.options === undefined;
}

/**
 * Matches the placeholder definitions to a body while it is edited: one definition per `{{key}}`
 * in order of first use, new keys get a plain text placeholder. Definitions no longer used are kept
 * at the end if they were configured, so a typo in the body does not lose their settings;
 * unconfigured ones (e.g. from typing `{{hash}}` letter by letter) are dropped.
 */
export function syncPlaceholders(body: string, placeholders: Placeholder[]): Placeholder[] {
    const used = findPlaceholderKeys(body);
    const byKey = new Map(placeholders.map(placeholder => [placeholder.key, placeholder]));
    const current = used.map(key => byKey.get(key) ?? { key, type: 'text' as const, required: false });
    const unused = placeholders.filter(placeholder => !used.includes(placeholder.key) && !isUnconfigured(placeholder));
    return [...current, ...unused];
}

/**
 * The value of a reserved token at this moment.
 */
function reservedValue(token: string, ctx: TokenContext): string {
    if (token === 'clipboard') return ctx.clipboard ?? '';
    if (token === 'date') return formatDate(ctx.now, ctx.dateTime);
    return formatTime(ctx.now, ctx.dateTime);
}

/**
 * Replaces the reserved tokens in a text (e.g. a default value) with their current values.
 */
export function resolveTokens(text: string, ctx: TokenContext): string {
    return text.replace(TOKEN_PATTERN, (match: string, key: string) => isReservedToken(key) ? reservedValue(key, ctx) : match);
}

/**
 * Whether the template needs the fill-in form. Without placeholders it is copied immediately.
 */
export function hasPlaceholders(template: Template): boolean {
    return template.placeholders.length > 0;
}

/**
 * Starting values for the form: each placeholder's default with reserved tokens resolved, or empty.
 */
export function initialValues(template: Template, ctx: TokenContext): Record<string, string> {
    return Object.fromEntries(template.placeholders.map(placeholder => [
        placeholder.key,
        placeholder.default === undefined ? '' : resolveTokens(placeholder.default, ctx)
    ]));
}

/**
 * Problems with the filled values, by placeholder key; an empty object means the text can be copied.
 */
export function validateValues(template: Template, values: Record<string, string>): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const placeholder of template.placeholders) {
        const value = values[placeholder.key] ?? '';
        if (value.trim() === '') {
            if (placeholder.required) errors[placeholder.key] = 'Required';
        } else if (placeholder.type === 'number' && !isNumeric(value)) {
            errors[placeholder.key] = 'Must be a number';
        } else if (placeholder.type === 'select' && !placeholder.options?.includes(value)) {
            errors[placeholder.key] = 'Must be one of the options';
        }
    }
    return errors;
}

/**
 * Fills the body with the values and the reserved tokens. Inserted values are defanged when
 * `ctx.defang` is set; the template's own prose never is. Keys without a placeholder definition
 * stay as literal text, so a half-written template still previews.
 */
export function renderTemplate(template: Template, values: Record<string, string>, ctx: FillContext): Segment[] {
    const defined = new Set(template.placeholders.map(placeholder => placeholder.key));
    const segments: Segment[] = [];
    let last = 0;

    for (const match of template.body.matchAll(TOKEN_PATTERN)) {
        const key = match[1];
        if (!isReservedToken(key) && !defined.has(key)) continue;

        if (match.index > last) segments.push({ kind: 'text', text: template.body.slice(last, match.index) });
        const value = isReservedToken(key) ? reservedValue(key, ctx) : values[key] ?? '';
        segments.push({ kind: 'value', key, text: ctx.defang ? defang(value) : value, missing: value.trim() === '' });
        last = match.index + match[0].length;
    }

    if (last < template.body.length) segments.push({ kind: 'text', text: template.body.slice(last) });
    return segments;
}

/**
 * The plain text that is copied.
 */
export function segmentsToText(segments: Segment[]): string {
    return segments.map(segment => segment.text).join('');
}
