import { describe, expect, it } from "vitest";
import {
  ageOn,
  applicationSchema,
  conditionsSchema,
  fieldErrors,
  identitySchema,
  isMinorOn,
  type MembershipRules,
} from "./application";

const rules: MembershipRules = { minAge: 17, guardianUntilAge: 18 };
const today = "2026-12-12";

const identity = {
  firstName: "Anna",
  lastName: "Mbarga",
  email: " Anna.Mbarga@Example.de ",
  phone: "+49 631 123456",
  birthDate: "2000-05-01",
  address: "Musterstraße 1, 67655 Kaiserslautern",
};

const conditions = {
  livesOrWorksInKl: true,
  guardianConsent: false,
  statutesAccepted: true,
  privacyConsent: true,
  wantsMentor: false,
  newsletterOptIn: false,
};

describe("ageOn", () => {
  it("counts a birthday reached today", () => {
    expect(ageOn("2009-12-12", today)).toBe(17);
  });
  it("does not count a birthday tomorrow", () => {
    expect(ageOn("2009-12-13", today)).toBe(16);
  });
  it("puts a 29 February birthday on 1 March in other years", () => {
    expect(ageOn("2008-02-29", "2026-02-28")).toBe(17);
    expect(ageOn("2008-02-29", "2026-03-01")).toBe(18);
  });
});

describe("identitySchema", () => {
  const schema = identitySchema(rules, today);

  it("accepts a valid identity and normalises the e-mail", () => {
    const result = schema.parse(identity);
    expect(result.email).toBe("anna.mbarga@example.de");
  });

  it("accepts an empty phone number", () => {
    expect(schema.safeParse({ ...identity, phone: "" }).success).toBe(true);
  });

  it("accepts an applicant who turns 17 today (statute § 3.1)", () => {
    expect(schema.safeParse({ ...identity, birthDate: "2009-12-12" }).success).toBe(true);
  });

  it("refuses an applicant who turns 17 tomorrow", () => {
    const result = schema.safeParse({ ...identity, birthDate: "2009-12-13" });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toEqual({ birthDate: "tooYoung" });
  });

  it("gives one translated code per field", () => {
    const result = schema.safeParse({ ...identity, firstName: " ", email: "anna@", birthDate: "", phone: "abc" });
    expect(fieldErrors(result.error!)).toEqual({
      firstName: "firstNameRequired",
      email: "emailInvalid",
      birthDate: "birthDateRequired",
      phone: "phoneInvalid",
    });
  });

  it("refuses a birth date in the future", () => {
    const result = schema.safeParse({ ...identity, birthDate: "2027-01-01" });
    expect(fieldErrors(result.error!)).toEqual({ birthDate: "birthDateInvalid" });
  });
});

describe("conditionsSchema", () => {
  it("requires living or working in Kaiserslautern, the statutes and the GDPR consent", () => {
    const result = conditionsSchema(false).safeParse({
      ...conditions,
      livesOrWorksInKl: false,
      statutesAccepted: false,
      privacyConsent: false,
    });
    expect(fieldErrors(result.error!)).toEqual({
      livesOrWorksInKl: "livesOrWorksRequired",
      statutesAccepted: "statutesRequired",
      privacyConsent: "privacyRequired",
    });
  });

  it("requires the guardian's consent for a minor only", () => {
    expect(conditionsSchema(false).safeParse(conditions).success).toBe(true);
    const result = conditionsSchema(true).safeParse(conditions);
    expect(fieldErrors(result.error!)).toEqual({ guardianConsent: "guardianConsentRequired" });
  });
});

describe("applicationSchema", () => {
  const schema = applicationSchema(rules, today);

  it("accepts a complete adult application", () => {
    expect(schema.safeParse({ ...identity, feeCategory: "worker", ...conditions }).success).toBe(true);
  });

  it("requires the guardian's consent for a 17-year-old", () => {
    const result = schema.safeParse({ ...identity, birthDate: "2009-06-01", feeCategory: "student", ...conditions });
    expect(isMinorOn("2009-06-01", today, rules)).toBe(true);
    expect(fieldErrors(result.error!)).toEqual({ guardianConsent: "guardianConsentRequired" });
  });

  it("refuses an unknown fee category", () => {
    const result = schema.safeParse({ ...identity, feeCategory: "vip", ...conditions });
    expect(fieldErrors(result.error!)).toEqual({ feeCategory: "feeCategoryRequired" });
  });
});
