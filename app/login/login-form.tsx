"use client";

import { useActionState, useState } from "react";
import { sendMagicLink, verifyCode, type CodeState, type LoginState } from "./actions";

const initialState: LoginState = { status: "idle" };
const initialCodeState: CodeState = { status: "idle" };

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100";
const buttonClass =
  "w-full rounded-lg bg-zinc-900 px-3 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900";

export function LoginForm({ linkError }: { linkError: boolean }) {
  // Bumping the key remounts the steps, resetting both action states ("Use a different email").
  const [attempt, setAttempt] = useState(0);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold">Calorie Tracker</h1>
          <p className="text-sm text-zinc-500">Sign in with a code sent to your email.</p>
        </div>
        <LoginSteps key={attempt} linkError={linkError} onRestart={() => setAttempt((n) => n + 1)} />
      </div>
    </main>
  );
}

function LoginSteps({ linkError, onRestart }: { linkError: boolean; onRestart: () => void }) {
  const [state, formAction, pending] = useActionState(sendMagicLink, initialState);

  if (state.status === "sent") {
    return <CodeStep email={state.email} resend={formAction} resending={pending} onRestart={onRestart} />;
  }

  return (
    <>
      {linkError && state.status === "idle" && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
          That sign-in link is invalid or expired. Request a new code below.
        </p>
      )}
      <form action={formAction} className="space-y-3">
        <label htmlFor="email" className="block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className={inputClass}
        />
        {state.status === "error" && (
          <p role="alert" className="text-sm text-red-600">
            {state.message}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Sending…" : "Send code"}
        </button>
      </form>
    </>
  );
}

function CodeStep({
  email,
  resend,
  resending,
  onRestart,
}: {
  email: string;
  resend: (formData: FormData) => void;
  resending: boolean;
  onRestart: () => void;
}) {
  const [state, formAction, pending] = useActionState(verifyCode, initialCodeState);

  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-green-50 p-4 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
        We sent a code to <strong>{email}</strong>. Enter it below. (You can also tap the link in the email, but
        it only works in this same browser.)
      </p>
      <form action={formAction} className="space-y-3">
        <input type="hidden" name="email" value={email} />
        <label htmlFor="code" className="block text-sm font-medium">
          Code
        </label>
        <input
          id="code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={12}
          required
          autoFocus
          placeholder="123456"
          className={`${inputClass} text-center font-mono text-lg tracking-[0.3em]`}
        />
        {state.status === "error" && (
          <p role="alert" className="text-sm text-red-600">
            {state.message}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className="flex justify-between text-sm text-zinc-500">
        <form action={resend}>
          <input type="hidden" name="email" value={email} />
          <button type="submit" disabled={resending} className="underline disabled:opacity-50">
            {resending ? "Sending…" : "Send a new code"}
          </button>
        </form>
        <button type="button" onClick={onRestart} className="underline">
          Use a different email
        </button>
      </div>
    </div>
  );
}
