/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import ui from '@nuxt/ui/vite';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { readFileSync } from 'node:fs';

// https://vite.dev/config/
export default defineConfig({
    define: {
        // Shown on the About page; declared in src/env.d.ts.
        __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')).version)
    },
    devtools: {
        // Remove this `apply` property to enable devtools for build as well
        apply: 'serve',
    },
    plugins: [
        vue(),
        ui({
            // Color tokens live in src/style.css, design rules in DESIGN.md.
            theme: {
                colors: [
                    'primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral',
                    'severity-critical', 'severity-high', 'severity-medium', 'severity-low'
                ]
            },
            ui: {
                colors: {
                    primary: 'teal',
                    neutral: 'smoke',
                    'severity-critical': 'crimson',
                    'severity-high': 'ember',
                    'severity-medium': 'ochre',
                    'severity-low': 'pewter'
                },
                button: {
                    // DESIGN.md: hover darkens one step, pressed two (in dark mode the accent lightens instead).
                    // Light primary buttons fill with the exact brand teal (600); text, links and focus use 700 (--ui-primary).
                    compoundVariants: [
                        { color: 'primary', variant: 'solid', class: 'bg-primary-600 hover:bg-primary-700 active:bg-primary-800 dark:bg-primary dark:hover:bg-primary-200 dark:active:bg-primary-100' },
                        { color: 'error', variant: 'solid', class: 'hover:bg-error-800 active:bg-error-900 dark:hover:bg-error-300 dark:active:bg-error-200' },
                        // DESIGN.md: focus shows a 2px teal outline with a 2px offset, on every color and variant.
                        {
                            variant: ['solid', 'outline', 'soft', 'subtle', 'ghost', 'link'],
                            class: 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                        }
                    ]
                },
                table: {
                    // DESIGN.md: 36px rows, 12px Ink Muted header on Surface Elevated, hover on Surface Elevated, no blur.
                    slots: {
                        th: 'px-3 py-2 text-xs font-normal text-muted bg-elevated',
                        td: 'px-3 py-1.5',
                        tbody: '[&>tr]:hover:bg-elevated/60'
                    },
                    variants: {
                        sticky: {
                            true: { thead: 'bg-elevated backdrop-blur-none' }
                        }
                    }
                },
                badge: {
                    // DESIGN.md: 20px high, 2px radius, label weight.
                    slots: { base: 'font-normal' },
                    variants: {
                        size: {
                            xs: { base: 'rounded-xs' },
                            sm: { base: 'rounded-xs' },
                            md: { base: 'rounded-xs py-0.5 px-1.5' },
                            lg: { base: 'rounded-xs' },
                            xl: { base: 'rounded-xs' }
                        }
                    },
                    // DESIGN.md: critical is the only solid badge; the others use the exact soft tints.
                    compoundVariants: [
                        // Classes written out in full so Tailwind finds them.
                        { color: 'severity-critical', variant: 'solid', class: 'bg-severity-critical text-white dark:text-crimson-950' },
                        { color: 'severity-critical', variant: ['soft', 'subtle'], class: 'bg-severity-critical-soft text-severity-critical' },
                        { color: 'severity-high', variant: ['soft', 'subtle'], class: 'bg-severity-high-soft text-severity-high' },
                        { color: 'severity-medium', variant: ['soft', 'subtle'], class: 'bg-severity-medium-soft text-severity-medium' },
                        { color: 'severity-low', variant: ['soft', 'subtle'], class: 'bg-severity-low-soft text-severity-low' }
                    ]
                }
            }
        }),
        tailwindcss()
    ],
    server: {
        host: true,        // listen on 0.0.0.0, not just the container's localhost
        port: 5173,
        strictPort: true,  // fail instead of silently switching ports, so the forward stays correct
    },
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src')
        },
    },
    test: {
        // Tests sit next to the code as *.test.ts; core logic needs no browser.
        include: ['src/**/*.test.ts'],
        environment: 'node'
    }
});
