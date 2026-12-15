import { z } from 'zod';
import { parseTemplateFile } from '@/core/parser';
import type { ParseIssue, ParseResult } from '@/core/parser';
import type { TemplateFile } from '@/core/template';

/**
 * The default template file (the starter set), served next to the app.
 */
export const DEFAULT_TEMPLATE_FILE = 'default-templates.json';

/**
 * How often the template URL is fetched again while the app is open.
 */
export const SOURCE_REFRESH_MINUTES = 15;

/**
 * How long a fetch of the template URL may take.
 */
export const SOURCE_FETCH_TIMEOUT_MS = 15_000;

/**
 * The largest template file that is read; larger files are rejected.
 */
export const MAX_TEMPLATE_FILE_BYTES = 5 * 1024 * 1024;

/**
 * A checked team URL, or why it can't be used.
 */
export type TemplateUrlCheck = { ok: true; url: string } | { ok: false; error: string };

/**
 * Checks a team URL typed by the analyst: a full https URL without a user name or password.
 */
export function validateTemplateUrl(input: string): TemplateUrlCheck {
    const value = input.trim();
    if (!value) return { ok: false, error: 'Enter the URL of a template file' };
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return { ok: false, error: 'Not a valid URL' };
    }
    if (url.protocol !== 'https:') return { ok: false, error: 'The URL must start with https://' };
    if (url.username || url.password) return { ok: false, error: 'The URL can\'t contain a user name or password' };
    return { ok: true, url: url.href };
}

/**
 * Reads the text of a fetched template file; files over the size limit are rejected unread.
 */
export function readTemplateResponse(text: string, byteLength: number): ParseResult {
    if (byteLength > MAX_TEMPLATE_FILE_BYTES) {
        return { ok: false, issues: [{ severity: 'error', path: '(file)', message: `The file is larger than ${MAX_TEMPLATE_FILE_BYTES / 1024 / 1024} MB` }] };
    }
    return parseTemplateFile(text);
}

/**
 * The stored copy of the last good template file: the URL it came from, when, and its text.
 */
const sourceCacheSchema = z.object({
    url: z.string().min(1),
    fetchedAt: z.iso.datetime(),
    text: z.string()
});

export type StoredSourceCache = z.infer<typeof sourceCacheSchema>;

/**
 * The cached template file, read and checked again.
 */
export interface SourceCache {
    url: string;
    fetchedAt: string;
    text: string;
    file: TemplateFile;
    issues: ParseIssue[];
}

/**
 * Reads the stored copy; an unreadable copy, or one whose file no longer parses, is dropped.
 */
export function parseSourceCache(value: unknown): SourceCache | null {
    const stored = sourceCacheSchema.safeParse(value);
    if (!stored.success) return null;
    const parsed = parseTemplateFile(stored.data.text);
    if (!parsed.ok) return null;
    return { ...stored.data, file: parsed.file, issues: parsed.issues };
}
