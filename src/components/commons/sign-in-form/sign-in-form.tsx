"use client";

import { useAutofillSubmit } from "@altalyst/hookify";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import type { SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/commons/button/button";
import { GoogleSignInButton } from "@/components/commons/google-sign-in-button/google-sign-in-button";
import { Input } from "@/components/commons/input/input";
import { PromoCodeDisclosure } from "@/components/commons/promo-code-disclosure/promo-code-disclosure";
import { trackEvent } from "@/lib/analytics/track";
import { syncAutofilledFields } from "@/lib/forms/autofill";
import { apiFetch } from "@/lib/http/api-fetch";
import { readApiError } from "@/lib/http/read-api-error";
import { withPromoStatus } from "@/lib/promo/promo-status";
import { queryKeys } from "@/lib/query/keys";
import { useAuthStore } from "@/stores/auth-store";
import { credentialFieldLimits } from "@/types/auth";
import { MAX_PROMO_CODE } from "@/types/promo";

type SignInFields = {
  email: string;
  password: string;
};

type SignInValues = SignInFields & {
  /** Optional launch promo code; blank means the user simply doesn't have one. */
  promoCode: string;
};

export type SignInFormProps = {
  /**
   * Informational message shown above the form, for arriving at sign-in for a
   * reason other than clicking "Sign in" — currently a session that hit its
   * time limit (1 day, or a few hours for a superadmin). Defaults to whatever `?expired=1` in the URL implies; pass it
   * explicitly to render a fixed message (stories, tests).
   */
  notice?: string;
  onSubmit?: (values: SignInValues) => Promise<void>;
};

/** Shown when `proxy.ts` or `useSessionTimeout` bounced the user here with `?expired=1`. */
const EXPIRED_NOTICE = "Your session expired. Please sign in again.";

/**
 * The registered fields a password manager fills. Drives both halves of the
 * AutoFill handling: `syncAutofilledFields` reconciles them into form state, and
 * `useAutofillSubmit` watches them so choosing a saved login signs the user in.
 */
const AUTOFILLED_FIELDS = ["email", "password"] as const;

export const SignInForm = ({ notice, onSubmit }: SignInFormProps) => {
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  const [formError, setFormError] = useState("");
  const [next, setNext] = useState("/dashboard");
  const [urlNotice, setUrlNotice] = useState("");
  /**
   * Held as plain state rather than a `react-hook-form` field. The field has no
   * validation for that library to run, and `GoogleSignInButton` is a real anchor
   * whose `href` must already carry the code when clicked — which needs a re-render
   * per keystroke. `watch()` would do that too, but it makes React Compiler skip
   * memoising this entire component (`react-hooks/incompatible-library`).
   */
  const [promoCode, setPromoCode] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      setNext(params.get("next") || "/dashboard");
      setUrlNotice(params.get("expired") ? EXPIRED_NOTICE : "");
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Picking a saved login from the keyboard is a complete sign-in gesture on its
  // own, so it submits without a second tap on the button.
  useAutofillSubmit(formRef, { fields: AUTOFILLED_FIELDS });

  const activeNotice = notice ?? urlNotice;

  const {
    formState: { errors, isSubmitting },
    getValues,
    handleSubmit,
    register,
    setValue,
  } = useForm<SignInValues>({
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const submitForm = handleSubmit(async (fields) => {
    setFormError("");
    const values: SignInValues = { ...fields, promoCode };

    try {
      if (onSubmit) {
        await onSubmit(values);
        return;
      }

      const res = await apiFetch("/api/auth/sign-in", {
        body: JSON.stringify(values),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!res.ok) throw new Error(await readApiError(res, "Unable to sign in."));
      const data = await res.json();
      queryClient.setQueryData(queryKeys.session(), data.user);
      setUser(data.user);
      trackEvent("login", { method: "email" });
      const params = new URLSearchParams(window.location.search);
      // The promo outcome rides along in the URL rather than being shown here:
      // this navigates away immediately, and the Google flow — a server-side
      // redirect with no client-side moment to render anything — has to report it
      // this way regardless. `PromoStatusBanner` picks it up on arrival.
      window.location.assign(
        withPromoStatus(params.get("next") || "/dashboard", data.promo),
      );
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to sign in.",
      );
    }
  });

  const handleFormSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    syncAutofilledFields(
      event.currentTarget,
      { getValues, setValue },
      AUTOFILLED_FIELDS,
    );

    return submitForm(event);
  };

  return (
    <form
      ref={formRef}
      className="grid gap-5"
      onSubmit={handleFormSubmit}
    >
      {activeNotice ? (
        <div
          className="rounded-box bg-nox-noir/5 px-4 py-3 text-sm text-nox-noir/80"
          role="status"
        >
          {activeNotice}
        </div>
      ) : null}

      {formError ? (
        <div
          className="rounded-box bg-error/10 px-4 py-3 text-sm text-error"
          role="alert"
        >
          {formError}
        </div>
      ) : null}

      {/* Google first, as most sign-in screens now lead with it: it is the one-tap
          path, and the email form below reads as the alternative. */}
      <GoogleSignInButton
        className="w-full"
        next={next}
        promoCode={promoCode}
      />

      <div className="flex items-center gap-3 text-xs font-title font-semibold text-nox-noir/50">
        <span className="h-px flex-1 bg-steel-mist" />
        or continue with email
        <span className="h-px flex-1 bg-steel-mist" />
      </div>

      <Input
        autoComplete="email"
        error={errors.email?.message}
        label="Email"
        maxLength={credentialFieldLimits.email}
        placeholder="you@company.com"
        type="email"
        {...register("email", {
          required: "Email is required.",
          pattern: {
            message: "Enter a valid email address.",
            value: /\S+@\S+\.\S+/,
          },
        })}
      />
      <div className="grid gap-2">
        {/* Deliberately no `maxLength` on the password, unlike the sign-up form:
            `SignInSchema` doesn't bound it either. An account may hold a password longer
            than the ceiling we now apply when one is *set*, and truncating it as its
            owner typed would leave them staring at "the password is incorrect" with no
            way to tell why. */}
        <Input
          autoComplete="current-password"
          // Labels the iOS keyboard's return key "Go" instead of "return", so the
          // optional promo field below the button doesn't make submitting look like
          // it needs the button. Pressing it submits the form as Enter always did.
          enterKeyHint="go"
          error={errors.password?.message}
          label="Password"
          placeholder="Enter your password"
          type="password"
          {...register("password", {
            required: "Password is required.",
          })}
        />
        <Link
          className="justify-self-end font-title text-sm font-semibold text-nox-noir/70 hover:text-nox-noir"
          href="/forgot-password"
        >
          Forgot password?
        </Link>
      </div>

      <Button
        className="w-full"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? "Signing in..." : "Sign in"}
      </Button>

      {/* Optional, so it stays collapsed and out of the way of the credentials.
          It still applies to both paths: the field stays mounted while closed,
          and `promoCode` feeds the submit body and the Google link above. */}
      <PromoCodeDisclosure value={promoCode}>
        <Input
          autoCapitalize="characters"
          autoComplete="off"
          label="Promo code (optional)"
          // Matches the ceiling `SignInSchema` enforces, so an oversized paste can't
          // fail the *body* and take the whole sign-in with it.
          maxLength={MAX_PROMO_CODE}
          name="promoCode"
          onChange={(event) => setPromoCode(event.target.value)}
          placeholder="Enter your promo code"
          spellCheck={false}
          value={promoCode}
        />
      </PromoCodeDisclosure>
    </form>
  );
};
