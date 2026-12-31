<script setup lang="ts">
import { usePractice } from './domain/practice'
import { onMounted, onUnmounted } from 'vue'
import { IonApp, IonPage, IonSpinner } from '@ionic/vue'
import { useStudy } from './domain/study'
import { tabs } from './ui/navigation'

const study = useStudy()
const practice = usePractice()
const refresh = () => practice.now = Date.now()
const timer = setInterval(refresh, 15000)
document.addEventListener('visibilitychange', refresh)
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})
onMounted(study.init)
</script>

<template>
  <IonApp>
    <IonPage>
      <div v-if="study.status === 'loading'" class="center" role="status">
        <IonSpinner /> 正在打开课程…
      </div>
      <div v-else-if="study.status === 'failed'" class="center" role="alert">
        <h2>无法读取学习进度</h2>
        <p>请确认设备有足够的存储空间，再试一次。</p>
        <button class="primary" @click="study.init">重新加载</button>
      </div>
      <template v-else>
        <div v-if="practice.error" class="save-error" role="alert">{{ practice.error }}
          <button :disabled="practice.busy" @click="practice.retrySave()">重试</button>
        </div>
        <RouterView v-slot="{ Component, route }">
          <component :is="Component" :key="route.path" />
        </RouterView>
        <nav v-if="!$route.params.id && $route.path !== '/records'" class="tabs" aria-label="主导航">
          <RouterLink v-for="tab in tabs" :key="tab.path" :to="tab.path" replace>
            <component :is="tab.icon" :size="23" aria-hidden="true" />
            {{ tab.title }}
          </RouterLink>
        </nav>
      </template>
    </IonPage>
  </IonApp>
</template>
