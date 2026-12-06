import { defineStore } from 'pinia'
import { useAuthSession } from '@hulao/shared/auth-session'
import { gateway, mode, session, queryClient } from '../services/data'

export { roleLabels } from '@hulao/shared/auth-session'

export const useAuthStore = defineStore('auth', () =>
  useAuthSession({
    mode,
    session,
    gateway,
    clearQueryCache: () => queryClient.clear(),
  }),
)
