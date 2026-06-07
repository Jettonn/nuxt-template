import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/vue";

import { defineStore } from "pinia";

export const useAuthStore = defineStore("authStore", () => {
  const authClient = createAuthClient({
    plugins: [emailOTPClient()],
  });

  const session = ref<Awaited<ReturnType<typeof authClient.useSession>> | null>(null);

  async function init() {
    if (session.value)
      return;
    const data = await authClient.useSession(useFetch);
    session.value = data;
  }

  const user = computed(() => session.value?.data?.user);
  const loading = computed(() => session.value?.isPending);

  async function signIn() {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: "/app",
      errorCallbackURL: "/?error=auth",
    });
  }

  async function sendOtp(email: string) {
    // Goes through our own endpoint instead of better-auth's, because
    // better-auth reports success even when the email fails to send.
    try {
      await $fetch("/api/otp/send", {
        method: "POST",
        body: { email },
      });
    }
    catch (err) {
      const data = (err as { data?: { message?: string; statusMessage?: string } }).data;
      throw new Error(data?.message ?? data?.statusMessage ?? "Failed to send code. Please try again.");
    }
  }

  async function verifyOtp(email: string, otp: string) {
    const { error } = await authClient.signIn.emailOtp({ email, otp });
    if (error)
      throw new Error(error.message ?? "Invalid or expired code");
  }

  async function signOut() {
    await authClient.signOut();
    navigateTo("/");
  }

  return {
    init,
    signIn,
    sendOtp,
    verifyOtp,
    signOut,
    loading,
    user,
  };
});
