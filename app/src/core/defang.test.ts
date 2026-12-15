import { describe, expect, it } from 'vitest';
import { defang, shouldDefang } from '@/core/defang';

describe('defang', () => {
    it.each([
        ['https://evil.example.com/path/a.php?x=1', 'hxxps://evil[.]example[.]com/path/a[.]php?x=1'],
        ['http://evil.com', 'hxxp://evil[.]com'],
        ['HTTPS://EVIL.COM', 'HxxPS://EVIL[.]COM'],
        ['ftp://files.evil.com', 'fxp://files[.]evil[.]com'],
        ['evil.co.uk', 'evil[.]co[.]uk'],
        ['10.0.0.1', '10[.]0[.]0[.]1'],
        ['http://10.0.0.1:8080/x', 'hxxp://10[.]0[.]0[.]1:8080/x'],
        ['john.doe@evil.com', 'john[.]doe[@]evil[.]com'],
        ['fe80::1', 'fe80[:][:]1'],
        ['2001:db8:85a3:0:0:8a2e:370:7334', '2001[:]db8[:]85a3[:]0[:]0[:]8a2e[:]370[:]7334'],
        ['http://[2001:db8::1]/', 'hxxp://[2001[:]db8[:][:]1]/'],
        ['invoice.zip', 'invoice[.]zip']
    ])('defangs %s', (input, expected) => {
        expect(defang(input)).toBe(expected);
    });

    it.each([
        'Seen at 14:32:05 today',
        'MAC aa:bb:cc:dd:ee:ff',
        'Version 1.2.3, e.g. the latest',
        'std::string',
        'Ratio 3:1',
        'user@localhost'
    ])('leaves %s alone', (input) => {
        expect(defang(input)).toBe(input);
    });

    it('is idempotent', () => {
        const input = 'https://evil.com 10.0.0.1 a@b.com fe80::1';
        expect(defang(defang(input))).toBe(defang(input));
    });

    it('defangs every indicator in free text', () => {
        expect(defang('Beacon to evil.com from 192.168.1.10.\nSender: x@evil.com'))
            .toBe('Beacon to evil[.]com from 192[.]168[.]1[.]10.\nSender: x[@]evil[.]com');
    });
});

describe('shouldDefang', () => {
    it('follows the template override, or else the global setting', () => {
        expect(shouldDefang('always', false)).toBe(true);
        expect(shouldDefang('never', true)).toBe(false);
        expect(shouldDefang('inherit', true)).toBe(true);
        expect(shouldDefang('inherit', false)).toBe(false);
    });
});
