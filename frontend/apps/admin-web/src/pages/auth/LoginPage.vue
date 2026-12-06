<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import AccountSignIn from '@hulao/shared/sign-in'
import careFieldImage from '../../assets/care-field.jpg'
import { useAuthStore } from '../../stores/auth'
import { homeForRole } from '../../router/access'
import { mode, errorMessage } from '../../services/data'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const adminBase =
  import.meta.env.VITE_SAME_ORIGIN_DEMO === 'true' ? '/admin/' : '/'

async function signIn(username: string, password: string) {
  await auth.login(username, password)
  if (
    auth.role === 'supervisor' &&
    route.query.view !== 'admin' &&
    window.matchMedia('(max-width: 768px)').matches
  ) {
    window.location.replace('/mobile/caregiver')
    return
  }
  await router.replace(homeForRole(auth.role))
}
</script>

<template>
  <AccountSignIn
    :home-href="adminBase"
    switch-href="/mobile/login"
    switch-label="手机护理端"
    :photo="careFieldImage"
    :demo="mode === 'demo'"
    :sign-in="signIn"
    :error-message="errorMessage"
  />
</template>
