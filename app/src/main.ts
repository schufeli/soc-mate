import { createApp } from 'vue';
import App from '@/App.vue';
import { createPinia } from 'pinia';
import router from '@/router';
import ui from '@nuxt/ui/vue-plugin';
import { useAppStore } from '@/stores/app.store';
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

app.mount('#app');
