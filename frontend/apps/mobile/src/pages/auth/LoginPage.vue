<script setup lang="ts">
import { useRouter } from 'vue-router'
import AccountSignIn from '@hulao/shared/sign-in'
import careFieldImage from '../../assets/care-field.jpg'
import { useAuthStore } from '../../stores/auth'
import { homeForRole } from '../../router/access'
import { mode, errorMessage } from '../../services/data'

const router = useRouter()
const auth = useAuthStore()
const adminBase =
  import.meta.env.VITE_SAME_ORIGIN_DEMO === 'true' ? '/admin/' : '/'

async function signIn(username: string, password: string) {
  await auth.login(username, password)
  if (
    auth.role === 'admin' &&
    (adminBase === '/admin/' || import.meta.env.BASE_URL === '/mobile/')
  ) {
    window.location.replace(adminBase + 'dashboard')
    return
  }
  await router.replace(homeForRole(auth.role))
}
</script>

<template>
  <AccountSignIn
    :home-href="adminBase"
    :switch-href="adminBase + 'login?view=admin'"
    switch-label="管理端"
    :photo="careFieldImage"
    :demo="mode === 'demo'"
    :sign-in="signIn"
    :error-message="errorMessage"
  />
</template>
