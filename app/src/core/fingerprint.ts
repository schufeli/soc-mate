import type { Template } from '@/core/template';

/**
 * JSON with sorted keys, to compare values regardless of key order.
 */
export function stableJson(value: unknown): string {
    return JSON.stringify(value, (_key, item: unknown) => item && typeof item === 'object' && !Array.isArray(item)
        ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
        : item);
}

/**
 * A short fingerprint of a template's content (FNV-1a over its stable JSON, as hex). A customised
 * copy stores the fingerprint of the team version it was based on, to notice when that changes.
 * Not a security hash: it only tells versions apart.
 */
export function templateFingerprint(template: Template): string {
    let hash = 0x811c9dc5;
    for (const char of stableJson(template)) {
        hash ^= char.codePointAt(0) ?? 0;
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, '0');
}
