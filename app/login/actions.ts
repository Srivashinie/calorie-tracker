"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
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

export type CodeState = { status: "idle" } | { status: "error"; message: string };

// Supabase sends 6 digits by default; the length is configurable (up to 10) in the dashboard.
const codeSchema = z.string().regex(/^\d{6,10}$/);

/**
 * Signs in with the one-time code from the email. Unlike the link, this works no matter
 * which app or browser opened the email (e.g. the Gmail app's in-app browser on iPhone),
 * and inside an installed home-screen app.
 */
export async function verifyCode(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
  const token = codeSchema.safeParse(String(formData.get("code") ?? "").replace(/\s/g, ""));
  if (!email.success) {
    return { status: "error", message: "Something went wrong. Use a different email and try again." };
  }
  if (!token.success) {
    return { status: "error", message: "Enter the code from the email (digits only)." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: email.data,
    token: token.data,
    type: "email",
  });

  if (error) {
    // Supabase answers both a wrong and an expired code with `otp_expired`.
    if (error.code === "otp_expired") {
      return { status: "error", message: "That code is wrong or expired. Check it, or send a new one." };
    }
    if (error.status === 429) {
      return { status: "error", message: "Too many attempts. Please wait a minute and try again." };
    }
    console.error("[login] verifyOtp failed:", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    return {
      status: "error",
      message: `Couldn't sign in (${error.code ?? error.status ?? "unknown error"}). Please try again.`,
    };
  }

  // The session cookies were set by the Supabase client above.
  redirect("/");
}
