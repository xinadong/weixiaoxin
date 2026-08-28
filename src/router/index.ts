import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import PlaceholderView from '@/views/PlaceholderView.vue'
import AccountView from '@/views/AccountView.vue'
import ExhibitView from '@/views/ExhibitView.vue'
import StoryView from '@/views/StoryView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/exhibit', name: 'exhibit', component: ExhibitView },
    { path: '/exhibit/:slug', name: 'story', component: StoryView },
    { path: '/inspiration', name: 'inspiration', component: PlaceholderView, props: { title: '灵感广场', owner: '成员B' } },
    { path: '/publish', name: 'publish', component: PlaceholderView, props: { title: '发布创意', owner: '成员B' } },
    { path: '/me', name: 'me', component: AccountView },
  ],
})
