import { describe, expect, it, vi } from "vitest";
import { submitMembershipApplication, type NewApplication, type SubmitContext } from "./submit";

const today = "2026-12-14";

const adult = {
  firstName: " Anna ",
  lastName: "Mbarga",
  email: "Anna@Example.DE",
  phone: "",
  birthDate: "1995-05-05",
  address: "Musterstraße 1, 67655 Kaiserslautern",
  feeCategory: "worker",
  livesOrWorksInKl: true,
  guardianConsent: false,
  statutesAccepted: true,
  privacyConsent: true,
  wantsMentor: false,
  newsletterOptIn: true,
};

function context(saved: "created" | "emailTaken" = "created") {
  const store = { save: vi.fn<(application: NewApplication) => Promise<typeof saved>>(async () => saved) };
  const mailer = {
    applicationReceived: vi.fn<(application: NewApplication) => Promise<void>>(async () => {}),
    emailAlreadyKnown: vi.fn<(email: string) => Promise<void>>(async () => {}),
  };
  const logError = vi.fn();
  const ctx: SubmitContext = {
    rules: { minAge: 17, guardianUntilAge: 18, fiscalYearStartMonth: 10 },
    today,
    store,
    mailer,
    logError,
  };
  return { ctx, store, mailer, logError };
}

describe("submitMembershipApplication", () => {
  it("saves a checked application with its fiscal year and sends the e-mail", async () => {
    const { ctx, store, mailer } = context();

    await expect(submitMembershipApplication(adult, ctx)).resolves.toEqual({ status: "received" });

    const saved = store.save.mock.calls[0][0];
    expect(saved).toMatchObject({
      firstName: "Anna",
      email: "anna@example.de",
      joinedFiscalYear: 2026, // December 2026 belongs to 2026/27
      guardianConsent: false,
    });
    expect(mailer.applicationReceived).toHaveBeenCalledWith(saved);
  });

  it("keeps the guardian consent of a minor", async () => {
    const { ctx, store } = context();
    const minor = { ...adult, birthDate: "2009-03-01", guardianConsent: true };

    await submitMembershipApplication(minor, ctx);

    expect(store.save.mock.calls[0][0].guardianConsent).toBe(true);
  });

  it("does not keep a guardian consent ticked by an adult", async () => {
    const { ctx, store } = context();

    await submitMembershipApplication({ ...adult, guardianConsent: true }, ctx);

    expect(store.save.mock.calls[0][0].guardianConsent).toBe(false);
  });

  it("refuses a minor without the guardian's consent and saves nothing", async () => {
    const { ctx, store } = context();
    const minor = { ...adult, birthDate: "2009-03-01" };

    await expect(submitMembershipApplication(minor, ctx)).resolves.toEqual({
      status: "invalid",
      step: 3,
      errors: { guardianConsent: "guardianConsentRequired" },
    });
    expect(store.save).not.toHaveBeenCalled();
  });

  it("refuses an applicant under the minimum age (step 1)", async () => {
    const { ctx, store } = context();

    const result = await submitMembershipApplication({ ...adult, birthDate: "2010-01-01" }, ctx);

    // Step 1 first, even if the missing guardian consent (step 3) is also reported.
    expect(result).toMatchObject({ status: "invalid", step: 1, errors: { birthDate: "tooYoung" } });
    expect(store.save).not.toHaveBeenCalled();
  });

  it("refuses an applicant who neither lives nor works in Kaiserslautern", async () => {
    const { ctx } = context();

    const result = await submitMembershipApplication({ ...adult, livesOrWorksInKl: false }, ctx);

    expect(result).toMatchObject({ status: "invalid", step: 3 });
  });

  it("gives the same answer for a known e-mail, and tells only the owner", async () => {
    const { ctx, mailer } = context("emailTaken");

    await expect(submitMembershipApplication(adult, ctx)).resolves.toEqual({ status: "received" });

    expect(mailer.applicationReceived).not.toHaveBeenCalled();
    expect(mailer.emailAlreadyKnown).toHaveBeenCalledWith("anna@example.de");
  });

  it("reports an error when the database fails", async () => {
    const { ctx, store, logError } = context();
    store.save.mockRejectedValueOnce(new Error("connection lost"));

    await expect(submitMembershipApplication(adult, ctx)).resolves.toEqual({ status: "error" });
    expect(logError).toHaveBeenCalled();
  });

  it("still confirms a saved application when the e-mail fails", async () => {
    const { ctx, mailer, logError } = context();
    mailer.applicationReceived.mockRejectedValueOnce(new Error("Resend down"));

    await expect(submitMembershipApplication(adult, ctx)).resolves.toEqual({ status: "received" });
    expect(logError).toHaveBeenCalledWith("membership e-mail not sent", expect.any(Error));
  });
});
