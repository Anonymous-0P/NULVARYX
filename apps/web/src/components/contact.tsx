"use client";
import { useState, type FormEvent } from "react";
import { api, errorText } from "@/lib/api";
import { Button, Problem } from "@shared/ui/primitives";
export function Contact({ topic = "Learning" }: { topic?: string }) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setPending(true);
    setError("");
    try {
      const result = await api("contact", "POST", body);
      setSuccess(result.message);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  return success ? (
    <div className="stack">
      <div role="status" className="notice">
        {success}
      </div>
      <Button variant="secondary" onClick={() => setSuccess("")}>
        Write another message
      </Button>
    </div>
  ) : (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        Topic
        <select name="category" defaultValue={topic}>
          {[
            "Learning",
            "Technical support",
            "University",
            "Responsible disclosure",
            "Privacy",
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Reply address
        <input
          required
          name="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={254}
        />
      </label>
      <label className="field">
        Message
        <textarea
          required
          name="message"
          placeholder="Describe the issue or question in at least 15 characters."
          rows={6}
          minLength={15}
          maxLength={2500}
        />
      </label>
      <p className="fine">
        Your message and address go to the administrator inbox on this
        installation. No external email is sent. Leave out passwords, tokens,
        private records and sensitive evidence.
      </p>
      {error && <Problem text={error} />}
      <div>
        <Button disabled={pending}>
          {pending ? "Saving…" : "Submit message"}
        </Button>
      </div>
    </form>
  );
}
