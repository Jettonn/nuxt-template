<script setup lang="ts">
import { APP_NAME } from "~/lib/constants";

const authStore = useAuthStore();

await authStore.init();
if (authStore.user) {
  await navigateTo("/app");
}

type Step = "email" | "code";

const step = ref<Step>("email");
const email = ref("");
const otp = ref("");

const sending = ref(false);
const verifying = ref(false);
const googleLoading = ref(false);
const errorMessage = ref("");
const resent = ref(false);

const codeRef = useTemplateRef<HTMLInputElement>("codeInput");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/;
const NON_DIGIT = /\D/g;

function emailLooksValid(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

async function handleSendCode() {
  errorMessage.value = "";
  if (!emailLooksValid(email.value)) {
    errorMessage.value = "Enter a valid email.";
    return;
  }
  sending.value = true;
  try {
    await authStore.sendOtp(email.value.trim());
    step.value = "code";
    resent.value = false;
    await nextTick();
    codeRef.value?.focus();
  }
  catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to send code.";
  }
  finally {
    sending.value = false;
  }
}

async function handleResend() {
  errorMessage.value = "";
  sending.value = true;
  try {
    await authStore.sendOtp(email.value.trim());
    resent.value = true;
  }
  catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to resend code.";
  }
  finally {
    sending.value = false;
  }
}

async function handleVerify() {
  errorMessage.value = "";
  const code = otp.value.trim();
  if (code.length !== 6) {
    errorMessage.value = "Enter the 6-digit code.";
    return;
  }
  verifying.value = true;
  try {
    await authStore.verifyOtp(email.value.trim(), code);
    await navigateTo("/app");
  }
  catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Invalid or expired code.";
  }
  finally {
    verifying.value = false;
  }
}

function backToEmail() {
  step.value = "email";
  otp.value = "";
  errorMessage.value = "";
}

async function handleGoogle() {
  googleLoading.value = true;
  try {
    await authStore.signIn();
  }
  finally {
    googleLoading.value = false;
  }
}

function onOtpInput(e: Event) {
  const value = (e.target as HTMLInputElement).value.replace(NON_DIGIT, "").slice(0, 6);
  otp.value = value;
  if (value.length === 6) {
    void handleVerify();
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-stone-50 px-6 py-12">
    <div class="w-full max-w-md">
      <NuxtLink to="/" class="mb-8 flex items-center justify-center gap-2">
        <Icon
          name="i-lucide-square-dashed"
          class="text-emerald-700"
          size="22"
        />
        <span class="text-lg font-semibold tracking-tight text-stone-900">{{ APP_NAME }}</span>
      </NuxtLink>

      <div class="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm sm:p-10">
        <h1 class="text-center font-serif text-3xl font-normal tracking-tight text-stone-900">
          {{ step === "email" ? `Welcome to ${APP_NAME}` : "Check your email" }}
        </h1>
        <p class="mt-3 text-center text-sm text-stone-500">
          <template v-if="step === 'email'">
            Enter your email and we'll send you a 6-digit code.
          </template>
          <template v-else>
            We sent a code to <span class="font-medium text-stone-900">{{ email }}</span>.
          </template>
        </p>

        <!-- Step 1: email -->
        <form
          v-if="step === 'email'"
          class="mt-8 flex flex-col gap-3"
          @submit.prevent="handleSendCode"
        >
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium text-stone-700">Email</span>
            <input
              v-model="email"
              type="email"
              autocomplete="email"
              required
              :disabled="sending"
              placeholder="you@example.com"
              class="rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-50"
            >
          </label>

          <button
            type="submit"
            :disabled="sending || !email"
            class="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon
              v-if="sending"
              name="i-lucide-loader-2"
              class="animate-spin"
              size="16"
            />
            {{ sending ? "Sending…" : "Send code" }}
          </button>
        </form>

        <!-- Step 2: code -->
        <form
          v-else
          class="mt-8 flex flex-col gap-3"
          @submit.prevent="handleVerify"
        >
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium text-stone-700">6-digit code</span>
            <input
              ref="codeInput"
              :value="otp"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              required
              :disabled="verifying"
              placeholder="••••••"
              class="rounded-lg border border-stone-200 bg-white px-3 py-3 text-center font-mono text-xl tracking-[0.5em] text-stone-900 outline-none transition placeholder:text-stone-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-50"
              @input="onOtpInput"
            >
          </label>

          <button
            type="submit"
            :disabled="verifying || otp.length !== 6"
            class="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon
              v-if="verifying"
              name="i-lucide-loader-2"
              class="animate-spin"
              size="16"
            />
            {{ verifying ? "Verifying…" : "Verify and sign in" }}
          </button>

          <div class="mt-1 flex items-center justify-between text-xs text-stone-500">
            <button
              type="button"
              class="inline-flex items-center gap-1 transition hover:text-stone-900"
              @click="backToEmail"
            >
              <Icon name="i-lucide-arrow-left" size="12" />
              Use a different email
            </button>
            <button
              type="button"
              :disabled="sending"
              class="transition hover:text-stone-900 disabled:opacity-50"
              @click="handleResend"
            >
              {{ resent ? "Code resent" : "Resend code" }}
            </button>
          </div>
        </form>

        <p
          v-if="errorMessage"
          class="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {{ errorMessage }}
        </p>

        <template v-if="step === 'email'">
          <div class="mt-8 flex items-center gap-3 text-xs text-stone-500">
            <span class="h-px flex-1 bg-stone-200" />
            <span class="tracking-wide uppercase">Or</span>
            <span class="h-px flex-1 bg-stone-200" />
          </div>

          <button
            type="button"
            class="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-800 shadow-sm transition hover:border-stone-300 hover:bg-stone-50 disabled:opacity-50"
            :disabled="googleLoading"
            @click="handleGoogle"
          >
            <svg
              viewBox="0 0 48 48"
              width="20"
              height="20"
              aria-hidden="true"
            >
              <path
                fill="#FFC107"
                d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
              />
              <path
                fill="#FF3D00"
                d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
              />
              <path
                fill="#4CAF50"
                d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
              />
              <path
                fill="#1976D2"
                d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
              />
            </svg>
            Continue with Google
          </button>
        </template>

        <div class="mt-8 border-t border-stone-100 pt-6 text-center text-xs text-stone-500">
          By continuing, you agree to our
          <a href="#" class="text-emerald-700 hover:underline">Terms of Service</a>
          and
          <a href="#" class="text-emerald-700 hover:underline">Privacy Policy</a>.
        </div>
      </div>

      <p class="mt-8 text-center text-xs text-stone-400">
        © {{ new Date().getFullYear() }} {{ APP_NAME }}
      </p>
    </div>
  </main>
</template>
