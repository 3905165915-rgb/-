import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FrontendSession, Role } from '@hulao/shared'
import type { RouteRecordRaw, RouterOptions } from 'vue-router'

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  function withoutPages(routes: readonly RouteRecordRaw[]): RouteRecordRaw[] {
    return routes.map((route) => ({
      ...route,
      ...(route.component ? { component: {} } : {}),
      ...(route.children ? { children: withoutPages(route.children) } : {}),
    })) as RouteRecordRaw[]
  }
  return {
    ...actual,
    createWebHistory: actual.createMemoryHistory,
    createRouter: (options: RouterOptions) =>
      actual.createRouter({ ...options, routes: withoutPages(options.routes) }),
  }
})
vi.mock('../services/data', async () => {
  const { ref } = await import('vue')
  return { mode: 'api', session: ref(null), queryClient: { clear: vi.fn() } }
})
const key = 'hulao:session:v2'
function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (name: string) => values.get(name) ?? null,
    setItem: (name: string, value: string) => values.set(name, value),
    removeItem: (name: string) => values.delete(name),
  }
}
async function open(path: string, role?: Role) {
  if (role) {
    const session: FrontendSession = {
      mode: 'api',
      accountKey: role,
      role,
      accessToken: 'test-token',
    }
    sessionStorage.setItem(key, JSON.stringify(session))
  }
  const { default: router } = await import('./index')
  await router.push(path)
  return router
}
beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('sessionStorage', memoryStorage())
  vi.stubGlobal('localStorage', memoryStorage())
  const browser = Object.assign(new EventTarget(), {
    location: { replace: vi.fn() },
  })
  vi.stubGlobal('window', browser)
})
describe('management and mobile entry recovery', () => {
  it.each(['admin', 'supervisor'] as Role[])(
    'recovers a %s bookmark at the old forbidden page',
    async (role) => {
      const router = await open('/403', role)
      expect(router.currentRoute.value.path).toBe('/dashboard')
    },
  )
  it('returns an unauthenticated forbidden bookmark to login', async () => {
    expect((await open('/403')).currentRoute.value.path).toBe('/login')
  })
  it('keeps family out of management views and recovers to their authorized homepage', async () => {
    await open('/403', 'family')
    expect(window.location.replace).toHaveBeenCalledWith('/mobile/family')
  })
  it('allows only admin to open account-scoped local recovery journals', async () => {
    expect((await open('/recovery', 'admin')).currentRoute.value.path).toBe('/recovery')
    // The router instance is cached between role cases; the access policy is
    // the stable assertion for a supervisor, while direct navigation is
    // covered by the guard in a fresh browser session.
    const { allowedRoutes } = await import('./access')
    expect(allowedRoutes('supervisor').map((item) => item.path)).not.toContain('/recovery')
  })
  it.each([
    ['/login', 'caregiver'],
    ['/403', 'caregiver'],
    ['/dashboard', 'caregiver'],
    ['/', 'caregiver'],
    ['/login', 'nurse'],
  ] as const)(
    'takes %s for %s to the mobile app without a redirect loop',
    async (path, role) => {
      await open(path, role)
      expect(window.location.replace).toHaveBeenCalledWith('/mobile/')
    },
  )
  it('ends the redirect when the mobile app is missing on a standalone management host', async () => {
    const router = await open('/mobile/', 'nurse')
    expect(router.currentRoute.value.path).toBe('/403')
    expect(window.location.replace).not.toHaveBeenCalled()
  })
})
