import { FormEvent, useState } from "react";
import { api } from "../api";

interface Props {
  target: { skillId?: number; projectId?: number };
  label: string;
}

export default function ReviewForm({ target, label }: Props) {
  const [name, setName] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [website, setWebsite] = useState(""); // honeypot, left empty by real people
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("sending");
    try {
      await api.post("/reviews", { ...target, name, rating, comment, website });
      setStatus("done");
    } catch (err) {
      setError((err as Error).message);
      setStatus("idle");
    }
  }

  if (status === "done") return <p className="notice">Thanks. Your review of {label} will appear once it has been approved.</p>;

  return (
    <form onSubmit={submit} className="stack">
      <h4>Review my work with {label}</h4>

      <fieldset className="rating-input">
        <legend>Your rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" className={n <= rating ? "on" : ""} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={n === rating}>
            ★
          </button>
        ))}
      </fieldset>

      <label>
        Your name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
      </label>

      <label>
        Your review
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={800} required />
      </label>

      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Send review"}
      </button>
    </form>
  );
}
