import { normalizeRole } from './session'

interface DemoAccountVerifier {
  salt: string
  digest: string
}

export async function loginDemoAccount(username: string, password: string) {
  const verifiers = JSON.parse(
    import.meta.env.VITE_LOCAL_DEMO_VERIFIERS || '{}',
  ) as Record<string, DemoAccountVerifier>
  if (Object.keys(verifiers).length === 0)
    throw new Error('本机尚未配置演示账号，请联系演示负责人。')

  // Both old login names still open their existing browser draft collections.
  const name = username.replace(/^demo-/, '')
  const role = normalizeRole(name)
  const verifier = Object.hasOwn(verifiers, name) ? verifiers[name] : null
  const rejected = '账号或密码不正确，请重新输入。'
  if (role !== name || !verifier || !password) throw new Error(rejected)
  if (!globalThis.crypto?.subtle)
    throw new Error('请通过本机地址或 HTTPS 打开演示。')
  const input = new TextEncoder().encode(verifier.salt + '\n' + password)
  const result = await crypto.subtle.digest('SHA-256', input)
  const digest = Array.from(new Uint8Array(result), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  if (digest !== verifier.digest) throw new Error(rejected)
  return role
}
