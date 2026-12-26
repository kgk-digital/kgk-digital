import { describe, expect, it } from "vitest";
import { parseSettings } from "./settingsForm";

const fees = { student: "25", worker: "30,50", dueDate: "", referenceTemplate: "Beitrag {year} {name}" };
const bank = { holder: "KGK e.V.", bank: "Sparkasse", iban: "de89 3704 0044 0532 0130 00", bic: "cobadeffxxx" };

describe("parseSettings", () => {
  it("reads amounts with a comma or a point, and an empty due date", () => {
    expect(parseSettings("fees", fees)).toEqual({
      ok: true,
      values: {
        "fee.student": { amount: 25, currency: "EUR" },
        "fee.worker": { amount: 30.5, currency: "EUR" },
        "fee.due_date": null,
        "payment.reference_template": "Beitrag {year} {name}",
      },
    });
  });

  it.each(["", "0", "-5", "abc", "1e3", "25,555", "1000"])("refuses the amount %j", (student) => {
    expect(parseSettings("fees", { ...fees, student })).toEqual({ ok: false, errors: { student: "amount" } });
  });

  it("refuses a date that does not exist", () => {
    expect(parseSettings("fees", { ...fees, dueDate: "2027-02-30" })).toEqual({ ok: false, errors: { dueDate: "date" } });
  });

  it("needs the name and the year in the reference", () => {
    expect(parseSettings("fees", { ...fees, referenceTemplate: "Beitrag {year}" })).toEqual({
      ok: false,
      errors: { referenceTemplate: "template" },
    });
  });

  it("keeps only the account of a PayPal.Me address", () => {
    expect(parseSettings("paypal", { paypalMeUrl: "https://www.paypal.me/kgkev/30EUR" })).toEqual({
      ok: true,
      values: { "payment.paypal_me_url": "https://paypal.me/kgkev" },
    });
    expect(parseSettings("paypal", { paypalMeUrl: "" })).toEqual({ ok: true, values: { "payment.paypal_me_url": "" } });
  });

  it.each(["https://paypal.me.evil.com/kgk", "http://paypal.me/kgk", "paypal.me/kgk"])("refuses %s", (paypalMeUrl) => {
    expect(parseSettings("paypal", { paypalMeUrl })).toEqual({ ok: false, errors: { paypalMeUrl: "paypal" } });
  });

  it("cleans the IBAN and the BIC", () => {
    expect(parseSettings("bank", bank)).toEqual({
      ok: true,
      values: {
        "payment.bank": { holder: "KGK e.V.", bank: "Sparkasse", iban: "DE89370400440532013000", bic: "COBADEFFXXX" },
      },
    });
  });

  it("refuses a wrong IBAN, a wrong BIC and half-filled details", () => {
    expect(parseSettings("bank", { ...bank, iban: "DE89370400440532013001", bic: "X" })).toEqual({
      ok: false,
      errors: { iban: "iban", bic: "bic" },
    });
    expect(parseSettings("bank", { ...bank, holder: "" })).toEqual({ ok: false, errors: { holder: "bankIncomplete" } });
  });

  it("empties the bank details when every field is empty", () => {
    expect(parseSettings("bank", {})).toEqual({ ok: true, values: { "payment.bank": null } });
  });

  it("reads the switches of the donation page, off unless ticked", () => {
    expect(parseSettings("donations", { showPaypal: "on" })).toEqual({
      ok: true,
      values: { "payment.donations": { paypal: true, bank: false } },
    });
    expect(parseSettings("donations", {})).toEqual({
      ok: true,
      values: { "payment.donations": { paypal: false, bank: false } },
    });
  });
});
