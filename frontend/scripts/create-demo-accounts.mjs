import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const file = new URL('../.env.demo-accounts.local.json', import.meta.url)
const roles = ['admin', 'supervisor', 'caregiver', 'nurse', 'family']
const sharedPassword = process.env.HULAO_DEMO_PASSWORD
const accounts = Object.fromEntries(
  roles.map((role) => [
    role,
    {
      password: sharedPassword?.trim()
        ? sharedPassword
        : randomBytes(18).toString('hex'),
      salt: randomBytes(16).toString('hex'),
    },
  ]),
)

try {
  await writeFile(file, JSON.stringify({ accounts }, null, 2) + '\n', {
    flag: 'wx',
    mode: 0o600,
  })
  console.log('本机演示账号已保存到 ' + fileURLToPath(file))
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('本机演示账号文件已存在，继续使用 ' + fileURLToPath(file))
}
