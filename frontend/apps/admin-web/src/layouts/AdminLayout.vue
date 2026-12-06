<script setup lang="ts">
import SafetyAlertBar from '@hulao/shared/safety-alert'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeftRight,
  BedDouble,
  Bell,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  ContactRound,
  Files,
  FlaskConical,
  HandHeart,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessagesSquare,
  NotebookPen,
  ShieldCheck,
  UsersRound,
  X,
} from 'lucide-vue-next'
import { getReducedTransparency, setReducedTransparency } from '@hulao/shared'
import { useAuthStore, roleLabels } from '../stores/auth'
import { allowedNavigationGroups, allowedRoutes, homeForRole } from '../router/access'
import { mode } from '../services/data'
import ClearLocalDraftsButton from '../components/ClearLocalDraftsButton.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const navigationOpen = ref(false)
const compactNavigation = ref(false)
const compactQuery = window.matchMedia('(max-width: 760px)')
function compactChanged() { compactNavigation.value = compactQuery.matches }
onMounted(() => { compactChanged(); compactQuery.addEventListener('change', compactChanged) })
onBeforeUnmount(() => compactQuery.removeEventListener('change', compactChanged))
const accountOpen = ref(false)
const accountElement = ref<HTMLElement>()
const drafts = ref<InstanceType<typeof ClearLocalDraftsButton>>()
const reducedTransparency = ref(getReducedTransparency())
const preferenceError = ref('')
const groups = computed(() =>
  allowedNavigationGroups(auth.role, mode === 'demo'),
)
const menu = computed(() => allowedRoutes(auth.role))
const activeItem = computed(() =>
  menu.value.find(
    (item) =>
      route.path === item.path || route.path.startsWith(item.path + '/'),
  ),
)
const activeGroup = computed(
  () => activeItem.value?.group,
)
const relatedMenu = computed(() => menu.value.filter(item =>
  item.group === activeGroup.value && item.path !== '/demo' &&
  !groups.value.some(group => group.items.some(main => main.path === item.path)),
))
const navigationElement = ref<HTMLElement>()
const navigationToggle = ref<HTMLButtonElement>()
watch(navigationOpen, async value => {
  await nextTick()
  if (value) navigationElement.value?.querySelector<HTMLElement>('a,button')?.focus()
  else navigationToggle.value?.focus()
})
function navigationKey(event: KeyboardEvent) {
  if (!navigationOpen.value) return
  if (event.key === 'Escape') { navigationOpen.value = false; return }
  if (event.key !== 'Tab') return
  const targets = Array.from(navigationElement.value?.querySelectorAll<HTMLElement>('a,button:not(:disabled)') || [])
  const first = targets[0], last = targets[targets.length - 1]
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
}
const icons = {
  '/followups': ShieldCheck,
  '/settings': Menu,
  '/dashboard': LayoutDashboard,
  '/tasks': ListChecks,
  '/elders': ContactRound,
  '/admission': BedDouble,
  '/assessment': ClipboardCheck,
  '/care-plan': ClipboardList,
  '/quality': ShieldCheck,
  '/coverage': ArrowLeftRight,
  '/changes': NotebookPen,
  '/family': MessagesSquare,
  '/timeline': History,
  '/demo': FlaskConical,
  '/workflows/records': NotebookPen,
  '/workflows/shifts': ClipboardCheck,
  '/workflows/handovers': ClipboardList,
  '/workflows/memories': ContactRound,
  '/workflows/staff': UsersRound,
  '/workflows/incidents': ShieldCheck,
  '/workflows/reports': LayoutDashboard,
  '/recovery': History,
  '/notifications': Bell,
}
function changeTransparency(event: Event) {
  const value = (event.target as HTMLInputElement).checked
  reducedTransparency.value = value
  preferenceError.value = setReducedTransparency(value)
    ? ''
    : '设置已应用，本机保存失败，刷新后可能恢复。'
}
function showDrafts() {
  navigationOpen.value = false
  drafts.value?.show()
}
function logout() {
  accountOpen.value = false
  auth.logout()
  void router.replace('/login')
}
watch(
  () => route.fullPath,
  () => {
    navigationOpen.value = false
    accountOpen.value = false
  },
)
function leaveAccount(event: FocusEvent) {
  if (!accountElement.value?.contains(event.relatedTarget as Node | null))
    accountOpen.value = false
}
</script>

<template>
  <div class="admin-layout">
    <aside
      id="admin-navigation"
      ref="navigationElement"
      class="admin-sidebar"
      :class="{ 'is-open': navigationOpen }"
      aria-label="管理端导航"
      :inert="compactNavigation && !navigationOpen || undefined"
      :aria-hidden="compactNavigation && !navigationOpen || undefined"
      @keydown="navigationKey"
    >
      <RouterLink
        :to="homeForRole(auth.role)"
        class="brand"
        aria-label="护老智交首页"
      >
        <span class="brand-mark" aria-hidden="true">
          <HandHeart :size="24" :stroke-width="1.8" />
        </span>
        <span class="brand-copy">护老智交<small>护理协作管理</small></span>
      </RouterLink>
      <nav class="side-menu" aria-label="业务导航">
        <div v-for="group in groups" :key="group.label" class="nav-group">
          <p class="nav-group-label">
            {{ group.label }}
          </p>
          <RouterLink
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            class="nav-link"
            :class="{ 'is-active': activeItem?.path === item.path || (activeGroup === group.label && !group.items.some(main => main.path === activeItem?.path) && group.items[0]?.path === item.path) }"
            :aria-current="activeItem?.path === item.path ? 'page' : undefined"
            :title="item.label"
          >
            <component
              :is="icons[item.path as keyof typeof icons]"
              :size="18"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
          </RouterLink>
        </div>
      </nav>
      <div class="sidebar-tools">
        <button
          class="nav-link"
          type="button"
          title="打开本机草稿"
          @click="showDrafts"
        >
          <Files :size="18" aria-hidden="true" /><span>草稿管理</span>
        </button>
      </div>
      <div class="sidebar-foot">
        <span class="status-dot" /><span>管理端</span
        ><span>{{ mode === 'demo' ? '本机模拟' : '连接服务器' }}</span>
      </div>
    </aside>
    <button
      v-if="navigationOpen"
      class="navigation-backdrop"
      aria-label="收起导航"
      @click="navigationOpen = false"
    />
    <div class="admin-workspace" :inert="navigationOpen || undefined">
      <header class="page-header hl-glass">
        <button
          class="icon-button navigation-toggle"
          ref="navigationToggle"
          type="button"
          :aria-expanded="navigationOpen"
          aria-controls="admin-navigation"
          :aria-label="navigationOpen ? '收起导航' : '展开导航'"
          @click="navigationOpen = !navigationOpen"
        >
          <component
            :is="navigationOpen ? X : Menu"
            :size="20"
            aria-hidden="true"
          />
        </button>
        <div class="breadcrumb">
          <span>{{ activeGroup }}</span
          ><ChevronRight :size="14" aria-hidden="true" /><strong>{{
            activeItem?.label || '管理端'
          }}</strong>
        </div>
        <div class="header-actions">
          <button
            type="button"
            class="identity-switch"
            aria-label="切换账号"
            title="切换账号"
            @click="logout"
          >
            <ArrowLeftRight :size="17" aria-hidden="true" /><span
              >切换账号</span
            >
          </button>
          <RouterLink
            v-if="auth.role && auth.role !== 'family'"
            to="/notifications"
            class="icon-button"
            title="消息"
            aria-label="消息"
          >
            <Bell :size="20" aria-hidden="true" />
          </RouterLink>
          <span class="mode-label" :class="{ 'is-demo': mode === 'demo' }"
            ><FlaskConical
              v-if="mode === 'demo'"
              :size="14"
              aria-hidden="true"
            />{{ mode === 'demo' ? '本机模拟' : '服务器数据' }}</span
          >
          <ClearLocalDraftsButton ref="drafts" />
          <div
            ref="accountElement"
            class="account-menu"
            @focusout="leaveAccount"
            @keydown.esc="accountOpen = false"
          >
            <button
              type="button"
              class="account-button"
              :aria-label="
                '当前账号 · ' +
                (auth.role ? roleLabels[auth.role] : '权限未识别')
              "
              :aria-expanded="accountOpen"
              aria-controls="account-panel"
              @click="accountOpen = !accountOpen"
            >
              <span class="account-avatar">{{
                (auth.session?.accountKey || '账').slice(0, 1).toUpperCase()
              }}</span>
              <span class="account-role">{{
                auth.role ? roleLabels[auth.role] : '权限未识别'
              }}</span
              ><ChevronDown :size="14" aria-hidden="true" />
            </button>
            <div
              v-if="accountOpen"
              id="account-panel"
              class="account-panel hl-glass"
            >
              <p class="account-id">
                {{ auth.session?.accountKey }}
              </p>
              <p class="muted">
                管理端 · {{ auth.role ? roleLabels[auth.role] : '权限未识别' }}
              </p>
              <label class="preference-toggle"
                ><span>降低透明度</span
                ><input
                  type="checkbox"
                  role="switch"
                  :checked="reducedTransparency"
                  @change="changeTransparency"
              /></label>
              <p
                v-if="preferenceError"
                class="warning-text preference-error"
                role="status"
              >
                {{ preferenceError }}
              </p>
              <button type="button" class="account-logout" @click="logout">
                <LogOut :size="17" aria-hidden="true" />退出登录
              </button>
            </div>
          </div>
        </div>
      </header>
      <main class="admin-main">
        <SafetyAlertBar :key="auth.role || 'guest'" />
        <nav v-if="relatedMenu.length" class="workspace-subnav" aria-label="当前业务相关入口">
          <RouterLink v-for="item in relatedMenu" :key="item.path" :to="item.path" :aria-current="activeItem?.path === item.path ? 'page' : undefined">{{ item.label }}</RouterLink>
        </nav>
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.workspace-subnav { display:flex; flex-wrap:wrap; gap:8px 16px; margin-bottom:16px; border-bottom:1px solid var(--hl-border); }
.workspace-subnav a { display:inline-flex; align-items:center; min-height:44px; }
.workspace-subnav a[aria-current] { font-weight:700; border-bottom:2px solid var(--hl-primary); }
.sidebar-tools {
  padding: 8px 12px 0;
  border-top: 1px solid var(--hl-border, #dce3e7);
}
</style>
