import { describe, expect, it } from 'vitest';
import { SLUG_PATTERN, toSlug } from '@/core/slug';

describe('toSlug', () => {
    it('turns a title into a readable slug', () => {
        expect(toSlug('VirusTotal hash verdict')).toBe('virustotal-hash-verdict');
    });

    it('collapses punctuation and spaces into single hyphens', () => {
        expect(toSlug('  Phishing -- user  reported (O365)!  ')).toBe('phishing-user-reported-o365');
    });

    it('removes accents', () => {
        expect(toSlug('Übersicht Évènement')).toBe('ubersicht-evenement');
    });

    it('returns an empty string when nothing usable is left', () => {
        expect(toSlug('!!! ---')).toBe('');
    });

    it('always produces IDs that match the slug rule', () => {
        for (const title of ['A', 'Hash: SHA256 / MD5', '2026 Q4 report', 'ä_ö_ü']) {
            expect(toSlug(title)).toMatch(SLUG_PATTERN);
        }
    });
});
