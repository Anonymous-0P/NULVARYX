"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2,
  MailCheck,
} from "lucide-react";
import {
  api,
  useMe,
  useProgress,
  type Person,
  type Progress,
  errorText,
} from "@/lib/api";
import { Button, Problem, Loading } from "@shared/ui/primitives";
import { GoogleButton, googleToken } from "./google";
import { Mark } from "./brand";

const labels = {
  register: [
    "Create your account",
    "Save your notes, keep your progress, and build a personal learning path.",
    "Create account",
  ],
  login: ["Welcome back", "Sign in to continue learning.", "Log in"],
  forgot: [
    "Forgot your password?",
    "Enter your account email to request a reset link.",
    "Send reset link",
  ],
  verify: [
    "Verify your email",
    "Confirm the address associated with your learning account.",
    "Verify email",
  ],
  reset: [
    "Set a new password",
    "Choose a new password for your learning account.",
    "Reset password",
  ],
};
export function PasswordField({ current = false }: { current?: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      Password
      <span className="password-input">
        <input
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={current ? 1 : 12}
          maxLength={128}
          placeholder={current ? "Your password" : "At least 12 characters"}
          autoComplete={current ? "current-password" : "new-password"}
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );
}

export function AuthForm({ mode }: { mode: keyof typeof labels }) {
  const [title, subtitle, submit] = labels[mode];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const query = useQueryClient();
  const router = useRouter();
  const params = useSearchParams();
  const path = params.get("path");
  const destination = [
    "labs",
    "planner",
    "report",
    "skills",
    "activity",
    "notifications",
  ].find((item) => item === params.get("next"));
  const lesson = params.get("lesson")?.match(/^[a-z0-9-]{1,50}$/)?.[0];
  const suffix = destination
    ? "?next=" + destination
    : lesson
      ? "?lesson=" + lesson
      : path
        ? "?path=" + encodeURIComponent(path)
        : "";
  const registering = mode === "register";
  const login = mode === "login";
  const hasToken = mode === "verify" || mode === "reset";
  function signedIn(user: Person) {
    query.removeQueries({ predicate: (q) => q.queryKey[0] !== "users/me" });
    query.setQueryData(["users/me", ""], user);
    router.replace(
      destination
        ? "/" + destination
        : lesson
          ? "/learn/" + lesson + "#games"
          : user.path_id
            ? "/dashboard"
            : "/onboarding" + suffix,
    );
  }
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    if (hasToken) {
      body.token =
        new URLSearchParams(location.hash.slice(1)).get("token") || "";
      if (!body.token) {
        setError("Open the full link from your email.");
        setPending(false);
        return;
      }
    }
    try {
      if (registering || login) {
        const user = await api<Person>("auth/" + mode, "POST", body);
        signedIn(user);
      } else {
        const result = await api("auth/" + mode, "POST", body);
        if (hasToken) history.replaceState(null, "", location.pathname);
        if (mode === "reset") query.clear();
        await query.invalidateQueries({ queryKey: ["users/me"] });
        setDone(result.message);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="identity-page">
      <section className="panel auth-box">
        <div className="identity-logo">
          <Mark />
        </div>
        {done ? (
          <div className="stack">
            <h1>{mode === "forgot" ? "Check your inbox" : "All set"}</h1>
            <p role="status" className="notice">
              <CheckCircle2 size={18} />
              {done}
            </p>
            <Button asChild>
              <Link href={mode === "verify" ? "/dashboard" : "/login"}>
                Continue <ArrowRight size={17} />
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <h1>{title}</h1>
            <p>{subtitle}</p>
            <form className="stack" onSubmit={handle}>
              {(login || registering) && (
                <GoogleButton
                  busy={pending}
                  onSelect={async (config) => {
                    setPending(true);
                    setError("");
                    try {
                      const id_token = await googleToken(config);
                      signedIn(
                        await api<Person>("auth/google", "POST", { id_token }),
                      );
                    } catch (error) {
                      setError(errorText(error));
                    } finally {
                      setPending(false);
                    }
                  }}
                />
              )}
              {registering && (
                <label className="field">
                  Name
                  <input
                    required
                    name="name"
                    placeholder="Your name"
                    autoComplete="name"
                    minLength={1}
                    maxLength={60}
                    pattern=".*\S.*"
                  />
                </label>
              )}
              {!hasToken && (
                <label className="field">
                  Email
                  <input
                    type="email"
                    required
                    name="email"
                    autoComplete="email"
                    maxLength={254}
                    placeholder="you@example.com"
                  />
                </label>
              )}
              {mode !== "verify" && mode !== "forgot" && (
                <PasswordField current={login} />
              )}
              {login && (
                <Link className="text-link self-end" href="/forgot">
                  Forgot password?
                </Link>
              )}
              {registering && (
                <p className="fine">
                  By creating an account, you agree to the{" "}
                  <Link href="/terms">terms</Link> and acknowledge our{" "}
                  <Link href="/privacy">privacy policy</Link>.
                </p>
              )}
              {error && <Problem text={error} />}
              <Button type="submit" disabled={pending}>
                {pending ? "Please wait…" : submit} <ArrowRight size={17} />
              </Button>
            </form>
            <div className="auth-bottom">
              {login || registering ? (
                <>
                  {login ? "New to NULVARYX?" : "Already have an account?"}{" "}
                  <Link
                    className="text-link"
                    href={(login ? "/register" : "/login") + suffix}
                  >
                    {login ? "Create account" : "Log in"}
                  </Link>
                </>
              ) : (
                <Link
                  className="text-link"
                  href={mode === "reset" ? "/forgot" : "/login"}
                >
                  <ArrowLeft size={16} />
                  {mode === "reset" ? "Request another link" : "Back to login"}
                </Link>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function Protected({
  children,
}: {
  children: (person: Person, progress: Progress) => ReactNode;
}) {
  const user = useMe();
  const path = usePathname();
  const loginHref = [
    "/planner",
    "/report",
    "/skills",
    "/activity",
    "/notifications",
  ].includes(path)
    ? "/login?next=" + path.slice(1)
    : "/login";
  const progress = useProgress(user.data);
  const error = user.error || progress.error;
  if (error)
    return (
      <div className="page wrap">
        <Problem
          text={errorText(error)}
          retry={() => {
            user.refetch();
            if (user.data) progress.refetch();
          }}
        />
        <Link className="text-link mt-4" href={loginHref}>
          Sign in
        </Link>
      </div>
    );
  if (user.data === null)
    return (
      <div className="identity-page">
        <div className="panel stack auth-box">
          <MailCheck className="accent" />
          <h1>Sign in to continue</h1>
          <p>Use your account to open your learning workspace.</p>
          <Button asChild>
            <Link href={loginHref}>Log in</Link>
          </Button>
        </div>
      </div>
    );
  if (!user.data || !progress.data)
    return <Loading label="Opening your workspace…" />;
  return children(user.data, progress.data);
}
