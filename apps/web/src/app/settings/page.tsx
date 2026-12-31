"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Customize } from "@/components/workspace-preferences";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Check, MonitorSmartphone, Trash2, Mail } from "lucide-react";
import { GoogleButton, googleToken } from "@/components/google";
import { Protected, PasswordField } from "@/components/auth";
import { Button, Problem, Loading } from "@shared/ui/primitives";
import { api, errorText, useData, type Person } from "@/lib/api";

type Device = {
  id: string;
  current: boolean;
  device: string;
  created_at: string;
  expires_at: string;
};

function Account({ user }: { user: Person }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const devices = useData<Device[]>("auth/sessions", true, user.id);
  const cache = useQueryClient();
  const router = useRouter();
  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function remove(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    perform(() => erase(body));
  }
  async function erase(body: unknown) {
    await api("users/me", "DELETE", body);
    cache.removeQueries({ predicate: (q) => q.queryKey[0] !== "users/me" });
    cache.setQueryData(["users/me", ""], null);
    router.replace("/");
  }
  async function exportData() {
    const payload = await api<{ account: Person }>("users/me/export");
    if (payload.account.id !== user.id)
      throw new Error("Your account changed. Reload before exporting.");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.download = "nulvaryx-learning.json";
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <div className="wrap page settings stack">
      <h1>Account settings</h1>
      <section className="panel unit stack">
        <h2 className="row">
          <Mail size={20} />
          Email address
        </h2>
        <div className="split">
          <div>
            <strong>{user.name}</strong>
            <p>{user.email}</p>
          </div>
          {user.verified ? (
            <span className="passed">
              <Check size={16} />
              Verified
            </span>
          ) : user.firebase ? (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const body = Object.fromEntries(new FormData(form));
                form.reset();
                perform(async () => {
                  setMessage((await api("auth/resend", "POST", body)).message);
                  await cache.invalidateQueries({ queryKey: ["users/me"] });
                });
              }}
            >
              <PasswordField current />
              <Button
                type="submit"
                variant="secondary"
                size="small"
                disabled={busy}
              >
                Resend verification
              </Button>
            </form>
          ) : (
            <Button
              variant="secondary"
              size="small"
              disabled={busy}
              onClick={() =>
                perform(async () => {
                  setMessage((await api("auth/resend", "POST")).message);
                })
              }
            >
              Resend verification
            </Button>
          )}
        </div>
        {!user.verified && (
          <p className="fine">
            {user.firebase
              ? "Open the verification email, then sign in again. Enter your password above to request another email."
              : "Open the latest verification message in your inbox. In local development, check the private mail folder on the server."}
          </p>
        )}
      </section>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {error && !confirm && <Problem text={error} />}
      <section className="panel unit">
        <h2 className="row">
          <MonitorSmartphone size={20} />
          Devices and sessions
        </h2>
        {devices.error ? (
          <Problem
            text={errorText(devices.error)}
            retry={() => devices.refetch()}
          />
        ) : !devices.data ? (
          <Loading />
        ) : (
          devices.data.map((d) => (
            <div className="device" key={d.id}>
              <div>
                <strong>{d.current ? "This browser" : "Other session"}</strong>
                <p className="fine">{d.device}</p>
                <p className="fine">
                  Expires {new Date(d.expires_at).toLocaleString()}
                </p>
              </div>
              {!d.current && (
                <Button
                  variant="secondary"
                  size="small"
                  disabled={busy}
                  onClick={() =>
                    perform(async () => {
                      await api("auth/sessions/" + d.id, "DELETE");
                      await devices.refetch();
                    })
                  }
                >
                  Revoke
                </Button>
              )}
            </div>
          ))
        )}
      </section>
      <section className="panel unit stack">
        <h2>Learning workspace</h2>
        <p>
          Choose the dashboard widgets you see, your starting tab and the
          planner view for this account.
        </p>
        <div className="actions">
          <Customize user={user} />
          <Link href="/notifications" className="text-link">
            Notification preferences
          </Link>
        </div>
      </section>
      <section className="panel unit stack">
        <h2>Privacy and data</h2>
        <p>
          Download your profile, saved notes, bookmarks, study plan, workspace
          preferences, notifications and progress summary. Only share this file
          with people you trust.
        </p>
        <div className="actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => perform(exportData)}
          >
            <Download size={16} />
            Export learning data
          </Button>
          {!confirm && (
            <Button
              variant="danger"
              onClick={() => {
                setError("");
                setConfirm(true);
              }}
            >
              <Trash2 size={16} />
              Delete account
            </Button>
          )}
        </div>
        {confirm && (
          <form onSubmit={remove} className="stack">
            <h3>Permanently delete account?</h3>
            <p>
              This removes your account, sessions and private learning records.
              This action cannot be undone.
            </p>
            {user.firebase && (
              <GoogleButton
                deleting
                busy={busy}
                onSelect={(config) =>
                  perform(async () =>
                    erase({ id_token: await googleToken(config) }),
                  )
                }
              />
            )}
            {user.firebase && (
              <p className="fine">
                If you use email and password, confirm below instead.
              </p>
            )}
            <PasswordField current />
            {error && <Problem text={error} />}
            <div className="actions">
              <Button disabled={busy} variant="danger" type="submit">
                Delete permanently
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setConfirm(false);
                  setError("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
export default function Page() {
  return <Protected>{(user) => <Account user={user} />}</Protected>;
}
