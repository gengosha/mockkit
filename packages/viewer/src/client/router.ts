import { createRouter, createWebHistory } from 'vue-router'
import DashboardPage from './pages/Dashboard.vue'
import Page from './pages/Page.vue'

export const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    {
      path: '/~dashboard/',
      name: 'dashboard',
      component: DashboardPage,
      meta: {
        layout: 'default',
      },
    },
    {
      path: '/~/:pathMatch(.*)*',
      name: 'page',
      component: Page,
      meta: {
        layout: 'viewer',
      },
      props: route => {
        const rawPathMatch = route.params.pathMatch
        const pathMatch =
          typeof rawPathMatch === 'string' ? rawPathMatch : Array.isArray(rawPathMatch) ? rawPathMatch.join('/') : ''
        const query = route.fullPath.match(/\?[^#]*/)?.[0] ?? ''

        return {
          originalPath: `${pathMatch ? `/${pathMatch}` : '/'}${query}`,
        }
      },
    },
  ],
})
