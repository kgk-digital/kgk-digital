import { describe, expect, it } from "vitest";
import { guestRegistrationSchema, sendsConfirmation, visitorOutcome } from "./guestRegistration";

const valid = {
  eventId: "40000000-0000-4000-8000-000000000001",
  name: "  Eva Mbarga ",
  email: " Eva@Example.DE ",
  consent: true,
};

describe("guestRegistrationSchema", () => {
  it("accepts a sign-up and cleans name and e-mail", () => {
    const result = guestRegistrationSchema.parse(valid);
    expect(result.name).toBe("Eva Mbarga");
    expect(result.email).toBe("eva@example.de");
  });

  it("refuses an empty name, a wrong e-mail and a missing consent", () => {
    const result = guestRegistrationSchema.safeParse({ ...valid, name: " ", email: "eva", consent: false });
    expect(result.success).toBe(false);
    const codes = result.error!.issues.map((issue) => issue.message);
    expect(codes).toEqual(expect.arrayContaining(["nameRequired", "emailInvalid", "consentRequired"]));
  });

  it("refuses a name that is too long", () => {
    const result = guestRegistrationSchema.safeParse({ ...valid, name: "x".repeat(121) });
    expect(result.error?.issues[0].message).toBe("tooLong");
  });

  it("refuses a link in the name: it would go into an e-mail to a stranger", () => {
    for (const name of ["Win https://spam.example", "see WWW.spam.example", "ftp://x"]) {
      expect(guestRegistrationSchema.safeParse({ ...valid, name }).error?.issues[0].message).toBe("nameLink");
    }
    expect(guestRegistrationSchema.safeParse({ ...valid, name: "Dr. W. Www-Ngassa" }).success).toBe(true);
  });

  it("refuses an event id that is not a uuid", () => {
    const result = guestRegistrationSchema.safeParse({ ...valid, eventId: "1" });
    expect(result.error?.issues[0].message).toBe("eventUnknown");
  });
});

describe("visitorOutcome", () => {
  it("answers an address already on the list like a new sign-up", () => {
    expect(visitorOutcome("already")).toBe(visitorOutcome("registered"));
  });

  it("tells a full event and a closed one apart", () => {
    expect(visitorOutcome("full")).toBe("full");
    expect(visitorOutcome("closed")).toBe("closed");
    expect(visitorOutcome("not_found")).toBe("closed");
  });
});

describe("sendsConfirmation", () => {
  it("sends the e-mail for a new sign-up only", () => {
    expect(sendsConfirmation("registered")).toBe(true);
    expect(sendsConfirmation("already")).toBe(false);
    expect(sendsConfirmation("full")).toBe(false);
  });
});
