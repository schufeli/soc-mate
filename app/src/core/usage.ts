import { z } from 'zod';

/**
 * How one template has been used on this machine. Local only, used only for sorting.
 */
export const templateUsageSchema = z.object({
    templateId: z.string().min(1),
    favourite: z.boolean().catch(false),
    lastUsed: z.iso.datetime().optional().catch(undefined),
    useCount: z.number().int().nonnegative().catch(0)
});

export type TemplateUsage = z.infer<typeof templateUsageSchema>;

/**
 * Reads stored usage records, dropping any that cannot be read at all.
 */
export function parseUsage(values: unknown[]): TemplateUsage[] {
    return values.flatMap(value => {
        const result = templateUsageSchema.safeParse(value);
        return result.success ? [result.data] : [];
    });
}
