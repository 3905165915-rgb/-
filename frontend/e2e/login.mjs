import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function fillCredentials(page, username, password) {
  await page.locator('input[autocomplete="username"]').fill(username)
  await page.locator('input[autocomplete="current-password"]').fill(password)
}

export async function readDemoPassword(role) {
  const file = new URL('../.env.demo-accounts.local.json', import.meta.url)
  const config = JSON.parse(
    await readFile(file, 'utf8').catch((error) => {
      if (error.code === 'ENOENT')
        throw new Error('请先运行 pnpm demo:accounts 配置本机演示账号。')
      throw error
    }),
  )
  const password = config.accounts?.[role]?.password
  assert.ok(
    typeof password === 'string' && password,
    '本机演示账号文件缺少 ' + role + ' 的密码。',
  )
  return password
}

export async function loginLocalDemo(page, role, username = 'demo-' + role) {
  await fillCredentials(page, username, await readDemoPassword(role))
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'))
  const session = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('hulao:session:v2')),
  )
  assert.equal(session?.role, role)
  assert.equal(session?.accountKey, username)
}

export async function loginSyntheticRole(api, role) {
  const usernames = {
    admin: 'admin',
    supervisor: 'manager',
    caregiver: 'nurse',
    family: 'family',
  }
  const username = usernames[role]
  assert.ok(username, '未知合成账号角色')
  assert.ok(
    ['localhost', '127.0.0.1'].includes(new URL(api).hostname),
    '需要本机合成数据环境',
  )
  const password = process.env.SYNTHETIC_API_PASSWORD
  assert.ok(
    password,
    '请用 SYNTHETIC_API_PASSWORD 指定当前本机合成测试账号的密码。',
  )
  const response = await fetch(api + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  assert.equal(response.status, 200, '合成账号登录失败')
  const account = await response.json()
  assert.equal(account.role, role)
  return account
}
