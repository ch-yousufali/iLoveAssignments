"use client";

import { useState } from "react";

// Formspree receives the message and forwards it to the team's inbox, so the
// site itself stays backend-free.
export const FORMSPREE_ENDPOINT = "https://formspree.io/f/mgaojaza";

type Status = "idle" | "sending" | "sent" | "error";

const FIELD =
  "w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-stone-300 focus:bg-white focus:ring-4 focus:ring-stone-100";
const LABEL = "mb-1.5 block text-sm font-medium text-stone-700";

export default function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus("sending");
    try {
      const res = await fetch(FORMSPREE_ENDPOINT, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`Formspree responded ${res.status}`);
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <p className="text-base font-semibold text-stone-900">Thanks, your message is on its way.</p>
        <p className="mt-1 text-sm text-stone-500">We will reply to the email address you gave us.</p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-4 text-sm font-medium text-brand-700 hover:underline"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form
      action={FORMSPREE_ENDPOINT}
      method="POST"
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6"
    >
      <div>
        <label htmlFor="name" className={LABEL}>
          Name
        </label>
        <input id="name" name="name" type="text" required className={FIELD} />
      </div>
      <div>
        <label htmlFor="email" className={LABEL}>
          Email
        </label>
        {/* Formspree uses the "email" field as the reply-to address. */}
        <input id="email" name="email" type="email" required className={FIELD} />
      </div>
      <div>
        <label htmlFor="message" className={LABEL}>
          Message
        </label>
        <textarea id="message" name="message" rows={5} required className={`${FIELD} resize-none`} />
      </div>

      {/* Spam trap: hidden from people, filled in by bots; Formspree drops those. */}
      <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={status === "sending"}
          className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition hover:bg-accent-hover disabled:cursor-wait disabled:opacity-70"
        >
          {status === "sending" ? "Sending…" : "Send message"}
        </button>
        {status === "error" && (
          <p role="alert" className="text-sm text-brand-700">
            Something went wrong. Please check your connection and try again.
          </p>
        )}
      </div>
    </form>
  );
}
