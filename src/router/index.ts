import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import PlaceholderView from '@/views/PlaceholderView.vue'
import AccountView from '@/views/AccountView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/exhibit', name: 'exhibit', component: PlaceholderView, props: { title: '苇艺云展馆', owner: '成员A' } },
    { path: '/inspiration', name: 'inspiration', component: PlaceholderView, props: { title: '灵感广场', owner: '成员B' } },
    { path: '/publish', name: 'publish', component: PlaceholderView, props: { title: '发布创意', owner: '成员B' } },
    { path: '/me', name: 'me', component: AccountView },
  ],
})
