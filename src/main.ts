import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { IonicVue } from '@ionic/vue'
import { createRouter, createWebHashHistory } from '@ionic/vue-router'
import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import '@ionic/vue/css/core.css'
import '@ionic/vue/css/normalize.css'
import '@ionic/vue/css/structure.css'
import './ui/theme.css'
import './ui/exam.css'
import App from './App.vue'
import Home from './ui/Home.vue'
import Secondary from './ui/Secondary.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: Home },
    { path: '/lesson/:id', component: () => import('./ui/Reader.vue') },
    { path: '/bank', component: () => import('./ui/Bank.vue') },
    { path: '/records', component: () => import('./ui/Records.vue') },
    { path: '/mistakes', component: () => import('./ui/Mistakes.vue') },
    { path: '/exam/:id', component: () => import('./ui/Exam.vue') },
    { path: '/:tab(interview|profile)', component: Secondary },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
const app = createApp(App).use(IonicVue, { mode: 'md', hardwareBackButton: false })
  .use(createPinia()).use(router)
router.isReady().then(() => app.mount('#app'))

if (Capacitor.isNativePlatform()) {
  NativeApp.addListener('backButton', () => {
    const dialog = document.querySelector('dialog[open]')
    if (dialog instanceof HTMLDialogElement) dialog.close()
    else if (router.currentRoute.value.path.startsWith('/exam/')) router.back()
    else if (router.currentRoute.value.path === '/records') void router.replace('/bank')
    else if (router.currentRoute.value.path !== '/') void router.replace('/')
    else void NativeApp.minimizeApp()
  })
}
