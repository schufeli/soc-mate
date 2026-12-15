import { z } from 'zod';
import { SLUG_PATTERN } from '@/core/slug';

/**
 * Automatic tokens filled in by the app. They may appear in a body or a default value,
 * but can never be defined as placeholders.
 */
export const RESERVED_TOKENS = ['clipboard', 'date', 'time'] as const;

/**
 * Rule for placeholder keys: a letter, then letters, digits or underscores, so `{{key}}` stays readable.
 */
export const PLACEHOLDER_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]*$/;

/**
 * Whether a value consists of exactly one reserved token, e.g. `{{clipboard}}`.
 */
export function isReservedTokenValue(value: string): boolean {
    return RESERVED_TOKENS.some(token => value === `{{${token}}}`);
}

/**
 * ID of a template or category: a readable slug, so files can be edited by hand.
 */
const slugSchema = z.string().regex(SLUG_PATTERN, 'Must be a slug: lower-case letters and digits separated by single hyphens');

/**
 * The input field a placeholder gets in the fill-in form.
 */
export const placeholderTypeSchema = z.enum(['text', 'multiline', 'select', 'number']);

/**
 * Per-template defanging: follow the global setting, or override it.
 */
export const defangModeSchema = z.enum(['inherit', 'always', 'never']);

/**
 * One fillable field of a template. Only defined here; the body refers to it as `{{key}}`.
 */
export const placeholderSchema = z.strictObject({
    key: z.string()
        .regex(PLACEHOLDER_KEY_PATTERN, 'Must start with a letter and contain only letters, digits and underscores')
        .refine(key => !(RESERVED_TOKENS as readonly string[]).includes(key), 'Is a reserved token (clipboard, date, time)'),
    label: z.string().trim().min(1).optional(),
    type: placeholderTypeSchema.default('text'),
    required: z.boolean().default(false),
    default: z.string().optional(),
    options: z.array(z.string().trim().min(1)).min(1).optional()
}).superRefine((placeholder, ctx) => {
    if (placeholder.type === 'select') {
        if (!placeholder.options) {
            ctx.addIssue({ code: 'custom', path: ['options'], message: 'A select placeholder needs options' });
        } else if (new Set(placeholder.options).size !== placeholder.options.length) {
            ctx.addIssue({ code: 'custom', path: ['options'], message: 'Options must be unique' });
        } else if (placeholder.default !== undefined && !placeholder.options.includes(placeholder.default)) {
            ctx.addIssue({ code: 'custom', path: ['default'], message: 'The default must be one of the options' });
        }
    } else if (placeholder.options) {
        ctx.addIssue({ code: 'custom', path: ['options'], message: 'Only select placeholders have options' });
    }

    if (placeholder.type === 'number' && placeholder.default !== undefined
        && !isReservedTokenValue(placeholder.default) && !isNumeric(placeholder.default)) {
        ctx.addIssue({ code: 'custom', path: ['default'], message: 'The default must be a number' });
    }
});

/**
 * A filter group for templates. Templates without a known category are "Uncategorised".
 */
export const categorySchema = z.strictObject({
    id: slugSchema,
    label: z.string().trim().min(1)
});

/**
 * One reusable text with its placeholders.
 */
export const templateSchema = z.strictObject({
    id: slugSchema,
    title: z.string().trim().min(1, 'Required'),
    category: slugSchema.optional(),
    tags: z.array(z.string().trim().min(1)).default([]),
    defang: defangModeSchema.default('inherit'),
    body: z.string().trim().min(1, 'Required'),
    placeholders: z.array(placeholderSchema).default([])
});

/**
 * The template file format: starter set, team URL and "templates only" export.
 * Template files never carry app settings.
 */
export const templateFileSchema = z.strictObject({
    $schema: z.string().optional(),
    schemaVersion: z.literal(1),
    name: z.string().trim().min(1),
    updated: z.iso.date(),
    categories: z.array(categorySchema).default([]),
    templates: z.array(templateSchema)
});

export type PlaceholderType = z.infer<typeof placeholderTypeSchema>;
export type DefangMode = z.infer<typeof defangModeSchema>;
export type Placeholder = z.infer<typeof placeholderSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Template = z.infer<typeof templateSchema>;
export type TemplateFile = z.infer<typeof templateFileSchema>;

/**
 * Where a template comes from: the default starter set, the team URL, written by the analyst,
 * or a personal copy of a starter/team template with the same ID.
 */
export type TemplateSource = 'starter' | 'team' | 'personal' | 'customised';

/**
 * A personal template as stored. `basedOn` is the fingerprint of the starter/team version a
 * customised copy was made from; it is never part of a template file.
 */
export type StoredTemplate = Template & { basedOn?: string };

/**
 * JSON Schema of the template file, published for hand editing (autocompletion in editors).
 * Describes the file as written, so fields with a default are optional.
 */
export function templateFileJsonSchema(): Record<string, unknown> {
    return {
        ...z.toJSONSchema(templateFileSchema, { io: 'input', target: 'draft-2020-12' }),
        title: 'SOC-MATE template file'
    };
}

/**
 * Whether a string is a finite decimal number, as typed into a number field.
 */
export function isNumeric(value: string): boolean {
    return /^-?\d+(\.\d+)?$/.test(value.trim());
}
