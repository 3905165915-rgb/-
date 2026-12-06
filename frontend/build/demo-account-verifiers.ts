import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'

const accountsFile = new URL(
  '../.env.demo-accounts.local.json',
  import.meta.url,
)

function readVerifiers() {
  if (!existsSync(accountsFile)) return {}
  try {
    const config = JSON.parse(readFileSync(accountsFile, 'utf8')) as {
      accounts: Record<string, { password: string; salt: string }>
    }
    return Object.fromEntries(
      Object.entries(config.accounts).map(([role, account]) => {
        const { password, salt } = account
        if (
          typeof password !== 'string' ||
          !password.trim() ||
          !/^[0-9a-f]{32}$/.test(salt)
        )
          throw new Error('Invalid offline credential format')
        const digest = createHash('sha256')
          .update(salt + '\n' + password)
          .digest('hex')
        return [role, { salt, digest }]
      }),
    )
  } catch {
    throw new Error(
      '本机演示账号文件格式不正确，请使用 pnpm demo:accounts 生成。',
    )
  }
}

export function demoAccountDefinitions(enabled: boolean) {
  if (!enabled) return {}
  return {
    'import.meta.env.VITE_LOCAL_DEMO_VERIFIERS': JSON.stringify(
      JSON.stringify(readVerifiers()),
    ),
  }
}
