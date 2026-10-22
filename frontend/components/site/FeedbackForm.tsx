"use client";

import { useState } from "react";
import { FORMSPREE_ENDPOINT } from "./ContactForm";

type Status = "idle" | "sending" | "sent" | "error";

const RATINGS = [
  { value: 1, emoji: "😞", label: "Poor" },
  { value: 2, emoji: "😕", label: "Not great" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😍", label: "Love it" },
];

const TOPICS = ["Handwriting fonts", "PDF quality", "Speed", "Editor tools", "Paper styles", "Ads", "Mobile", "Something else"];

const FIELD =
  "w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-stone-300 focus:bg-white focus:ring-4 focus:ring-stone-100";
const LABEL = "mb-1.5 block text-sm font-medium text-stone-700";

/**
 * "Help us improve": a quick rating, what to improve, and an optional note.
 * Goes to the same Formspree inbox as the contact form, under its own subject.
 */
export default function FeedbackForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [rating, setRating] = useState<number | null>(null);
  const [topics, setTopics] = useState<string[]>([]);

  const toggleTopic = (topic: string) =>
    setTopics((prev) => (prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]));

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (rating === null) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    data.set("_subject", `Website feedback: ${rating}/5`);
    data.set("rating", `${rating}/5 (${RATINGS[rating - 1].label})`);
    data.set("improve", topics.join(", ") || "Not specified");
    setStatus("sending");
    try {
      const res = await fetch(FORMSPREE_ENDPOINT, { method: "POST", body: data, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`Formspree responded ${res.status}`);
      form.reset();
      setRating(null);
      setTopics([]);
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <p className="text-base font-semibold text-stone-900">Thank you for helping us improve!</p>
        <p className="mt-1 text-sm text-stone-500">Every note is read by the team.</p>
        <button type="button" onClick={() => setStatus("idle")} className="mt-4 text-sm font-medium text-brand-700 hover:underline">
          Send more feedback
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6">
      <fieldset>
        <legend className={LABEL}>How is iLoveAssignments working for you?</legend>
        <div className="flex flex-wrap gap-2">
          {RATINGS.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={rating === r.value}
              onClick={() => setRating(r.value)}
              className={`flex w-[72px] flex-col items-center rounded-xl border px-2 py-2 text-xs transition ${
                rating === r.value
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-stone-200 text-stone-500 hover:border-stone-300 hover:bg-stone-50"
              }`}
            >
              <span aria-hidden className="text-2xl leading-none">
                {r.emoji}
              </span>
              <span className="mt-1">{r.label}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={LABEL}>
          What should we improve? <span className="font-normal text-stone-400">(pick any)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              aria-pressed={topics.includes(topic)}
              onClick={() => toggleTopic(topic)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${
                topics.includes(topic)
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-stone-200 text-stone-600 hover:border-stone-300 hover:bg-stone-50"
              }`}
            >
              {topic}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="feedback-message" className={LABEL}>
          Tell us more <span className="font-normal text-stone-400">(optional)</span>
        </label>
        <textarea
          id="feedback-message"
          name="message"
          rows={4}
          placeholder="What did you like? What got in your way? What feature do you wish we had?"
          className={`${FIELD} resize-none`}
        />
      </div>
      <div>
        <label htmlFor="feedback-email" className={LABEL}>
          Email <span className="font-normal text-stone-400">(optional, if you would like a reply)</span>
        </label>
        <input id="feedback-email" name="email" type="email" className={FIELD} />
      </div>

      {/* Spam trap: hidden from people, filled in by bots; Formspree drops those. */}
      <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={status === "sending" || rating === null}
          className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "sending" ? "Sending…" : "Send feedback"}
        </button>
        {rating === null && status !== "error" && <p className="text-sm text-stone-400">Pick a rating to send.</p>}
        {status === "error" && (
          <p role="alert" className="text-sm text-brand-700">
            Something went wrong. Please check your connection and try again.
          </p>
        )}
      </div>
    </form>
  );
}
