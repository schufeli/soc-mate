import { stableJson, templateFingerprint } from '@/core/fingerprint';
import type { Placeholder, Template } from '@/core/template';

/**
 * Whether the starter/team version of a customised copy changed since the copy was made: its
 * fingerprint differs from `basedOn`, and the copy is not already equal to it. A copy without
 * `basedOn` counts as updated whenever it differs.
 */
export function isSourceUpdated(mine: Template, source: Template, basedOn?: string): boolean {
    const current = templateFingerprint(source);
    if (basedOn === current) return false;
    return templateFingerprint(mine) !== current;
}

/**
 * One line of a line diff.
 */
export interface DiffLine {
    type: 'same' | 'added' | 'removed';
    text: string;
}

/**
 * Compares two texts line by line (longest common subsequence): lines only in `before` are
 * removed, lines only in `after` are added.
 */
export function diffLines(before: string, after: string): DiffLine[] {
    const a = before.split('\n');
    const b = after.split('\n');
    const lengths = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            lengths[i][j] = a[i] === b[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
        }
    }

    const lines: DiffLine[] = [];
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            lines.push({ type: 'same', text: a[i] });
            i++;
            j++;
        } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
            lines.push({ type: 'removed', text: a[i++] });
        } else {
            lines.push({ type: 'added', text: b[j++] });
        }
    }
    while (i < a.length) lines.push({ type: 'removed', text: a[i++] });
    while (j < b.length) lines.push({ type: 'added', text: b[j++] });
    return lines;
}

/**
 * A field that differs between two versions of a template. `placeholders` lists the keys of the
 * fields that were added, removed or changed; the body is compared with `diffLines`.
 */
export type TemplateChange =
    | { field: 'title' | 'category' | 'defang'; mine: string | undefined; theirs: string | undefined }
    | { field: 'tags'; mine: string[]; theirs: string[] }
    | { field: 'placeholders'; added: string[]; removed: string[]; changed: string[] }
    | { field: 'body'; lines: DiffLine[] };

/**
 * Lists what differs between my version of a template and theirs, in form order.
 */
export function compareTemplates(mine: Template, theirs: Template): TemplateChange[] {
    const changes: TemplateChange[] = [];
    if (mine.title !== theirs.title) changes.push({ field: 'title', mine: mine.title, theirs: theirs.title });
    if (mine.category !== theirs.category) changes.push({ field: 'category', mine: mine.category, theirs: theirs.category });
    if (stableJson(mine.tags) !== stableJson(theirs.tags)) changes.push({ field: 'tags', mine: mine.tags, theirs: theirs.tags });
    if (mine.defang !== theirs.defang) changes.push({ field: 'defang', mine: mine.defang, theirs: theirs.defang });
    if (mine.body !== theirs.body) changes.push({ field: 'body', lines: diffLines(mine.body, theirs.body) });

    const byKey = (placeholders: Placeholder[]) => new Map(placeholders.map(placeholder => [placeholder.key, placeholder]));
    const minePlaceholders = byKey(mine.placeholders);
    const theirPlaceholders = byKey(theirs.placeholders);
    const added = [...theirPlaceholders.keys()].filter(key => !minePlaceholders.has(key));
    const removed = [...minePlaceholders.keys()].filter(key => !theirPlaceholders.has(key));
    const changed = [...minePlaceholders.keys()].filter(key => theirPlaceholders.has(key)
        && stableJson(minePlaceholders.get(key)) !== stableJson(theirPlaceholders.get(key)));
    if (added.length || removed.length || changed.length) changes.push({ field: 'placeholders', added, removed, changed });

    return changes;
}
