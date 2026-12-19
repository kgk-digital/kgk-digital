import { describe, expect, it } from "vitest";
import { fieldErrors } from "../membership/application";
import { publicMessageSchema } from "./publicMessage";

const contact = {
  kind: "contact",
  name: "Anna Mbarga",
  email: " Anna@Example.DE ",
  message: "Wann ist der nächste Kulturabend?",
  consent: true,
  topic: "events",
};

const mentoring = {
  kind: "mentoring",
  name: "Jean Ngono",
  email: "jean@example.de",
  message: "Hilfe bei der Wohnungssuche",
  consent: true,
  arrivalDate: "2027-02-01",
};

describe("publicMessageSchema", () => {
  it("accepts a contact message and normalises the e-mail", () => {
    const result = publicMessageSchema.parse(contact);
    expect(result.email).toBe("anna@example.de");
  });

  it("accepts a mentoring request with or without an arrival date", () => {
    expect(publicMessageSchema.safeParse(mentoring).success).toBe(true);
    expect(publicMessageSchema.safeParse({ ...mentoring, arrivalDate: "" }).success).toBe(true);
  });

  it("gives one translated code per wrong field", () => {
    const result = publicMessageSchema.safeParse({
      ...contact,
      name: "  ",
      email: "anna@",
      message: "",
      consent: false,
      topic: "spam",
    });
    expect(fieldErrors(result.error!)).toEqual({
      name: "nameRequired",
      email: "emailInvalid",
      message: "messageRequired",
      consent: "consentRequired",
      topic: "topicRequired",
    });
  });

  it("refuses a wrong arrival date and a too long message", () => {
    const result = publicMessageSchema.safeParse({
      ...mentoring,
      arrivalDate: "01.02.2027",
      message: "x".repeat(4001),
    });
    expect(fieldErrors(result.error!)).toEqual({ arrivalDate: "dateInvalid", message: "tooLong" });
  });

  it("refuses an unknown kind of message", () => {
    expect(publicMessageSchema.safeParse({ ...contact, kind: "newsletter" }).success).toBe(false);
  });
});
