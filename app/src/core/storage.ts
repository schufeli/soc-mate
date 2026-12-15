import type { BackupState } from '@/core/backup';
import type { Settings } from '@/core/settings';
import type { StoredSourceCache } from '@/core/source';
import type { Category, StoredTemplate } from '@/core/template';
import type { TemplateUsage } from '@/core/usage';

/**
 * Where the app keeps its data. The web app uses IndexedDB; the extension can bring its own adapter.
 * Load functions return raw stored values, which the caller checks with the core parsers.
 */
export interface AppStorage {
    loadSettings: () => Promise<unknown>;
    saveSettings: (settings: Settings) => Promise<void>;
    loadUsage: () => Promise<unknown[]>;
    saveUsage: (usage: TemplateUsage) => Promise<void>;
    deleteUsage: (templateId: string) => Promise<void>;
    loadTemplates: () => Promise<unknown[]>;
    saveTemplate: (template: StoredTemplate) => Promise<void>;
    deleteTemplate: (id: string) => Promise<void>;
    loadCategories: () => Promise<unknown[]>;
    saveCategory: (category: Category) => Promise<void>;
    deleteCategory: (id: string) => Promise<void>;
    loadBackupState: () => Promise<unknown>;
    saveBackupState: (state: BackupState) => Promise<void>;
    loadSourceCache: () => Promise<unknown>;
    saveSourceCache: (cache: StoredSourceCache) => Promise<void>;
}
