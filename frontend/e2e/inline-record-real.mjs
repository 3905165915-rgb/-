// Run against serve_family_demo.py only: all data and AI results are synthetic.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.FAMILY_API_URL || 'http://127.0.0.1:5177'
const api = process.env.FAMILY_BACKEND_URL || 'http://127.0.0.1:8769/api/v1'
for (const address of [base, api]) {
  assert.ok(['127.0.0.1', 'localhost'].includes(new URL(address).hostname), 'Requires loopback')
}
const response = await fetch(api + '/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'admin', password: 'family-browser-test' }),
})
assert.equal(response.status, 200, 'Requires isolated synthetic server')
const account = await response.json()
assert.match(account.user_id, /^SYNTHETIC-/, 'Requires a synthetic account')
const auth = { Authorization: 'Bearer ' + account.access_token }
const elders = await (await fetch(api + '/elders', { headers: auth })).json()
const shifts = await (await fetch(api + '/shifts', { headers: auth })).json()
const shift = shifts.find(
  (row) =>
    row.status === 'open' &&
    Date.parse(row.start_at) <= Date.now() &&
    Date.parse(row.end_at) > Date.now() + 3600000,
)
assert.ok(shift, 'Synthetic current shift is required')
const elder = elders.find((row) => row.name === '张阿姨')
assert.ok(elder)
const browser = await chromium.launch({ headless: true, channel: 'msedge' })
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
})
await context.addInitScript((account) => {
  sessionStorage.setItem(
    'hulao:session:v2',
    JSON.stringify({
      mode: 'api',
      accountKey: 'synthetic-inline-admin',
      userId: account.user_id,
      role: account.role,
      accessToken: account.access_token,
    }),
  )
}, account)
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
async function choose(combobox, option) {
  await combobox.click()
  await page.getByRole('option', { name: option, exact: typeof option === 'string' }).click()
}
try {
  await page.goto(
    base + '/mobile/records/new?elder=' + encodeURIComponent(elder.id),
  )
  await page
    .getByLabel('本次记录', { exact: true })
    .fill('我每天午休后愿意听京剧，请联系家属反馈情况。')
  await choose(page.getByRole('combobox', { name: '照护场景' }), '活动')
  const [savedResponse] = await Promise.all([
    page.waitForResponse((r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname.endsWith('/elders/' + elder.id + '/record'),
    ),
    page.getByRole('button', { name: '保存记录', exact: true }).click(),
  ])
  assert.equal(savedResponse.status(), 201)
  const saved = await savedResponse.json()
  assert.equal(saved.saved, true)
  await choose(page.getByRole('combobox', { name: '核对决定' }), '加入个人印象')
  const task = page
    .locator('.record-suggestion')
    .filter({ has: page.locator('input[type="checkbox"]') })
  await task.locator('input[type="checkbox"]').check()
  await choose(task.getByRole('combobox', { name: '班次' }), /^当前班/)
  await choose(task.getByRole('combobox', { name: '责任人' }), '护理员')
  const due = new Date(Date.now() + 30 * 60000)
  const localDue = new Date(due.getTime() + 8 * 3600000)
    .toISOString()
    .slice(0, 16)
  await task.getByRole('button', { name: '截止时间', exact: true }).click()
  const picker = page.getByRole('dialog')
  await picker.getByRole('button', { name: '现在', exact: true }).click()
  const [year, month, day] = localDue.slice(0, 10).split('-').map(Number)
  await picker.getByRole('button', { name: `${year}年${month}月${day}日`, exact: true }).click()
  await picker.getByLabel('小时', { exact: true }).fill(localDue.slice(11, 13))
  await picker.getByLabel('分钟', { exact: true }).fill(localDue.slice(14, 16))
  await picker.getByRole('button', { name: '确认', exact: true }).click()
  await task.getByLabel('完成标准', { exact: true }).fill('联系后记录家属反馈')
  const [confirmedResponse] = await Promise.all([
    page.waitForResponse((r) =>
      r.request().method() === 'POST' &&
      /\/analysis\/[^/]+\/confirm$/.test(new URL(r.url()).pathname),
    ),
    page.getByRole('button', { name: '保存本次核对', exact: true }).click(),
  ])
  assert.equal(confirmedResponse.status(), 200)
  const confirmed = await confirmedResponse.json()
  assert.equal(confirmed.record.id, saved.record.id)
  assert.equal(confirmed.tasks.length, 1)
  assert.equal(confirmed.memories.length, 1)
  assert.equal(confirmed.tasks[0].source_record_id, saved.record.id)
  assert.equal(confirmed.tasks[0].shift_id, shift.id)
  assert.equal(confirmed.tasks[0].assigned_to, shift.caregiver_ids[0])
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
    false,
  )
  assert.deepEqual(errors, [])
  console.log(
    'PASS 真实FastAPI与手机页面：保存记录→核对依据→偏好与完整任务一次确认，来源编号保持一致',
  )
} finally {
  await browser.close()
}
