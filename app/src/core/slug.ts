/**
 * Rule for template and category IDs: readable slugs, so template files can be edited by hand.
 */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Turns a title into an ID slug: lower case, accents removed, every run of other characters
 * becomes one hyphen. Returns an empty string if the title has no letters or digits.
 */
export function toSlug(title: string): string {
    return title
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

/**
 * Makes an ID unique among the taken ones by appending `-2`, `-3`, … on a collision.
 */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
    if (!taken.has(base)) return base;
    let suffix = 2;
    while (taken.has(`${base}-${suffix}`)) suffix++;
    return `${base}-${suffix}`;
}
