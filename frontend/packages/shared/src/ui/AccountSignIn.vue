<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  UserRound,
} from 'lucide-vue-next'

const props = defineProps<{
  homeHref: string
  switchHref: string
  switchLabel: string
  photo: string
  demo: boolean
  signIn: (username: string, password: string) => Promise<void>
  errorMessage: (failure: unknown) => string
}>()

const id = useId()
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const error = ref('')
const canSubmit = computed(() =>
  Boolean(username.value.trim() && password.value),
)

async function submit() {
  if (!canSubmit.value || submitting.value) return
  showPassword.value = false
  error.value = ''
  submitting.value = true
  try {
    await props.signIn(username.value, password.value)
  } catch (failure) {
    error.value = props.errorMessage(failure)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="sign-in">
    <header class="sign-in__header">
      <a class="sign-in__brand" :href="homeHref" aria-label="护老智交首页">
        <span class="sign-in__mark"
          ><Activity :size="23" aria-hidden="true"
        /></span>
        <span class="sign-in__wordmark">
          <strong>护老智交</strong>
          <small>个性化养老照护协同平台</small>
        </span>
      </a>
      <a class="sign-in__switch" :href="switchHref">
        {{ switchLabel }} <ArrowRight :size="16" aria-hidden="true" />
      </a>
    </header>

    <div class="sign-in__layout">
      <section class="sign-in__card" :aria-labelledby="id + '-title'">
        <h1 :id="id + '-title'">账号密码登录</h1>
        <p class="sign-in__intro">
          {{
            demo
              ? '本机演示使用虚构资料，请使用分配的演示账号。'
              : '使用机构分配的账号登录。'
          }}
        </p>
        <form
          class="sign-in__form"
          :aria-busy="submitting"
          @submit.prevent="submit"
        >
          <div>
            <label :for="id + '-username'">账号</label>
            <div class="sign-in__field">
              <UserRound
                class="sign-in__field-icon"
                :size="18"
                aria-hidden="true"
              />
              <input
                :id="id + '-username'"
                v-model="username"
                name="username"
                autocomplete="username"
                autocapitalize="none"
                :spellcheck="false"
                :disabled="submitting"
                required
                @input="error = ''"
              />
            </div>
          </div>
          <div>
            <label :for="id + '-password'">密码</label>
            <div class="sign-in__field">
              <LockKeyhole
                class="sign-in__field-icon"
                :size="18"
                aria-hidden="true"
              />
              <input
                :id="id + '-password'"
                v-model="password"
                name="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                autocapitalize="none"
                :spellcheck="false"
                :disabled="submitting"
                required
                @input="error = ''"
              />
              <button
                class="sign-in__reveal"
                type="button"
                :aria-controls="id + '-password'"
                :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                :disabled="submitting"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" :size="17" aria-hidden="true" />
                <Eye v-else :size="17" aria-hidden="true" />
                <span>{{ showPassword ? '隐藏' : '显示' }}</span>
              </button>
            </div>
          </div>
          <p v-if="error" class="sign-in__error" role="alert">{{ error }}</p>
          <button
            class="sign-in__submit"
            type="submit"
            :disabled="!canSubmit || submitting"
          >
            <LoaderCircle
              v-if="submitting"
              class="sign-in__spinner"
              :size="18"
              aria-hidden="true"
            />
            {{ submitting ? '正在登录' : '登录' }}
            <ArrowRight v-if="!submitting" :size="18" aria-hidden="true" />
          </button>
        </form>
      </section>

      <section class="sign-in__story" :aria-labelledby="id + '-story'">
        <h2 :id="id + '-story'">让每一次照护，都接得上。</h2>
        <p>集中查看照护记录、任务与交班。</p>
        <figure class="sign-in__photo">
          <img
            :src="photo"
            alt="两位长者坐在林间，微笑望向前方"
            width="1920"
            height="1272"
          />
        </figure>
      </section>
    </div>
  </div>
</template>

<style scoped>
.sign-in {
  --sign-in-ink: #1d3329;
  --sign-in-quiet: #4f6559;
  --sign-in-accent: #245542;
  --sign-in-surface: #fffefa;
  display: flex;
  min-height: 100vh;
  min-height: 100dvh;
  flex-direction: column;
  padding: 18px clamp(14px, 4.5vw, 64px) 24px;
  padding-top: max(18px, env(safe-area-inset-top));
  padding-bottom: max(24px, env(safe-area-inset-bottom));
  color: var(--sign-in-ink);
  background:
    radial-gradient(ellipse at 4% 100%, #e0eae0, transparent 50%),
    radial-gradient(ellipse at 96% 0%, #e5ebe0, transparent 50%), #f5f4ec;
}
.sign-in__header,
.sign-in__layout {
  width: min(100%, 560px);
  margin-inline: auto;
}
.sign-in__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 15px;
  border-bottom: 1px solid #ced8ce;
}
.sign-in__brand,
.sign-in__switch {
  display: inline-flex;
  align-items: center;
  border-radius: 12px;
}
.sign-in__brand {
  min-width: 0;
  gap: 10px;
  color: var(--sign-in-ink);
}
.sign-in__mark {
  display: grid;
  width: 44px;
  height: 44px;
  flex: none;
  place-items: center;
  border-radius: 13px;
  color: #fffaf0;
  background: var(--sign-in-accent);
}
.sign-in__wordmark {
  display: grid;
  gap: 2px;
  line-height: 1.25;
}
.sign-in__wordmark strong {
  font-size: 19px;
  font-weight: 700;
}
.sign-in__wordmark small {
  color: var(--sign-in-quiet);
  font-size: 11px;
}
.sign-in__switch {
  min-height: 44px;
  flex: none;
  gap: 7px;
  padding-inline: 12px;
  border: 1px solid #acbfb0;
  color: var(--sign-in-accent);
  background: #f9faf4;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.sign-in__layout {
  display: grid;
  gap: 20px;
  margin-block: 22px 0;
}
.sign-in__card {
  min-width: 0;
  padding: clamp(20px, 5vw, 30px);
  border: 1px solid #d8e0d4;
  border-radius: 24px;
  background: var(--sign-in-surface);
  box-shadow: 0 12px 30px rgb(30 63 47 / 7%);
}
.sign-in__card h1 {
  margin: 0;
  font-size: clamp(26px, 3vw, 36px);
  font-weight: 700;
  line-height: 1.3;
}
.sign-in__intro {
  margin: 9px 0 25px;
  color: var(--sign-in-quiet);
  font-size: 14px;
  line-height: 1.6;
}
.sign-in__form {
  display: grid;
  gap: 16px;
}
.sign-in__form label {
  display: block;
  margin-bottom: 7px;
  font-size: 15px;
  font-weight: 600;
}
.sign-in__field {
  position: relative;
}
.sign-in__field-icon {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-start: 14px;
  color: var(--sign-in-quiet);
  pointer-events: none;
  transform: translateY(-50%);
}
.sign-in__field input {
  display: block;
  width: 100%;
  height: 54px;
  padding: 0 14px 0 44px;
  border: 1px solid #778d80;
  border-radius: 12px;
  color: var(--sign-in-ink);
  background: #f5f8f2;
  font-size: 16px;
}
.sign-in__field input[name='password'] {
  padding-inline-end: 77px;
}
.sign-in__field input::-ms-reveal {
  display: none;
}
.sign-in__field input:focus {
  border-color: var(--sign-in-accent);
  outline: 2px solid var(--sign-in-accent);
  outline-offset: 1px;
}
.sign-in__reveal {
  position: absolute;
  inset-block-start: 5px;
  inset-inline-end: 5px;
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 5px;
  padding-inline: 8px;
  border: 0;
  border-radius: 8px;
  color: var(--sign-in-accent);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
}
.sign-in__submit {
  display: inline-flex;
  min-height: 52px;
  align-items: center;
  justify-content: center;
  gap: 9px;
  margin-top: 4px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 13px;
  color: #fffefa;
  background: var(--sign-in-accent);
  font-size: 16px;
  font-weight: 700;
}
.sign-in__submit:disabled {
  color: #3b5648;
  background: #dfe9df;
}
.sign-in__switch,
.sign-in__reveal,
.sign-in__submit {
  transition:
    background-color var(--hl-duration) ease,
    border-color var(--hl-duration) ease;
}
.sign-in__brand:focus-visible,
.sign-in__switch:focus-visible,
.sign-in__reveal:focus-visible,
.sign-in__submit:focus-visible {
  outline: 2px solid var(--sign-in-accent);
  outline-offset: 3px;
}
.sign-in__reveal:focus-visible {
  outline-offset: 0;
}
.sign-in__error {
  margin: 0;
  padding: 10px 12px;
  border: 1px solid #e7c3b9;
  border-radius: 10px;
  color: #862d25;
  background: #fff2ed;
  font-size: 14px;
}
.sign-in__spinner {
  animation: sign-in-spin 900ms linear infinite;
}
@keyframes sign-in-spin {
  to {
    transform: rotate(1turn);
  }
}
.sign-in__story {
  min-width: 0;
  overflow: hidden;
  padding: clamp(20px, 3vw, 36px);
  border-radius: 24px;
  color: #fff9ea;
  background:
    repeating-radial-gradient(
        circle at 100% 0%,
        transparent 0 23px,
        #e8cd8b1c 24px 25px,
        transparent 26px 34px
      )
      top right / 144px 112px no-repeat,
    radial-gradient(ellipse at top right, #44563c, transparent 64%),
    linear-gradient(150deg, #254537, #173329 75%);
}
.sign-in__story h2 {
  margin: 0;
  font-size: clamp(25px, 3.2vw, 42px);
  font-weight: 700;
  line-height: 1.28;
  text-wrap: balance;
}
.sign-in__story h2::before {
  display: block;
  width: 38px;
  height: 3px;
  margin-bottom: 14px;
  border-radius: 3px;
  background: #d9be81;
  content: '';
}
.sign-in__story p {
  margin: 11px 0 20px;
  color: #dde8da;
  font-size: 14px;
  text-wrap: balance;
}
.sign-in__photo {
  margin: 0;
}
.sign-in__photo img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 14px;
}
@media (hover: hover) {
  .sign-in__switch:hover,
  .sign-in__reveal:enabled:hover {
    background: #e7efe4;
  }
  .sign-in__submit:enabled:hover {
    background: #1a4736;
  }
}
.sign-in__submit:enabled:active {
  background: #123729;
}
@media (min-width: 900px) {
  .sign-in {
    row-gap: 22px;
    padding-block: 24px clamp(24px, 7vh, 72px);
  }
  .sign-in__header,
  .sign-in__layout {
    width: min(100%, 1180px);
  }
  .sign-in__layout {
    grid-template-columns: minmax(305px, 0.41fr) minmax(0, 0.59fr);
    gap: 12px;
    align-items: center;
    margin-block: auto;
    padding: 12px;
    border: 1px solid #d6e0d5;
    border-radius: 34px;
    background: var(--sign-in-surface);
    box-shadow: 0 22px 55px rgb(30 63 47 / 10%);
  }
  .sign-in__card {
    padding: 32px clamp(24px, 5vw, 64px);
    border: 0;
    background: transparent;
    box-shadow: none;
  }
}
@media (max-width: 360px) {
  .sign-in__wordmark small {
    font-size: 10px;
  }
  .sign-in__switch {
    gap: 4px;
    padding-inline: 9px;
    font-size: 12px;
  }
}
@media (forced-colors: active) {
  .sign-in__submit {
    border-color: ButtonText;
  }
  .sign-in a:focus-visible,
  .sign-in button:focus-visible,
  .sign-in input:focus {
    outline-color: Highlight;
  }
}
</style>
