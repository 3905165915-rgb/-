import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAuthSession } from './auth-session'
import {
  clearSession,
  readSession,
  saveSession,
  type AppMode,
  type FrontendSession,
} from './session'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
}
beforeEach(() => {
  vi.stubGlobal('sessionStorage', new MemoryStorage())
  vi.stubGlobal('localStorage', new MemoryStorage())
})
afterEach(() => vi.unstubAllGlobals())
describe('session isolation', () => {
  it('handles malformed JSON and invalid schemas without throwing', () => {
    for (const raw of [
      '{',
      '{}',
      '{"mode":"demo","accountKey":4}',
      '{"mode":"api","accountKey":"a","accessToken":4}',
    ]) {
      sessionStorage.setItem('hulao:session:v2', raw)
      expect(readSession()).toBeNull()
    }
  })
  it('uses only tab storage and clears legacy shared tokens', () => {
    localStorage.setItem('hulao:session', 'old-token')
    saveSession({ mode: 'demo', accountKey: 'a', role: 'caregiver' })
    expect(localStorage.getItem('hulao:session')).toBeNull()
    expect(readSession()?.accountKey).toBe('a')
    vi.stubGlobal('sessionStorage', new MemoryStorage())
    expect(readSession()).toBeNull()
  })
  it('unknown role stays denied, then clears safely', () => {
    sessionStorage.setItem(
      'hulao:session:v2',
      JSON.stringify({ mode: 'api', accountKey: 'x', role: 'root' }),
    )
    expect(readSession()?.role).toBeNull()
    clearSession()
    expect(readSession()).toBeNull()
  })
})

describe('authentication session updates', () => {
  function setup(mode: AppMode) {
    const session = ref<FrontendSession | null>(null)
    const gateway = { login: vi.fn(), demoLogin: vi.fn() }
    const stateAtCacheClear = vi.fn()
    const auth = useAuthSession({
      mode,
      session,
      gateway,
      clearQueryCache: () => stateAtCacheClear(readSession(), session.value),
    })
    return { auth, gateway, stateAtCacheClear }
  }

  it('writes storage and reactive state before clearing the cache on login and logout', async () => {
    const { auth, gateway, stateAtCacheClear } = setup('api')
    gateway.login.mockResolvedValue({
      user_id: 'synthetic-staff',
      role: '护理员',
      access_token: 'synthetic-token',
    })
    const session = {
      mode: 'api',
      accountKey: 'staff',
      userId: 'synthetic-staff',
      role: 'caregiver',
      accessToken: 'synthetic-token',
    }
    await auth.login(' staff ', 'test-password')
    expect(gateway.login).toHaveBeenCalledWith({
      username: 'staff',
      password: 'test-password',
    })
    expect(auth.role.value).toBe('caregiver')
    expect(stateAtCacheClear).toHaveBeenNthCalledWith(1, session, session)
    auth.logout()
    expect(auth.role.value).toBeNull()
    expect(stateAtCacheClear).toHaveBeenNthCalledWith(2, null, null)
  })

  it('preserves the session and cache when an API login receipt is rejected', async () => {
    const { auth, gateway, stateAtCacheClear } = setup('api')
    gateway.demoLogin.mockResolvedValueOnce({
      role: 'supervisor',
      access_token: 'synthetic-token',
    })
    await auth.demoRoleLogin('supervisor')
    expect(readSession()?.accountKey).toBe('照护主管')
    const current = readSession()

    gateway.demoLogin.mockResolvedValueOnce({
      role: 'admin',
      access_token: 'wrong-role-token',
    })
    await expect(auth.demoRoleLogin('supervisor')).rejects.toThrow(
      '演示登录响应与所选身份不一致',
    )
    gateway.login.mockResolvedValueOnce({ role: 'caregiver' })
    await expect(auth.login('staff', 'test-password')).rejects.toThrow(
      '登录响应缺少凭证',
    )
    expect(readSession()).toEqual(current)
    expect(auth.session.value).toEqual(current)
    expect(stateAtCacheClear).toHaveBeenCalledTimes(1)
  })

  it('creates an isolated local demo session without calling the gateway', async () => {
    const { auth, gateway, stateAtCacheClear } = setup('demo')
    await auth.demoRoleLogin('caregiver')
    const localSession = {
      mode: 'demo',
      accountKey: 'demo-caregiver',
      role: 'caregiver',
    }
    expect(gateway.demoLogin).not.toHaveBeenCalled()
    expect(stateAtCacheClear).toHaveBeenCalledWith(localSession, localSession)
  })
})
