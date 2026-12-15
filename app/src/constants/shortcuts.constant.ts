/**
 * One keyboard shortcut: the keys pressed together (as `UKbd` values; `meta` shows Ctrl, or ⌘ on a Mac)
 * and what they do.
 */
export interface Shortcut {
    /** Keys pressed together, e.g. `['meta', 'enter']`. */
    keys: string[];
    /** What the shortcut does. */
    label: string;
}

/**
 * The keyboard shortcuts of the library, shown on the About page.
 */
export const SHORTCUTS: Shortcut[] = [
    { keys: ['/'], label: 'Search templates' },
    { keys: ['meta', 'k'], label: 'Search templates, also while typing in a field' },
    { keys: ['arrowup'], label: 'Previous template in the list' },
    { keys: ['arrowdown'], label: 'Next template in the list' },
    { keys: ['enter'], label: 'Open the selected template' },
    { keys: ['tab'], label: 'Next placeholder field' },
    { keys: ['meta', 'enter'], label: 'Copy the filled text; save in the editor and dialogs' },
    { keys: ['escape'], label: 'Clear the form, close the template and go back to search (Undo is offered); cancel in the editor' }
];

/**
 * The shortcuts shown in the first-start hint above the library list.
 */
export const FIRST_START_SHORTCUTS: Shortcut[] = [
    { keys: ['/'], label: 'search' },
    { keys: ['enter'], label: 'open' },
    { keys: ['meta', 'enter'], label: 'copy' },
    { keys: ['escape'], label: 'clear' }
];
