"use client";
import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowLeft, Check, Compass, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { Protected } from "@/components/auth";
import { api, usePaths, errorText, type Profile, type Person } from "@/lib/api";
import { Button, Problem, Loading } from "@shared/ui/primitives";

const empty: Profile = {
  experience: "New",
  networking: "New",
  programming: "New",
  linux: "New",
  job: "Exploring",
  interest: "Explore the basics",
  goal: "Understand how systems work",
  hours: 3,
  path_id: "",
  placement: null,
};
const questions = [
  [
    "Which component usually loses its contents on power-off?",
    "Hard drive",
    "RAM",
    "SSD",
  ],
  ["Which service maps a name to an IP address?", "DNS", "USB", "HDMI"],
  [
    "What decides if a signed-in person may read a file?",
    "Compression",
    "Authentication",
    "Authorization",
  ],
];

function Setup({ initial }: { initial: Profile | null }) {
  const query = useQueryClient();
  const router = useRouter();
  const paths = usePaths();
  const preferred = useSearchParams().get("path");
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState(initial ?? empty);
  const [placement, setPlacement] = useState(false);
  const [responses, setResponses] = useState<string[]>(["", "", ""]);
  const [recommendation, setRecommendation] = useState({
    path_id: "",
    reason: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function field(key: keyof Profile, label: string, choices: string[]) {
    return (
      <label key={key} className="field">
        {label}
        <select
          value={String(profile[key])}
          onChange={(e) => setProfile({ ...profile, [key]: e.target.value })}
        >
          {choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
    );
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (step === 0) {
      setStep(1);
      return;
    }
    setBusy(true);
    try {
      if (step === 1) {
        const values = {
          ...profile,
          placement: placement
            ? (
                await api<{ score: number }>(
                  "learning-paths/placement",
                  "POST",
                  { responses },
                )
              ).score
            : null,
        };
        const prefs: Partial<Profile> = { ...values };
        delete prefs.path_id;
        const result = await api<typeof recommendation>(
          "learning-paths/recommend",
          "POST",
          prefs,
        );
        setRecommendation(result);
        setProfile({
          ...values,
          path_id:
            paths.data?.find((p) => p.id === preferred)?.id ?? result.path_id,
        });
        setStep(2);
      } else {
        const user = await api<Person>("users/me/profile", "PUT", profile);
        query.setQueryData(["users/me", ""], user);
        await query.invalidateQueries({ queryKey: ["progress"] });
        router.replace("/dashboard");
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  if (paths.isError)
    return (
      <Problem text={errorText(paths.error)} retry={() => paths.refetch()} />
    );
  if (!paths.data) return <Loading />;
  const levels = ["New", "Some practice", "Confident"];
  return (
    <div className="identity-page">
      <section className="panel setup">
        <div className="split">
          <span className="eyebrow">
            <Compass size={18} />
            Personalize your path
          </span>
          <span className="mono">0{step + 1} / 03</span>
        </div>
        <progress max={3} value={step + 1} aria-label="Setup progress" />
        <motion.form
          key={step}
          initial={{ opacity: 0.3, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="stack"
          onSubmit={submit}
        >
          {step === 0 ? (
            <>
              <h1>Where are you starting?</h1>
              <p>
                New to everything? Keep the defaults. You can change your path
                at any time.
              </p>
              <div className="form-grid">
                {field("experience", "General computing", levels)}
                {field("networking", "Networking", levels)}
                {field("programming", "Programming", levels)}
                {field("linux", "Linux", levels)}
              </div>
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={placement}
                  onChange={(e) => setPlacement(e.target.checked)}
                />
                Take a three-question placement check
              </label>
              {placement &&
                questions.map(([label, ...options], i) => (
                  <label key={label} className="field">
                    {label}
                    <select
                      required
                      value={responses[i]}
                      onChange={(e) =>
                        setResponses(
                          responses.map((v, x) =>
                            x === i ? e.target.value : v,
                          ),
                        )
                      }
                    >
                      <option value="">Choose an answer</option>
                      {options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  </label>
                ))}
            </>
          ) : step === 1 ? (
            <>
              <h1>What would you like to do?</h1>
              <p>Your goals guide our recommendation.</p>
              <div className="form-grid">
                {field("interest", "Main interest", [
                  "Explore the basics",
                  "Defend systems",
                  "Review security",
                ])}
                {field("job", "Preferred role", [
                  "Exploring",
                  ...paths.data.map((p) => p.role),
                ])}
              </div>
              <label className="field">
                Learning objective
                <input
                  value={profile.goal}
                  maxLength={200}
                  required
                  onChange={(e) =>
                    setProfile({ ...profile, goal: e.target.value })
                  }
                />
              </label>
              <label className="field">
                Study time per week
                <select
                  value={profile.hours}
                  onChange={(e) =>
                    setProfile({ ...profile, hours: Number(e.target.value) })
                  }
                >
                  {[1, 2, 3, 5, 8, 10, 15, 20, 30, 40].map((n) => (
                    <option value={n} key={n}>
                      {n} hour{n !== 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <h1>Choose your learning path</h1>
              <p>
                {profile.placement !== null
                  ? "Placement check · " + profile.placement + "/3. "
                  : ""}
                {recommendation.reason}
              </p>
              <div className="path-options">
                {paths.data.map((p) => (
                  <label
                    key={p.id}
                    className={
                      "choice " + (profile.path_id === p.id ? "selected" : "")
                    }
                  >
                    <input
                      type="radio"
                      name="path"
                      value={p.id}
                      checked={profile.path_id === p.id}
                      onChange={() => setProfile({ ...profile, path_id: p.id })}
                    />
                    <span>
                      <strong>{p.title}</strong>
                      {p.id === recommendation.path_id && (
                        <small>
                          <Sparkles size={13} />
                          Recommended
                        </small>
                      )}
                      <span>{p.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
          {error && <Problem text={error} />}
          <div className="split">
            {step > 0 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setStep(step - 1);
                  setError("");
                }}
                disabled={busy}
              >
                <ArrowLeft size={16} />
                Back
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={busy}>
              {busy
                ? "Saving…"
                : ["Continue", "See my roadmap", "Open dashboard"][step]}{" "}
              {step === 2 ? <Check size={17} /> : <ArrowRight size={17} />}
            </Button>
          </div>
        </motion.form>
      </section>
    </div>
  );
}
export default function Page() {
  return <Protected>{(_, data) => <Setup initial={data.profile} />}</Protected>;
}
