import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getProfile } from "@/lib/profile";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Today</h1>
        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
          >
            Sign out
          </button>
        </form>
      </header>
      {/* Reads the session/profile, so it streams in behind a Suspense boundary. */}
      <Suspense fallback={<p className="text-sm text-zinc-400">Loading…</p>}>
        <Targets />
      </Suspense>
    </main>
  );
}

async function Targets() {
  const profile = await getProfile();
  // First visit after signing in: no profile yet → onboarding.
  if (!profile) redirect("/onboarding");

  const macros = [
    { label: "Protein", value: profile.target_protein_g },
    { label: "Carbs", value: profile.target_carbs_g },
    { label: "Fat", value: profile.target_fat_g },
  ];

  return (
    <section className="space-y-4">
      <p className="text-sm text-zinc-500">
        Hi{profile.display_name ? ` ${profile.display_name}` : ""}! Your daily targets:
      </p>
      <div className="rounded-2xl bg-zinc-100 p-6 text-center dark:bg-zinc-900">
        <div className="text-4xl font-semibold">{profile.target_kcal}</div>
        <div className="text-sm text-zinc-500">kcal per day</div>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {macros.map((m) => (
          <div key={m.label} className="rounded-lg bg-zinc-100 p-3 dark:bg-zinc-900">
            <dt className="text-xs text-zinc-500">{m.label}</dt>
            <dd className="font-medium">{m.value} g</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center justify-between text-sm">
        <span className="text-zinc-400">Food logging arrives in Phase 4.</span>
        <Link href="/onboarding" className="underline">
          Edit profile
        </Link>
      </div>
    </section>
  );
}
