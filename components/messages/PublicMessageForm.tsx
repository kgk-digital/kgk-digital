"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { fieldErrors } from "@/domain/membership/application";
import { contactTopics, publicMessageSchema, type PublicMessageKind } from "@/domain/messages/publicMessage";
import { sendPublicMessage } from "./actions";

type Values = {
  name: string;
  email: string;
  topic: string;
  arrivalDate: string;
  message: string;
  consent: boolean;
};

const empty: Values = { name: "", email: "", topic: "general", arrivalDate: "", message: "", consent: false };

// Order of the fields on screen, to focus on the first wrong one.
const fieldOrder = ["name", "email", "topic", "arrivalDate", "message", "consent"] as const;

// Contact form (/kontakt) and mentoring request (/ankommen), card #75.
// Same fields, checks and thank-you message; "contact" adds a topic,
// "mentoring" an optional arrival date.
export function PublicMessageForm({ kind }: { kind: PublicMessageKind }) {
  const t = useTranslations("PublicMessages");
  const [values, setValues] = useState<Values>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  // Refused by the server: bot check failed, or too many messages (card #119).
  const [refused, setRefused] = useState<"botCheck" | "limited" | null>(null);
  const locale = useLocale();
  const [token, setToken] = useState("");
  const turnstile = useRef<TurnstileHandle>(null);
  const [pending, startTransition] = useTransition();
  const honeypot = useRef<HTMLInputElement>(null);
  const thanksRef = useRef<HTMLParagraphElement>(null);
  const id = (field: string) => `${kind}-${field}`;

  // Once React has drawn the errors: focus on the first wrong field.
  const focusFirstError = useRef(false);
  useEffect(() => {
    if (!focusFirstError.current) return;
    focusFirstError.current = false;
    const first = fieldOrder.find((field) => field in errors);
    if (first) document.getElementById(id(first))?.focus();
  });

  useEffect(() => {
    if (sent) thanksRef.current?.focus();
  }, [sent]);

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
    const input =
      kind === "contact"
        ? { kind, name: values.name, email: values.email, topic: values.topic, message: values.message, consent: values.consent }
        : { kind, name: values.name, email: values.email, arrivalDate: values.arrivalDate, message: values.message, consent: values.consent };

    const result = publicMessageSchema.safeParse(input);
    if (!result.success) return showErrors(fieldErrors(result.error));

    startTransition(async () => {
      setFailed(false);
      setRefused(null);
      try {
        const answer = await sendPublicMessage(result.data, honeypot.current?.value ?? "", token, locale);
        // The token works only once.
        turnstile.current?.reset();
        if (answer.status === "sent") {
          setSent(true);
          setValues(empty);
        } else if (answer.status === "invalid") {
          showErrors(answer.errors);
        } else if (answer.status === "botCheck" || answer.status === "limited") {
          setRefused(answer.status);
        } else {
          setFailed(true);
        }
      } catch {
        // Network error: the text is still in the form, the visitor can try again.
        setFailed(true);
      }
    });
  }

  if (sent) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p
          ref={thanksRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2.5 rounded-card bg-brand-50 px-4 py-3 font-medium text-brand-900 outline-none"
        >
          <Icon name="check" className="mt-0.5 size-5 flex-none text-brand-600" />
          {t("thanks")}
        </p>
        <Button variant="secondary" size="sm" onClick={() => setSent(false)}>
          {t("another")}
        </Button>
      </div>
    );
  }

  const error = (field: string) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);
  const labelClasses = "text-[13.5px] font-medium text-muted";

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3.5">
      <p className="text-sm text-muted">{t("required")}</p>
      <div className={kind === "contact" ? "grid gap-3.5 sm:grid-cols-2" : "grid gap-3.5"}>
        <Field
          id={id("name")}
          label={`${t(kind === "contact" ? "name" : "fullName")} *`}
          autoComplete="name"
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
          value={values.email}
          onChange={(event) => set("email", event.target.value)}
          error={error("email")}
          required
        />
      </div>

      {kind === "contact" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id("topic")} className={labelClasses}>
            {t("topic")} *
          </label>
          <select
            id={id("topic")}
            value={values.topic}
            onChange={(event) => set("topic", event.target.value)}
            aria-invalid={errors.topic ? true : undefined}
            aria-describedby={errors.topic ? `${id("topic")}-error` : undefined}
            className={inputClasses}
          >
            {contactTopics.map((topic) => (
              <option key={topic} value={topic}>
                {t(`topics.${topic}`)}
              </option>
            ))}
          </select>
          {errors.topic && (
            <p id={`${id("topic")}-error`} className="text-sm text-accent-red">
              {error("topic")}
            </p>
          )}
        </div>
      ) : (
        <Field
          id={id("arrivalDate")}
          label={t("arrivalDate")}
          hint={t("arrivalDateHint")}
          type="date"
          value={values.arrivalDate}
          onChange={(event) => set("arrivalDate", event.target.value)}
          error={error("arrivalDate")}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={id("message")} className={labelClasses}>
          {t(kind === "contact" ? "message" : "need")} *
        </label>
        <textarea
          id={id("message")}
          rows={5}
          maxLength={4000}
          value={values.message}
          onChange={(event) => set("message", event.target.value)}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={
            [kind === "mentoring" && `${id("message")}-hint`, errors.message && `${id("message")}-error`]
              .filter(Boolean)
              .join(" ") || undefined
          }
          required
          className={`${inputClasses} min-h-28 resize-y`}
        />
        {kind === "mentoring" && (
          <p id={`${id("message")}-hint`} className="text-[13.5px] text-muted">
            {t("needHint")}
          </p>
        )}
        {errors.message && (
          <p id={`${id("message")}-error`} className="text-sm text-accent-red">
            {error("message")}
          </p>
        )}
      </div>

      <Checkbox
        id={id("consent")}
        label={t(kind === "contact" ? "consentContact" : "consentMentoring")}
        checked={values.consent}
        onChange={(event) => set("consent", event.target.checked)}
        error={error("consent")}
      />

      {/* Honeypot against simple spam bots; Turnstile below for the others. */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label htmlFor={id("website")}>Website</label>
        <input ref={honeypot} id={id("website")} name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <Turnstile ref={turnstile} locale={locale} onToken={setToken} />

      {failed && <Alert tone="error">{t("failed")}</Alert>}
      {refused && <Alert tone="error">{t(refused)}</Alert>}

      <div>
        <Button type="submit" disabled={pending}>
          <Icon name="mail" className="size-[18px]" />
          {pending ? t("sending") : t(kind === "contact" ? "send" : "sendRequest")}
        </Button>
      </div>
    </form>
  );
}
