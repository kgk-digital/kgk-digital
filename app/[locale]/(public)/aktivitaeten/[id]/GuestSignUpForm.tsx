"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { guestRegistrationSchema } from "@/domain/events/guestRegistration";
import { fieldErrors } from "@/domain/membership/application";
import { signUpGuest } from "./actions";

type Values = { name: string; email: string; consent: boolean };

const empty: Values = { name: "", email: "", consent: false };

// Order of the fields on screen, to focus on the first wrong one.
const fieldOrder = ["name", "email", "consent"] as const;

// Sign-up of a visitor without an account for a public event (card #72).
// Same checks in the browser and in the Server Action; Turnstile and the limit
// per IP on the server (card #119).
// `full`: no place left. The form is hidden, but a confirmation just shown stays.
export function GuestSignUpForm({ eventId, full }: { eventId: string; full: boolean }) {
  const t = useTranslations("GuestSignUp");
  const locale = useLocale();
  const [values, setValues] = useState<Values>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  // Answer of the server when the sign-up was not saved.
  const [problem, setProblem] = useState<"full" | "closed" | "botCheck" | "limited" | "failed" | null>(null);
  const [token, setToken] = useState("");
  const turnstile = useRef<TurnstileHandle>(null);
  const [pending, startTransition] = useTransition();
  const honeypot = useRef<HTMLInputElement>(null);
  const thanksRef = useRef<HTMLParagraphElement>(null);
  const id = (field: string) => `guest-${field}`;

  // Once React has drawn the errors: focus on the first wrong field.
  const focusFirstError = useRef(false);
  useEffect(() => {
    if (!focusFirstError.current) return;
    focusFirstError.current = false;
    const first = fieldOrder.find((field) => field in errors);
    if (first) document.getElementById(id(first))?.focus();
  });

  useEffect(() => {
    if (done) thanksRef.current?.focus();
  }, [done]);

  function set<K extends keyof Values>(field: K, value: Values[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    // The error of a field disappears as soon as it is changed.
    setErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function showErrors(found: Record<string, string>) {
    setErrors(found);
    focusFirstError.current = true;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = guestRegistrationSchema.safeParse({ eventId, ...values });
    if (!result.success) return showErrors(fieldErrors(result.error));

    startTransition(async () => {
      setProblem(null);
      try {
        const answer = await signUpGuest(result.data, honeypot.current?.value ?? "", token, locale);
        // The token works only once.
        turnstile.current?.reset();
        if (answer.status === "registered") {
          setDone(true);
          setValues(empty);
        } else if (answer.status === "invalid") {
          showErrors(answer.errors);
        } else if (answer.status === "error") {
          setProblem("failed");
        } else {
          setProblem(answer.status);
        }
      } catch {
        // Network error: what was typed is still in the form.
        setProblem("failed");
      }
    });
  }

  if (done) {
    return (
      <Card className="mt-6 flex flex-col items-start gap-4">
        <p
          ref={thanksRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2.5 rounded-card bg-brand-50 px-4 py-3 font-medium text-brand-900 outline-none"
        >
          <Icon name="check" className="mt-0.5 size-5 flex-none text-brand-600" />
          {t("done")}
        </p>
        {!full && (
          <Button variant="secondary" size="sm" onClick={() => setDone(false)}>
            {t("another")}
          </Button>
        )}
      </Card>
    );
  }

  if (full) return null;

  const error = (field: string) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);

  return (
    <Card className="mt-6">
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3.5" aria-labelledby={id("title")}>
        <div>
          <h2 id={id("title")} className="text-xl">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-muted">{t("intro")}</p>
        </div>
        <p className="text-sm text-muted">{t("required")}</p>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field
            id={id("name")}
            label={`${t("name")} *`}
            autoComplete="name"
            maxLength={120}
            value={values.name}
            onChange={(event) => set("name", event.target.value)}
            error={error("name")}
            required
          />
          <Field
            id={id("email")}
            label={`${t("email")} *`}
            type="email"
            autoComplete="email"
            maxLength={254}
            value={values.email}
            onChange={(event) => set("email", event.target.value)}
            error={error("email")}
            required
          />
        </div>

        <Checkbox
          id={id("consent")}
          label={t("consent")}
          checked={values.consent}
          onChange={(event) => set("consent", event.target.checked)}
          error={error("consent")}
        />
        {errors.eventId && <Alert tone="error">{error("eventId")}</Alert>}

        {/* Honeypot against simple spam bots; Turnstile below for the others. */}
        <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
          <label htmlFor={id("website")}>Website</label>
          <input ref={honeypot} id={id("website")} name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>

        <Turnstile ref={turnstile} locale={locale} onToken={setToken} />

        {problem && <Alert tone="error">{t(problem)}</Alert>}

        <div>
          <Button type="submit" disabled={pending}>
            {pending ? t("sending") : t("submit")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
