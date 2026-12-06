import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { loginLocalDemo } from './login.mjs'
const base = process.env.DEMO_URL ?? 'http://127.0.0.1:5175'
const output = 'test-results/family-life'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, channel: 'msedge' })
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + '/admin/login')
  await loginLocalDemo(page, 'family')
  await page.waitForURL('**/mobile/family')
  await page.getByRole('heading', { name: '王爷爷近况', exact: true }).waitFor()
  const timeline = page.getByRole('list', { name: '王爷爷已授权生活时间线' })
  await timeline.getByRole('article').first().waitFor()
  const dates = await timeline.locator('time').evaluateAll(items => items.map(item => Date.parse(item.dateTime)))
  assert.ok(dates.every(Number.isFinite))
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a))
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await page.screenshot({ path: `${output}/offline-family-${width}.png`, fullPage: true })
  }
  await page.getByRole('button', { name: '刷新家属动态' }).click()
  await timeline.getByRole('article').first().waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS 家属从管理端登录进入移动端，授权时间线倒序展示，窄屏布局通过',
  )
} finally {
  await browser.close()
}
