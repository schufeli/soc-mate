import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { useAppStore } from '@/stores/app.store';

/**
 * Extends vue-router's RouteMeta with app-specific metadata.
 * This includes title and optional icon.
 */
declare module 'vue-router' {
    interface RouteMeta {
        /**
         * Title of the route.
         */
        title?: string;
        /**
         * Optional icon for the route.
         */
        icon?: string;
        /**
         * If the route is on the navbar
         */
        onNavbar?: boolean;
    }
}

/**
 * Array of route definitions.
 * Each route includes path, name, component, and metadata.
 */
const routes: Array<RouteRecordRaw> = [
    {
        path: '/',
        component: () => import('@/layouts/DefaultLayout.vue'),
        children: [
            {
                path: '',
                name: 'home',
                component: () => import('@/views/HomeView.vue'),
                meta: {
                    title: 'Home',
                    icon: 'i-lucide-house',
                    onNavbar: true,
                }
            },
            {
                path: ':pathMatch(.*)*',
                name: 'not-found',
                component: () => import('@/views/NotFoundView.vue')
            }
        ]
    }
];

const router = createRouter({
    history: createWebHistory(),
    routes: routes,
    scrollBehavior() {
        return { top: 0 };
    }
});

/**
 * Navigation errors (e.g. a lazy route chunk failing to load) show the error page.
 */
router.onError(err => {
    console.error(err);
    useAppStore().setError(err);
});

/**
 * Navigating to another page leaves the error page.
 */
router.afterEach((to, from) => {
    if (to.path !== from.path) useAppStore().clearError();
});

export default router;
