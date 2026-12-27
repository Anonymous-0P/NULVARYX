"use client";

import { initializeApp, setLogLevel, type FirebaseOptions } from "firebase/app";
import {
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { useData } from "@/lib/api";
import { Button } from "@shared/ui/primitives";

export async function googleToken(config: FirebaseOptions) {
  setLogLevel("silent");
  const app = initializeApp(config, "nulvaryx-google");
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const result = await signInWithPopup(
      auth,
      provider,
      browserPopupRedirectResolver,
    );
    return await result.user.getIdToken();
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "auth/popup-closed-by-user")
      throw new Error("Google sign-in was cancelled.");
    if (code === "auth/popup-blocked")
      throw new Error("Allow pop-ups for this site to sign in with Google.");
    if (code === "auth/account-exists-with-different-credential")
      throw new Error("Use your existing sign-in method for this email.");
    const messages: Record<string, string> = {
      "auth/unauthorized-domain":
        "This address is not authorized for Google sign-in. Open the app on localhost.",
      "auth/operation-not-allowed":
        "Google sign-in is disabled in Firebase Authentication.",
      "auth/network-request-failed":
        "The browser could not reach Firebase. Check your connection and browser privacy settings.",
      "auth/web-storage-unsupported":
        "Allow browser storage for this site and Firebase, then try again.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/too-many-requests":
        "Too many sign-in attempts. Wait a few minutes and try again.",
      "auth/cancelled-popup-request":
        "Another Google sign-in window was opened. Try again in one tab.",
    };
    const reason = code && /^auth\/[a-z-]{1,60}$/.test(code) ? code : "unknown";
    throw new Error(
      messages[reason] ??
        `Google sign-in failed (${reason}). Please try again.`,
    );
  } finally {
    await signOut(auth);
  }
}

export function GoogleButton({
  busy,
  deleting = false,
  onSelect,
}: {
  busy: boolean;
  deleting?: boolean;
  onSelect: (config: FirebaseOptions) => void;
}) {
  const { data } = useData<FirebaseOptions | null>("auth/google/config");
  if (!data) return null;
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        disabled={busy}
        onClick={() => onSelect(data)}
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.27-4.74 3.27-8.09Z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.29-2.66l-3.57-2.76c-.99.66-2.25 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z"
          />
          <path
            fill="#EA4335"
            d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"
          />
        </svg>
        {deleting ? "Confirm deletion with Google" : "Continue with Google"}
      </Button>
      {!deleting && <span className="google-divider fine">or use email</span>}
    </>
  );
}
