import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

// Uses the five accounts in the isolated product integration fixture.
const base = process.env.PRODUCT_TEST_URL || 'http://127.0.0.1:5231'
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname))
const password = process.env.PRODUCT_TEST_PASSWORD
const nurse = process.env.PRODUCT_TEST_NURSE
assert.ok(
  password && nurse,
  'Provide PRODUCT_TEST_PASSWORD and PRODUCT_TEST_NURSE for the synthetic fixture',
)
const health = await (await fetch(base + '/api/v1/health')).json()
assert.ok(['test', 'development'].includes(health.environment))
const executablePath = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((path) => path && existsSync(path))
const browser = await chromium.launch({ headless: true, executablePath })
const staffHome = '/mobile/caregiver'
const dashboard = '/admin/dashboard'
const accounts = [
  { name: 'admin', role: 'admin', admin: dashboard, mobile: dashboard },
  { name: 'manager', role: 'supervisor', admin: dashboard, mobile: staffHome },
  { name: 'nurse', role: 'caregiver', admin: staffHome, mobile: staffHome },
  { name: nurse, role: 'nurse', admin: staffHome, mobile: staffHome },
  {
    name: 'family',
    role: 'family',
    admin: '/mobile/family',
    mobile: '/mobile/family',
  },
]
try {
  for (const app of ['admin', 'mobile']) {
    for (const account of accounts) {
      const page = await browser.newPage({
        viewport: { width: app === 'mobile' ? 390 : 1280, height: 900 },
      })
      page.setDefaultTimeout(15000)
      const runtimeErrors = []
      page.on('pageerror', (error) => runtimeErrors.push(error.message))
      try {
        await page.goto(base + '/' + app + '/login')
        const user = page.getByLabel('账号', { exact: true })
        const pass = page.locator('input[autocomplete="current-password"]')
        const submit = page.getByRole('button', { name: '登录', exact: true })
        await user.waitFor()
        assert.ok(await submit.isDisabled())
        assert.equal(
          await page.locator('.role-choice, details.credential-login').count(),
          0,
        )
        await user.fill(account.name)
        if (account.role === 'admin') {
          await pass.fill('invalid-' + crypto.randomUUID())
          await submit.click()
          await page
            .getByRole('alert')
            .filter({ hasText: '账号或密码不正确' })
            .waitFor()
          assert.equal(
            await page.evaluate(() =>
              sessionStorage.getItem('hulao:session:v2'),
            ),
            null,
          )
        }
        await pass.fill(password)
        await pass.press('Enter')
        await page.waitForURL(base + account[app])
        const switchAccount = page.getByRole('button', { name: '切换账号' })
        await switchAccount.waitFor()
        await page.reload()
        await switchAccount.waitFor()
        assert.equal(
          await page.evaluate(
            () => JSON.parse(sessionStorage.getItem('hulao:session:v2'))?.role,
          ),
          account.role,
        )
        await switchAccount.click()
        await pass.waitFor()
        assert.equal(await pass.inputValue(), '')
        await page.goto(base + account[app])
        await pass.waitFor()
        assert.ok(new URL(page.url()).pathname.endsWith('/login'))
        assert.deepEqual(runtimeErrors, [])
        console.log('PASS', app, account.role)
      } finally {
        await page.close()
      }
    }
  }
} finally {
  await browser.close()
}
