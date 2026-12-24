import { describe, expect, it } from "vitest";
import { fieldErrors } from "./application";
import { profileInput, profileSchema } from "./profile";

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.set(name, value);
  return data;
}

const lea = { firstName: "Lea", lastName: "Mbarga", phone: "", address: "Musterstr. 1", feeCategory: "student" };

describe("profile", () => {
  it("accepts a valid profile and trims the texts", () => {
    const input = profileInput(form({ ...lea, firstName: "  Lea ", newsletterOptIn: "on" }));
    expect(profileSchema.parse(input)).toEqual({ ...lea, wantsMentor: false, newsletterOptIn: true, emailLanguage: "" });
  });

  it("uses the error codes of the membership form", () => {
    const result = profileSchema.safeParse(
      profileInput(form({ firstName: " ", lastName: "", phone: "abc", address: "", feeCategory: "vip" })),
    );
    expect(fieldErrors(result.error!)).toEqual({
      firstName: "firstNameRequired",
      lastName: "lastNameRequired",
      phone: "phoneInvalid",
      address: "addressRequired",
      feeCategory: "feeCategoryRequired",
    });
  });

  it("never lets e-mail, date of birth or status through", () => {
    const input = profileInput(form({ ...lea, email: "x@example.de", birthDate: "2000-01-01", isHonorary: "on" }));
    const keys = Object.keys(profileSchema.parse({ ...input, email: "x@example.de", isHonorary: true }));
    expect(keys.sort()).toEqual(
      ["address", "emailLanguage", "feeCategory", "firstName", "lastName", "newsletterOptIn", "phone", "wantsMentor"],
    );
  });

  it("keeps the language of the e-mails, or none for all three", () => {
    expect(profileSchema.parse(profileInput(form({ ...lea, emailLanguage: "fr" }))).emailLanguage).toBe("fr");
    expect(profileSchema.parse(profileInput(form(lea))).emailLanguage).toBe("");
    const result = profileSchema.safeParse(profileInput(form({ ...lea, emailLanguage: "es" })));
    expect(fieldErrors(result.error!)).toEqual({ emailLanguage: "emailLanguageInvalid" });
  });
});
