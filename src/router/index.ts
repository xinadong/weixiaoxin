import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import AccountView from '@/views/AccountView.vue'
import ExhibitView from '@/views/ExhibitView.vue'
import StoryView from '@/views/StoryView.vue'
import InspirationView from '@/views/InspirationView.vue'
import SubmissionDetailView from '@/views/SubmissionDetailView.vue'
import PublishView from '@/views/PublishView.vue'
import AdminView from '@/views/AdminView.vue'
import InheritorView from '@/views/InheritorView.vue'
import AboutView from '@/views/AboutView.vue'
import { useSessionStore } from '@/stores/session'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/exhibit', name: 'exhibit', component: ExhibitView },
    { path: '/exhibit/:slug', name: 'story', component: StoryView },
    { path: '/inspiration', name: 'inspiration', component: InspirationView },
    {
      path: '/inspiration/:id',
      name: 'submission-detail',
      component: SubmissionDetailView,
    },
    { path: '/publish', name: 'publish', component: PublishView },
    { path: '/me', name: 'me', component: AccountView },
    {
      path: '/admin',
      name: 'admin',
      component: AdminView,
      meta: { roles: ['admin'] },
    },
    {
      path: '/inheritor',
      name: 'inheritor',
      component: InheritorView,
      meta: { roles: ['inheritor', 'admin'] },
    },
    { path: '/about', name: 'about', component: AboutView },
  ],
})

router.beforeEach(async (to) => {
  const roles = to.meta.roles as string[] | undefined
  if (!roles) return true

  const session = useSessionStore()
  if (!session.ready) await session.refresh()
  if (roles.includes(session.role)) return true

  return { name: 'me' }
})