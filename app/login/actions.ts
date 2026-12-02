"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type LoginState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string };

const emailSchema = z.email();

export async function sendMagicLink(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  const email = parsed.data;

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Invite-only: never create an account from the login form.
      shouldCreateUser: false,
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });

  if (error) {
    // With sign-ups disabled, Supabase answers an unknown email with
    // 422 `otp_disabled` ("Signups not allowed for otp").
    if (error.code === "otp_disabled") {
      return { status: "error", message: "This email isn't registered. Ask the admin for access." };
    }
    if (error.status === 429) {
      return { status: "error", message: "Too many attempts. Please wait a minute and try again." };
    }
    console.error("[login] signInWithOtp failed:", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    return {
      status: "error",
      message: `Couldn't send the sign-in link (${error.code ?? error.status ?? "unknown error"}). Please try again.`,
    };
  }

  return { status: "sent", email };
}
