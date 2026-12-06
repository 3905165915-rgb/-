import { computed, type Ref } from 'vue'
import {
  clearSession,
  normalizeRole,
  saveSession,
  type AppMode,
  type FrontendSession,
  type Role,
} from './session'

interface AuthResult {
  access_token?: string
  user_id?: string
  role?: string
}

interface AuthDependencies {
  mode: AppMode
  session: Ref<FrontendSession | null>
  gateway: {
    login: (credentials: {
      username: string
      password: string
    }) => Promise<AuthResult>
  }
  clearQueryCache: () => void
}

export const roleLabels: Record<Role, string> = {
  admin: '管理员',
  supervisor: '照护主管',
  caregiver: '护理员',
  nurse: '照护专员',
  family: '家属',
}

export function useAuthSession({
  mode,
  session,
  gateway,
  clearQueryCache,
}: AuthDependencies) {
  const role = computed(() => session.value?.role ?? null)

  function updateSession(next: FrontendSession | null) {
    if (next) saveSession(next)
    else clearSession()
    session.value = next
    clearQueryCache()
  }

  async function login(username: string, password: string) {
    const accountKey = username.trim()
    if (!accountKey || !password) throw new Error('请填写账号和密码。')
    const result = await gateway.login({ username: accountKey, password })
    const next: FrontendSession = {
      mode,
      accountKey,
      userId: result.user_id,
      role: normalizeRole(result.role),
      accessToken: mode === 'api' ? result.access_token : undefined,
      demoPasswordVerified: mode === 'demo' ? true : undefined,
    }
    if (mode === 'api' && !next.accessToken)
      throw new Error('登录响应缺少凭证。')
    if (!next.role) throw new Error('登录响应缺少有效角色，请重新登录。')
    updateSession(next)
  }

  function logout() {
    updateSession(null)
  }

  return { session, role, login, logout }
}
