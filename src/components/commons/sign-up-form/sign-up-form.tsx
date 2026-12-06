"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { SubmitEvent } from "react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/commons/button/button";
import { GoogleSignInButton } from "@/components/commons/google-sign-in-button/google-sign-in-button";
import { Input } from "@/components/commons/input/input";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { PromoCodeDisclosure } from "@/components/commons/promo-code-disclosure/promo-code-disclosure";
import { trackEvent } from "@/lib/analytics/track";
import { syncAutofilledFields } from "@/lib/forms/autofill";
import { withNext } from "@/lib/auth/auth-link";
import { apiFetch } from "@/lib/http/api-fetch";
import { readApiError } from "@/lib/http/read-api-error";
import { withOnboarding } from "@/lib/onboarding/onboarding";
import { withPromoStatus } from "@/lib/promo/promo-status";
import { queryKeys } from "@/lib/query/keys";
import { useAuthStore } from "@/stores/auth-store";
import { credentialFieldLimits, profileFieldLimits } from "@/types/auth";
import { MAX_PROMO_CODE } from "@/types/promo";

type SignUpFields = {
  displayName: string;
  email: string;
  password: string;
};

type SignUpValues = SignUpFields & {
  /** Optional launch promo code; blank means the user simply doesn't have one. */
  promoCode: string;
};

export type SignUpFormProps = {
  onSubmit?: (values: SignUpValues) => Promise<void>;
};

/** The registered fields a password manager fills — see `syncAutofilledFields`. */
const AUTOFILLED_FIELDS = ["displayName", "email", "password"] as const;

export const SignUpForm = ({ onSubmit }: SignUpFormProps) => {
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState("");
  const [next, setNext] = useState("/dashboard");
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
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const {
    formState: { errors, isSubmitting },
    getValues,
    handleSubmit,
    register,
    setValue,
  } = useForm<SignUpValues>({
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
    },
  });

  const submitForm = handleSubmit(async (fields) => {
    setFormError("");
    const values: SignUpValues = { ...fields, promoCode };

    try {
      if (onSubmit) {
        await onSubmit(values);
        return;
      }

      const res = await apiFetch("/api/auth/sign-up", {
        body: JSON.stringify(values),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!res.ok) throw new Error(await readApiError(res, "Unable to create account."));
      const data = await res.json();
      queryClient.setQueryData(queryKeys.session(), data.user);
      setUser(data.user);
      trackEvent("sign_up", { method: "email" });
      const params = new URLSearchParams(window.location.search);
      // Reported via the URL rather than inline: this navigates away immediately.
      // `PromoStatusBanner` renders the outcome on the destination page.
      // `withOnboarding` flags the brand-new account so the app shell opens the
      // onboarding tour on arrival.
      window.location.assign(
        withOnboarding(
          withPromoStatus(params.get("next") || "/dashboard", data.promo),
        ),
      );
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to create account.",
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
      className="grid gap-5"
      onSubmit={handleFormSubmit}
    >
      {formError ? (
        <div
          className="rounded-box bg-error/10 px-4 py-3 text-sm text-error"
          role="alert"
        >
          {formError}
        </div>
      ) : null}

      {/* `maxLength` on each field mirrors what `SignUpSchema` enforces server-side,
          so the browser stops where the server would reject: a hard stop while typing
          is friendlier than a "Invalid request body." banner after a round trip, and
          nobody reaches these ceilings with a real name, address or password. The
          name shares `profileFieldLimits.displayName` with Settings because sign-up
          and `update-profile` write to the same `users/{uid}` field. */}
      <Input
        autoComplete="name"
        error={errors.displayName?.message}
        label="Full name"
        maxLength={profileFieldLimits.displayName}
        placeholder="Anthony Alverizko"
        {...register("displayName", {
          required: "Full name is required.",
        })}
      />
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
      <Input
        autoComplete="new-password"
        error={errors.password?.message}
        label="Password"
        maxLength={credentialFieldLimits.password}
        placeholder="Create a password"
        type="password"
        {...register("password", {
          minLength: {
            message: "Use at least 6 characters.",
            value: 6,
          },
          required: "Password is required.",
        })}
      />

      <Button
        className="w-full"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? "Creating account..." : "Create account"}
      </Button>

      {/* Optional, so it stays collapsed under the button, as on sign-in. It
          still applies to both paths: the field stays mounted while closed, and
          `promoCode` feeds the submit body and the Google link below. Opening it
          shows the launch offer. */}
      <PromoCodeDisclosure value={promoCode}>
        <Input
          autoCapitalize="characters"
          autoComplete="off"
          label="Promo code (optional)"
          // Capped like the fields above, and here it also keeps an oversized paste
          // from failing the *body* — which would take the whole sign-up with it.
          maxLength={MAX_PROMO_CODE}
          name="promoCode"
          onChange={(event) => setPromoCode(event.target.value)}
          placeholder="Enter your promo code"
          spellCheck={false}
          value={promoCode}
        />
      </PromoCodeDisclosure>

      <div className="flex items-center gap-3 text-xs font-title uppercase text-nox-noir/40">
        <span className="h-px flex-1 bg-steel-mist" />
        or
        <span className="h-px flex-1 bg-steel-mist" />
      </div>

      <GoogleSignInButton
        className="w-full"
        label="Sign up with Google"
        // Flagged like the email path in `submitForm`, so a Google sign-up also opens the
        // onboarding tour. The callback redirects to `next` with its query intact.
        next={withOnboarding(next)}
        promoCode={promoCode}
      />

      <div className="grid gap-3 border-t border-steel-mist pt-5 text-center">
        <p className="text-sm text-nox-noir/60">Already have an account?</p>
        <LinkButton
          className="w-full"
          href={next === "/dashboard" ? "/sign-in" : withNext("/sign-in", next)}
          variant="outline"
        >
          Sign in
        </LinkButton>
      </div>
    </form>
  );
};
