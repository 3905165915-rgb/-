import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAuthSession } from './auth-session'
import {
  clearSession,
  readActiveSession,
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

  it('requires password authentication when reopening an older demo session', () => {
    const previous = {
      mode: 'demo',
      accountKey: 'demo-caregiver',
      role: 'caregiver',
    } as const
    saveSession(previous)
    expect(readActiveSession('demo')).toBeNull()
    saveSession({ ...previous, demoPasswordVerified: true })
    expect(readActiveSession('demo')?.accountKey).toBe('demo-caregiver')
    expect(readActiveSession('api')).toBeNull()
  })
})

describe('authentication session updates', () => {
  function setup(mode: AppMode) {
    const session = ref<FrontendSession | null>(null)
    const gateway = { login: vi.fn() }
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
    gateway.login.mockResolvedValueOnce({
      role: 'supervisor',
      access_token: 'synthetic-token',
    })
    await auth.login('manager', 'test-password')
    const current = readSession()

    gateway.login.mockResolvedValueOnce({
      role: 'unknown',
      access_token: 'synthetic-token',
    })
    await expect(auth.login('staff', 'test-password')).rejects.toThrow(
      '登录响应缺少有效角色',
    )
    gateway.login.mockResolvedValueOnce({ role: 'caregiver' })
    await expect(auth.login('staff', 'test-password')).rejects.toThrow(
      '登录响应缺少凭证',
    )
    expect(readSession()).toEqual(current)
    expect(auth.session.value).toEqual(current)
    expect(stateAtCacheClear).toHaveBeenCalledTimes(1)
  })

  it('authenticates the local demo account before creating a session', async () => {
    const { auth, gateway, stateAtCacheClear } = setup('demo')
    gateway.login.mockRejectedValueOnce(new Error('账号或密码不正确'))
    await expect(auth.login('caregiver', 'wrong-password')).rejects.toThrow()
    expect(readSession()).toBeNull()
    expect(stateAtCacheClear).not.toHaveBeenCalled()

    gateway.login.mockResolvedValueOnce({ role: 'caregiver' })
    await auth.login('demo-caregiver', 'test-password')
    expect(gateway.login).toHaveBeenLastCalledWith({
      username: 'demo-caregiver',
      password: 'test-password',
    })
    expect(readSession()).toEqual({
      mode: 'demo',
      accountKey: 'demo-caregiver',
      role: 'caregiver',
      demoPasswordVerified: true,
    })
  })
})
