import { createApp } from 'vue';
import App from '@/App.vue';
import { createPinia } from 'pinia';
import router from '@/router';
import ui from '@nuxt/ui/vue-plugin';
import { useAppStore } from '@/stores/app.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useTemplatesStore } from '@/stores/templates.store';
import { useUsageStore } from '@/stores/usage.store';
import '@/style.css';

const app = createApp(App)
    .use(createPinia())
    .use(router)
    .use(ui);

/**
 * Uncaught Vue errors (setup, render, lifecycle, watchers, event handlers) show the error page.
 * They are only logged to the console, never reported anywhere.
 */
app.config.errorHandler = err => {
    console.error(err);
    useAppStore().setError(err);
};

/**
 * Settings, usage and personal templates are loaded from the browser storage once, before the
 * first render, so the first copy already uses the analyst's settings. Failures fall back to the defaults.
 */
await Promise.all([useSettingsStore().load(), useUsageStore().load(), useTemplatesStore().load()]);

app.mount('#app');
