import { Suspense } from "react";
import { getProfile } from "@/lib/profile";
import { OnboardingForm } from "./onboarding-form";

export default function OnboardingPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Set up your profile</h1>
        <p className="text-sm text-zinc-500">We use this to calculate your daily calorie and macro targets.</p>
      </div>
      {/* Loading the existing profile reads cookies → Suspense. */}
      <Suspense fallback={<p className="text-sm text-zinc-400">Loading…</p>}>
        <OnboardingWithProfile />
      </Suspense>
    </main>
  );
}

async function OnboardingWithProfile() {
  // Pre-fills the form when editing an existing profile.
  const profile = await getProfile();
  return <OnboardingForm profile={profile} />;
}
