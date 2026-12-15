import { describe, expect, it } from 'vitest';
import { parseUsage } from '@/core/usage';

describe('parseUsage', () => {
    it('keeps readable records, repairs broken fields and drops unreadable ones', () => {
        expect(parseUsage([
            { templateId: 'a', favourite: true, lastUsed: '2026-12-15T14:32:00.000Z', useCount: 3 },
            { templateId: 'b', favourite: 'yes', lastUsed: 'yesterday', useCount: -1 },
            { favourite: true },
            null
        ])).toEqual([
            { templateId: 'a', favourite: true, lastUsed: '2026-12-15T14:32:00.000Z', useCount: 3 },
            { templateId: 'b', favourite: false, lastUsed: undefined, useCount: 0 }
        ]);
    });
});
