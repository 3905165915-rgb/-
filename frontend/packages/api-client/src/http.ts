import axios from 'axios'
import { clearSession, readSession, demoBatch, acceptDemoBatch } from '@hulao/shared'

export function createApiClient(baseURL = '/api/v1') {
  const client = axios.create({ baseURL, timeout: 15000 })

  client.interceptors.request.use((config) => {
    const session = readSession()
    if (session?.mode === 'demo') throw new Error('演示身份不能访问真实接口')
    if (session?.accessToken && config.url !== '/auth/login')
      config.headers.Authorization = `Bearer ${session.accessToken}`
    if (demoBatch()) config.headers['X-Demo-Batch'] = demoBatch()
    return config
  })

  client.interceptors.response.use(
    (response) => { acceptDemoBatch(response.headers['x-demo-batch']); return response },
    (error: unknown) => {
      if (!axios.isAxiosError(error)) return Promise.reject(error)
      acceptDemoBatch(error.response?.headers['x-demo-batch'])
      if (error.response?.status === 401) {
        const current = readSession()
        if (
          current?.mode === 'api' &&
          current.accessToken &&
          error.config?.headers.Authorization === `Bearer ${current.accessToken}`
        ) {
          clearSession()
          if (typeof window !== 'undefined')
            window.dispatchEvent(new Event('hulao:unauthorized'))
        }
      }
      return Promise.reject(error)
    },
  )

  return client
}
