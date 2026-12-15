import type { DefangMode } from '@/core/template';

/**
 * URL schemes that are made unclickable: http(s) → hxxp(s), ftp → fxp.
 */
const SCHEME_PATTERN = /\b(https?|ftp)(?=:\/\/)/gi;

/**
 * The `@` of an email address, recognised by a domain with at least one dot after it.
 */
const EMAIL_AT_PATTERN = /(?<=[\w.+-])@(?=[a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi;

/**
 * Candidates for IPv6 addresses: runs of hex digits and colons not glued to other words.
 * Checked with `isIpv6`, so times (14:32:05) and MAC addresses are left alone.
 */
const IPV6_CANDIDATE_PATTERN = /(?<![\w:])[0-9a-f:]+(?![\w:])/gi;

/**
 * Dotted IPv4 addresses.
 */
const IPV4_PATTERN = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;

/**
 * Domain names: dot-separated labels ending in a TLD of two or more characters that starts with a letter,
 * so version numbers (1.2.3) and abbreviations like "e.g." are left alone.
 */
const DOMAIN_PATTERN = /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]\b/gi;

/**
 * Whether a candidate is a full or `::`-compressed IPv6 address.
 */
function isIpv6(candidate: string): boolean {
    const halves = candidate.split('::');
    if (halves.length > 2) return false;

    const groups = halves.flatMap(half => half === '' ? [] : half.split(':'));
    if (!groups.every(group => /^[0-9a-f]{1,4}$/i.test(group))) return false;

    return halves.length === 2 ? groups.length >= 1 && groups.length <= 7 : groups.length === 8;
}

/**
 * Makes URLs, domains, IP addresses and email addresses unclickable, so pasted indicators
 * cannot be opened by accident: `hxxps://evil[.]com`, `10[.]0[.]0[.]1`, `a[@]b[.]com`, `fe80[:][:]1`.
 * Text that is already defanged stays the same.
 */
export function defang(text: string): string {
    return text
        .replace(SCHEME_PATTERN, scheme => scheme.toLowerCase() === 'ftp' ? `${scheme[0]}x${scheme.slice(2)}` : `${scheme[0]}xx${scheme.slice(3)}`)
        .replace(EMAIL_AT_PATTERN, '[@]')
        .replace(IPV6_CANDIDATE_PATTERN, candidate => isIpv6(candidate) ? candidate.replaceAll(':', '[:]') : candidate)
        .replace(IPV4_PATTERN, ip => ip.replaceAll('.', '[.]'))
        .replace(DOMAIN_PATTERN, domain => domain.replaceAll('.', '[.]'));
}

/**
 * Whether a template's output is defanged: its own override, or else the global setting.
 */
export function shouldDefang(mode: DefangMode, globalDefang: boolean): boolean {
    if (mode === 'always') return true;
    if (mode === 'never') return false;
    return globalDefang;
}
