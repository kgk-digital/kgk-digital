"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import {
  conditionsSchema,
  feeCategories,
  feeSchema,
  fieldErrors,
  identitySchema,
  isMinorOn,
  type MembershipRules,
} from "@/domain/membership/application";
import { Link } from "@/i18n/navigation";
import type { MembershipFees } from "@/lib/content/types";
import { todayInBerlin } from "@/lib/dates";
import { submitApplication } from "./actions";
import { useDraft, type DraftValues, type Step } from "./draft";

const stepKeys = ["identity", "fee", "conditions", "review"] as const;

// Order of the fields on the page: the first one with an error gets the focus.
const fieldOrder: (keyof DraftValues)[] = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "birthDate",
  "address",
  "feeCategory",
  "livesOrWorksInKl",
  "guardianConsent",
  "statutesAccepted",
  "privacyConsent",
];

const fieldId = (field: string) =>
  field === "feeCategory" ? "join-feeCategory-student" : `join-${field}`;

// Membership form in 4 steps (card #76, PRD A1, prototype "Mitglied werden").
// Each step is checked when the visitor clicks "Continue"; the Server Action
// checks everything again at the end.
export function MembershipForm({
  fees,
  rules,
}: {
  fees: MembershipFees;
  rules: MembershipRules;
}) {
  const t = useTranslations("JoinPage");
  const format = useFormatter();
  const { draft, setValues, setStep, clear } = useDraft();
  const { step, values } = draft;

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitFailed, setSubmitFailed] = useState(false);
  // Refused by the server: bot check failed, or too many applications (card #119).
  const [refused, setRefused] = useState<"botCheck" | "limited" | null>(null);
  const locale = useLocale();
  const [token, setToken] = useState("");
  const turnstile = useRef<TurnstileHandle>(null);
  const [pending, startTransition] = useTransition();

  // After a step change, the focus goes to the step title: screen readers
  // read where the visitor is, and keyboard users start at the top of the step.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const userMoved = useRef(false);
  useEffect(() => {
    if (userMoved.current) headingRef.current?.focus();
  }, [step, sentTo]);

  const euros = (amount: number) =>
    format.number(amount, {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    });
  const error = (field: string) =>
    errors[field] ? t(`errors.${errors[field]}`) : undefined;

  function update(patch: Partial<DraftValues>) {
    setValues(patch);
    // The visitor is correcting the field: its error goes away.
    setErrors((previous) => {
      const next = { ...previous };
      for (const field of Object.keys(patch)) delete next[field];
      return next;
    });
  }

  function goTo(next: Step) {
    userMoved.current = true;
    setErrors({});
    setSubmitFailed(false);
    setStep(next);
  }

  function showErrors(found: Record<string, string>) {
    setErrors(found);
    focusFirstError.current = true;
  }

  // Once React has drawn the error messages: focus on the first wrong field,
  // so keyboard and screen reader users land where the problem is.
  const focusFirstError = useRef(false);
  useEffect(() => {
    if (!focusFirstError.current) return;
    focusFirstError.current = false;
    const first = fieldOrder.find((field) => field in errors);
    if (first) document.getElementById(fieldId(first))?.focus();
  }, [errors]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const today = todayInBerlin();

    if (step === 1) {
      const result = identitySchema(rules, today).safeParse(values);
      if (!result.success) return showErrors(fieldErrors(result.error));
      setValues(result.data); // trimmed, e-mail in lower case
      return goTo(2);
    }
    if (step === 2) {
      const result = feeSchema.safeParse(values);
      if (!result.success) return showErrors(fieldErrors(result.error));
      return goTo(3);
    }
    if (step === 3) {
      const result = conditionsSchema(
        isMinorOn(values.birthDate, today, rules),
      ).safeParse(values);
      if (!result.success) return showErrors(fieldErrors(result.error));
      return goTo(4);
    }

    startTransition(async () => {
      setSubmitFailed(false);
      setRefused(null);
      try {
        const result = await submitApplication(values, token, locale);
        // The token works only once.
        turnstile.current?.reset();
        if (result.status === "received") {
          userMoved.current = true;
          setSentTo(values.firstName);
          clear();
        } else if (result.status === "invalid") {
          goTo(result.step);
          showErrors(result.errors);
        } else if (result.status === "botCheck" || result.status === "limited") {
          setRefused(result.status);
        } else {
          setSubmitFailed(true);
        }
      } catch {
        // Network error: the draft is still there, the visitor can try again.
        setSubmitFailed(true);
      }
    });
  }

  if (sentTo !== null) {
    return (
      <Card className="px-6 py-10 text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <Icon name="check" className="size-7" />
        </div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-[clamp(22px,3vw,28px)] outline-none"
        >
          {t("done.title", { name: sentTo })}
        </h2>
        <p className="mx-auto mt-3 max-w-[560px]">{t("done.text")}</p>
        <p className="mx-auto mt-2 max-w-[560px] text-sm text-muted">
          {t("done.payment")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link href="/aktivitaeten" className={buttonClasses({})}>
            {t("done.activities")}
          </Link>
          <Link href="/" className={buttonClasses({ variant: "secondary" })}>
            {t("done.home")}
          </Link>
        </div>
      </Card>
    );
  }

  const isMinor =
    step === 3 && isMinorOn(values.birthDate, todayInBerlin(), rules);

  return (
    <>
      <Stepper
        current={step}
        labels={stepKeys.map((key) => t(`steps.${key}`))}
        label={t("stepperLabel")}
      />

      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <p className="text-[13px] font-semibold tracking-wide text-muted uppercase">
            {t("stepCount", { current: step, total: 4 })}
          </p>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="mt-1 mb-5 text-[clamp(22px,3vw,28px)] outline-none"
          >
            {t(`steps.${stepKeys[step - 1]}`)}
          </h2>

          {step === 1 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="join-firstName"
                  label={`${t("fields.firstName")} *`}
                  value={values.firstName}
                  onChange={(e) => update({ firstName: e.target.value })}
                  error={error("firstName")}
                  autoComplete="given-name"
                  required
                />
                <Field
                  id="join-lastName"
                  label={`${t("fields.lastName")} *`}
                  value={values.lastName}
                  onChange={(e) => update({ lastName: e.target.value })}
                  error={error("lastName")}
                  autoComplete="family-name"
                  required
                />
                <Field
                  id="join-email"
                  type="email"
                  label={`${t("fields.email")} *`}
                  hint={t("fields.emailHint")}
                  value={values.email}
                  onChange={(e) => update({ email: e.target.value })}
                  error={error("email")}
                  autoComplete="email"
                  required
                />
                <Field
                  id="join-phone"
                  type="tel"
                  label={t("fields.phone")}
                  value={values.phone}
                  onChange={(e) => update({ phone: e.target.value })}
                  error={error("phone")}
                  autoComplete="tel"
                />
                <Field
                  id="join-birthDate"
                  type="date"
                  label={`${t("fields.birthDate")} *`}
                  value={values.birthDate}
                  onChange={(e) => update({ birthDate: e.target.value })}
                  error={error("birthDate")}
                  autoComplete="bday"
                  required
                />
                <Field
                  id="join-address"
                  label={`${t("fields.address")} *`}
                  hint={t("fields.addressHint")}
                  value={values.address}
                  onChange={(e) => update({ address: e.target.value })}
                  error={error("address")}
                  autoComplete="street-address"
                  required
                />
              </div>
              <p className="mt-4 text-sm text-muted">{t("requiredNote")}</p>
            </>
          )}

          {step === 2 && (
            <fieldset
              aria-describedby={
                errors.feeCategory ? "join-feeCategory-error" : undefined
              }
            >
              <legend className="mb-4">{t("fee.intro")}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {feeCategories.map((category) => (
                  <label
                    key={category}
                    htmlFor={`join-feeCategory-${category}`}
                    className="flex cursor-pointer items-start gap-3 rounded-card border-2 border-line bg-white p-4 transition-colors has-checked:border-brand-600 has-checked:bg-brand-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600"
                  >
                    <input
                      id={`join-feeCategory-${category}`}
                      type="radio"
                      name="feeCategory"
                      value={category}
                      checked={values.feeCategory === category}
                      onChange={() => update({ feeCategory: category })}
                      className="mt-1 size-[18px] flex-none accent-brand-600"
                    />
                    <span>
                      <b className="block text-[15.5px]">
                        {t(`fee.${category}`)}
                      </b>
                      <span className="block font-serif text-[28px] font-bold text-brand-900">
                        {euros(fees[category])}
                      </span>
                      <span className="text-sm text-muted">
                        {t(`fee.${category}Hint`)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {errors.feeCategory && (
                <p
                  id="join-feeCategory-error"
                  className="mt-2 text-sm text-accent-red"
                >
                  {error("feeCategory")}
                </p>
              )}
              <p className="mt-4 rounded-card border border-line bg-page px-4 py-3 text-sm text-muted">
                {t("fee.paymentLater")}
              </p>
            </fieldset>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-3.5">
              <p className="flex items-start gap-2.5 rounded-card border border-accent-red/20 bg-accent-red-50 px-4 py-3 text-sm">
                <Icon name="info" className="mt-0.5 size-5 text-accent-red" />
                <span>{t("conditions.rule", { minAge: rules.minAge })}</span>
              </p>
              <Checkbox
                id="join-livesOrWorksInKl"
                label={`${t("conditions.livesOrWorksInKl")} *`}
                checked={values.livesOrWorksInKl}
                onChange={(e) => update({ livesOrWorksInKl: e.target.checked })}
                error={error("livesOrWorksInKl")}
              />
              {isMinor && (
                <Checkbox
                  id="join-guardianConsent"
                  label={`${t("conditions.guardianConsent", { age: rules.guardianUntilAge })} *`}
                  checked={values.guardianConsent}
                  onChange={(e) =>
                    update({ guardianConsent: e.target.checked })
                  }
                  error={error("guardianConsent")}
                />
              )}
              <Checkbox
                id="join-statutesAccepted"
                label={
                  <>
                    {t.rich("conditions.statutes", {
                      link: (chunks) => (
                        <TextLink href="/satzung">{chunks}</TextLink>
                      ),
                    })}{" "}
                    *
                  </>
                }
                checked={values.statutesAccepted}
                onChange={(e) => update({ statutesAccepted: e.target.checked })}
                error={error("statutesAccepted")}
              />
              <Checkbox
                id="join-privacyConsent"
                label={
                  <>
                    {t.rich("conditions.privacy", {
                      link: (chunks) => (
                        <TextLink href="/datenschutz">{chunks}</TextLink>
                      ),
                    })}{" "}
                    *
                  </>
                }
                checked={values.privacyConsent}
                onChange={(e) => update({ privacyConsent: e.target.checked })}
                error={error("privacyConsent")}
              />
              <Checkbox
                id="join-wantsMentor"
                label={t("conditions.wantsMentor")}
                checked={values.wantsMentor}
                onChange={(e) => update({ wantsMentor: e.target.checked })}
              />
              <Checkbox
                id="join-newsletterOptIn"
                label={t("conditions.newsletter")}
                checked={values.newsletterOptIn}
                onChange={(e) => update({ newsletterOptIn: e.target.checked })}
              />
              <p className="text-sm text-muted">{t("requiredNote")}</p>
            </div>
          )}

          {step === 4 && (
            <>
              <dl className="divide-y divide-line rounded-card border border-line">
                <ReviewRow
                  label={t("review.name")}
                  onEdit={() => goTo(1)}
                  editLabel={t("review.edit")}
                >
                  {values.firstName} {values.lastName}
                </ReviewRow>
                <ReviewRow label={t("fields.email")}>{values.email}</ReviewRow>
                <ReviewRow label={t("fields.phone")}>
                  {values.phone || "—"}
                </ReviewRow>
                <ReviewRow label={t("fields.birthDate")}>
                  {/* Noon UTC: the date stays the same in every time zone. */}
                  {values.birthDate &&
                    format.dateTime(new Date(`${values.birthDate}T12:00:00Z`), {
                      dateStyle: "long",
                      timeZone: "UTC",
                    })}
                </ReviewRow>
                <ReviewRow label={t("fields.address")}>
                  {values.address}
                </ReviewRow>
                <ReviewRow
                  label={t("review.fee")}
                  onEdit={() => goTo(2)}
                  editLabel={t("review.edit")}
                >
                  {values.feeCategory && (
                    <>
                      {t(`fee.${values.feeCategory}`)} ·{" "}
                      <b>{euros(fees[values.feeCategory])}</b>
                    </>
                  )}
                </ReviewRow>
                <ReviewRow
                  label={t("review.mentor")}
                  onEdit={() => goTo(3)}
                  editLabel={t("review.edit")}
                >
                  {values.wantsMentor ? t("review.yes") : t("review.no")}
                </ReviewRow>
                <ReviewRow label={t("review.newsletter")}>
                  {values.newsletterOptIn ? t("review.yes") : t("review.no")}
                </ReviewRow>
              </dl>
              <p className="mt-4 text-sm text-muted">{t("review.note")}</p>
              <div className="mt-4">
                <Turnstile ref={turnstile} locale={locale} onToken={setToken} />
              </div>
              {refused && (
                <Alert tone="error" className="mt-4">
                  {t(`errors.${refused}`)}
                </Alert>
              )}
              {submitFailed && (
                <Alert tone="error" className="mt-4">
                  {t("errors.submitFailed")}
                </Alert>
              )}
            </>
          )}

          <div className="mt-6 flex flex-wrap justify-between gap-2.5">
            {step > 1 ? (
              <Button
                variant="secondary"
                onClick={() => goTo((step - 1) as Step)}
                disabled={pending}
              >
                ← {t("back")}
              </Button>
            ) : (
              <span />
            )}
            <Button
              type="submit"
              variant={step === 4 ? "danger" : "primary"}
              disabled={pending}
            >
              {step === 4
                ? pending
                  ? t("sending")
                  : t("submit")
                : `${t("next")} →`}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}

// Progress of the form. aria-current tells screen readers which step is open.
function Stepper({
  current,
  labels,
  label,
}: {
  current: Step;
  labels: string[];
  label: string;
}) {
  return (
    <ol aria-label={label} className="mb-5 grid grid-cols-4 gap-2">
      {labels.map((text, index) => {
        const number = index + 1;
        const state =
          number === current ? "current" : number < current ? "done" : "todo";
        return (
          <li
            key={text}
            aria-current={state === "current" ? "step" : undefined}
            className={`flex items-center gap-2.5 text-[13.5px] font-semibold ${state === "current" ? "text-brand-900" : "text-muted"}`}
          >
            <span
              aria-hidden="true"
              className={`flex size-[30px] flex-none items-center justify-center rounded-full border-2 ${
                state === "current"
                  ? "border-brand-600 bg-brand-600 text-white"
                  : state === "done"
                    ? "border-brand-600 bg-white text-brand-600"
                    : "border-line-strong bg-white"
              }`}
            >
              {state === "done" ? (
                <Icon name="check" className="size-4" />
              ) : (
                number
              )}
            </span>
            {/* On a phone only the numbers are shown; screen readers always get the text. */}
            <span className="max-sm:sr-only">{text}</span>
          </li>
        );
      })}
    </ol>
  );
}

function ReviewRow({
  label,
  children,
  onEdit,
  editLabel,
}: {
  label: string;
  children: ReactNode;
  onEdit?: () => void;
  editLabel?: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,34%)_1fr_auto] items-start gap-3 px-4 py-3 text-[14.5px] max-sm:grid-cols-[1fr_auto]">
      <dt className="font-semibold text-brand-900">{label}</dt>
      {/* A <div> inside <dl> may only hold <dt> and <dd>: the button lives in the <dd>. */}
      <dd className="contents">
        <span className="break-words max-sm:col-span-2 max-sm:row-start-2">
          {children}
        </span>
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className="justify-self-end text-sm font-semibold text-brand-600 underline underline-offset-2 hover:text-brand-900 max-sm:col-start-2 max-sm:row-start-1"
            // "Edit" alone is unclear for a screen reader user going through the buttons.
            aria-label={`${editLabel}: ${label}`}
          >
            {editLabel}
          </button>
        ) : (
          <span className="max-sm:hidden" />
        )}
      </dd>
    </div>
  );
}

function TextLink({
  href,
  children,
}: {
  href: "/satzung" | "/datenschutz";
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="font-semibold text-brand-600 underline underline-offset-2"
    >
      {children}
    </Link>
  );
}
