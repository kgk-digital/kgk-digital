import { describe, expect, it } from "vitest";
import { bankTransferInstructions, isValidIban } from "./bankTransfer";
import { paypalMeLink } from "./paypalMe";

describe("paypalMeLink", () => {
  it("adds the amount in euros to the PayPal.Me address", () => {
    expect(paypalMeLink("https://paypal.me/kgkev", 3000)).toBe("https://paypal.me/kgkev/30.00EUR");
    expect(paypalMeLink("https://www.paypal.me/kgkev/", 2550)).toBe("https://paypal.me/kgkev/25.50EUR");
  });

  it("disables the button when the setting is empty", () => {
    expect(paypalMeLink(null, 3000)).toBeNull();
    expect(paypalMeLink("  ", 3000)).toBeNull();
  });

  it("refuses an address that is not PayPal.Me over https", () => {
    expect(paypalMeLink("http://paypal.me/kgkev", 3000)).toBeNull();
    expect(paypalMeLink("https://paypal.me.example.com/kgkev", 3000)).toBeNull();
    expect(paypalMeLink("https://evil.example/kgkev", 3000)).toBeNull();
    expect(paypalMeLink("not a url", 3000)).toBeNull();
    expect(paypalMeLink("https://paypal.me/", 3000)).toBeNull();
  });
});

describe("bank transfer", () => {
  // Example IBAN of the German banking association, valid check digits.
  const bank = { holder: "KGK e.V.", bank: "Sparkasse", iban: "de89 3704 0044 0532 0130 00", bic: "cobadeffxxx" };

  it("checks the IBAN check digits", () => {
    expect(isValidIban("DE89370400440532013000")).toBe(true);
    expect(isValidIban("DE88370400440532013000")).toBe(false);
    expect(isValidIban("DE89")).toBe(false);
  });

  it("gives every field to copy, with the IBAN readable and compact", () => {
    expect(bankTransferInstructions(bank, 3000, "Mitgliedsbeitrag 2026/27 Lea Mbarga")).toEqual({
      holder: "KGK e.V.",
      bank: "Sparkasse",
      iban: "DE89 3704 0044 0532 0130 00",
      ibanCompact: "DE89370400440532013000",
      bic: "COBADEFFXXX",
      amount: "30.00",
      reference: "Mitgliedsbeitrag 2026/27 Lea Mbarga",
    });
  });

  it("shows nothing while the bank details are missing or wrong", () => {
    expect(bankTransferInstructions(null, 3000, "ref")).toBeNull();
    expect(bankTransferInstructions({ ...bank, iban: "DE00 0000" }, 3000, "ref")).toBeNull();
    expect(bankTransferInstructions({ ...bank, holder: " " }, 3000, "ref")).toBeNull();
  });
});
