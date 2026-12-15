import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';
import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';

/**
 * Browser APIs that pure core logic must not touch; values such as clipboard text
 * or the current time are passed in as arguments, so the future extension can reuse it.
 */
const browserGlobals = ['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'indexedDB', 'fetch']
    .map(name => ({ name, message: 'src/core is pure logic: pass browser values in as arguments.' }));

export default defineConfig(
    globalIgnores(['dist/', 'auto-imports.d.ts', 'components.d.ts']),

    tseslint.configs.recommended,
    pluginVue.configs['flat/recommended'],

    {
        files: ['**/*.vue'],
        languageOptions: {
            parserOptions: { parser: tseslint.parser }
        }
    },

    {
        languageOptions: {
            globals: { ...globals.browser }
        },
        plugins: { '@stylistic': stylistic },
        rules: {
            // Coding style (CLAUDE.md): 4 spaces, semicolons, single quotes.
            '@stylistic/indent': ['error', 4],
            '@stylistic/semi': ['error', 'always'],
            '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
            '@stylistic/no-trailing-spaces': 'error',
            'vue/html-indent': ['error', 4, { alignAttributesVertically: false }],

            // Template layout is left to the author; these would restyle the existing templates.
            'vue/max-attributes-per-line': 'off',
            'vue/singleline-html-element-content-newline': 'off',
            'vue/multiline-html-element-content-newline': 'off',
            'vue/html-self-closing': 'off',
            'vue/html-closing-bracket-newline': 'off',
            'vue/first-attribute-linebreak': 'off',

            // Local imports use the @/ alias only; type-only imports use `import type`.
            'no-restricted-imports': ['error', {
                patterns: [{ group: ['./*', '../*'], message: 'Use the @/ alias instead of relative imports.' }]
            }],
            '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'separate-type-imports' }]
        }
    },

    {
        // Pure logic shared with the future extension: no Vue, no app libraries, no browser APIs.
        files: ['src/core/**'],
        rules: {
            'no-restricted-imports': ['error', {
                patterns: [
                    { group: ['./*', '../*'], message: 'Use the @/ alias instead of relative imports.' },
                    { group: ['vue', 'pinia', 'vue-router', '@vueuse/*', '@nuxt/*'], message: 'src/core must not depend on Vue or app libraries.' },
                    { regex: '^@/(?!core/)', message: 'src/core may only import from src/core.' }
                ]
            }],
            'no-restricted-globals': ['error', ...browserGlobals]
        }
    },

    {
        // Config files run in Node.
        files: ['*.config.ts'],
        languageOptions: {
            globals: { ...globals.node }
        }
    }
);
