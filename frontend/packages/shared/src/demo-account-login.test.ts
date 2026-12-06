import { createHash } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import { loginDemoAccount } from './demo-account-login'

afterEach(() => vi.unstubAllEnvs())

it('requires offline credentials and verifies the assigned password for each role and legacy name', async () => {
  vi.stubEnv('VITE_LOCAL_DEMO_VERIFIERS', '{}')
  await expect(loginDemoAccount('admin', '')).rejects.toThrow('尚未配置')

  const accounts = ['admin', 'supervisor', 'caregiver', 'nurse', 'family'].map(
    (role, index) => {
      const password =
        index === 0 ? '654321' : (index + 1).toString(16).repeat(36)
      const salt = (index + 1).toString(16).repeat(32)
      const digest = createHash('sha256')
        .update(salt + '\n' + password)
        .digest('hex')
      return { role, password, verifier: { salt, digest } }
    },
  )
  vi.stubEnv(
    'VITE_LOCAL_DEMO_VERIFIERS',
    JSON.stringify(
      Object.fromEntries(
        accounts.map(({ role, verifier }) => [role, verifier]),
      ),
    ),
  )
  for (const { role, password } of accounts) {
    await expect(loginDemoAccount(role, password)).resolves.toBe(role)
    await expect(loginDemoAccount('demo-' + role, password)).resolves.toBe(role)
    await expect(loginDemoAccount(role, 'f'.repeat(36))).rejects.toThrow(
      '账号或密码不正确',
    )
    await expect(loginDemoAccount('unassigned', password)).rejects.toThrow(
      '账号或密码不正确',
    )
  }
})
