import { ref } from 'vue';
import { defineStore } from 'pinia';
import { shouldDefang } from '@/core/defang';
import { initialValues, renderTemplate, segmentsToText, validateValues } from '@/core/placeholders';
import { useSettingsStore } from '@/stores/settings.store';
import { useUsageStore } from '@/stores/usage.store';
import type { Segment } from '@/core/placeholders';
import type { Template } from '@/core/template';

/**
 * The outcome of a copy: done, values that need fixing, or a clipboard the browser refused.
 */
export type CopyResult =
    | { ok: true }
    | { ok: false; reason: 'invalid'; errors: Record<string, string> }
    | { ok: false; reason: 'clipboard' };

/**
 * The values of one template as they were before Esc, for Undo.
 */
interface ClearedValues {
    templateId: string;
    values: Record<string, string>;
}

/**
 * Whether a template needs the clipboard, in its body or in a default value.
 */
function usesClipboard(template: Template): boolean {
    return template.body.includes('{{clipboard}}')
        || template.placeholders.some(placeholder => placeholder.default?.includes('{{clipboard}}'));
}

export const useFillStore = defineStore('fill', () => {
    /**
     * Filled values per template ID. Session only: kept while switching templates, gone on reload.
     */
    const values = ref<Record<string, Record<string, string>>>({});

    /**
     * Clipboard text read when a template was opened, per template ID. Missing when reading was blocked.
     */
    const clipboardText = ref<Record<string, string | undefined>>({});

    /**
     * Whether the last attempt to read the clipboard was blocked, so the form can say why a field is empty.
     */
    const isClipboardBlocked = ref(false);

    /**
     * Validation errors per template ID, shown after a copy attempt until the field changes.
     */
    const errors = ref<Record<string, Record<string, string>>>({});

    /**
     * The values removed by the last Esc, until they are restored or replaced.
     */
    const lastCleared = ref<ClearedValues | null>(null);

    /**
     * Reads the clipboard; returns nothing when the browser or the company policy blocks it.
     */
    async function readClipboard(): Promise<string | undefined> {
        try {
            const text = await navigator.clipboard.readText();
            isClipboardBlocked.value = false;
            return text;
        } catch {
            isClipboardBlocked.value = true;
            return undefined;
        }
    }

    /**
     * Prepares a template for filling: on first open in the session, its defaults are set,
     * with `{{clipboard}}` read from the clipboard only if the template uses it.
     */
    async function open(template: Template) {
        if (values.value[template.id]) return;
        const clipboard = usesClipboard(template) ? await readClipboard() : undefined;
        if (values.value[template.id]) return;
        clipboardText.value[template.id] = clipboard;
        values.value[template.id] = initialValues(template, {
            clipboard,
            now: new Date(),
            dateTime: useSettingsStore().dateTimeSettings
        });
    }

    /**
     * Changes one filled value and clears its error.
     */
    function setValue(templateId: string, key: string, value: string) {
        values.value[templateId] = { ...values.value[templateId], [key]: value };
        if (errors.value[templateId]?.[key]) delete errors.value[templateId][key];
    }

    /**
     * The filled text in pieces, for the live preview, at the given moment.
     */
    function preview(template: Template, now: Date): Segment[] {
        const settingsStore = useSettingsStore();
        return renderTemplate(template, values.value[template.id] ?? {}, {
            clipboard: clipboardText.value[template.id],
            now,
            dateTime: settingsStore.dateTimeSettings,
            defang: shouldDefang(template.defang, settingsStore.settings.defang)
        });
    }

    /**
     * Copies the filled text as plain text and records the use. The form stays filled,
     * so the text can be copied again after an interruption.
     */
    async function copy(template: Template): Promise<CopyResult> {
        await open(template);
        const filled = values.value[template.id] ?? {};
        const invalid = validateValues(template, filled);
        errors.value[template.id] = invalid;
        if (Object.keys(invalid).length) return { ok: false, reason: 'invalid', errors: invalid };

        try {
            await navigator.clipboard.writeText(segmentsToText(preview(template, new Date())));
        } catch (err) {
            console.error(err);
            return { ok: false, reason: 'clipboard' };
        }
        await useUsageStore().recordUse(template.id);
        return { ok: true };
    }

    /**
     * Clears the form back to its defaults (reading the clipboard again) and keeps the old values for Undo.
     */
    async function clear(template: Template) {
        const previous = values.value[template.id];
        if (previous) lastCleared.value = { templateId: template.id, values: previous };
        delete values.value[template.id];
        delete errors.value[template.id];
        await open(template);
    }

    /**
     * Restores the values removed by the last Esc.
     */
    function undoClear() {
        if (!lastCleared.value) return;
        values.value[lastCleared.value.templateId] = lastCleared.value.values;
        lastCleared.value = null;
    }

    /**
     * Forgets a template's filled values after it was edited or deleted, so its form starts fresh.
     */
    function reset(templateId: string) {
        delete values.value[templateId];
        delete errors.value[templateId];
        delete clipboardText.value[templateId];
        if (lastCleared.value?.templateId === templateId) lastCleared.value = null;
    }

    return { values, isClipboardBlocked, errors, lastCleared, open, setValue, preview, copy, clear, undoClear, reset };
});
