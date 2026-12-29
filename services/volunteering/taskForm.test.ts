import { describe, expect, it } from "vitest";
import { parseHours, parseTask, taskHours, type TaskValues } from "./taskForm";

const values: TaskValues = {
  title_de: " Aufbau Kulturtag ",
  title_fr: "",
  title_en: "",
  note: "",
  location: "Gemeindesaal",
  starts_at: "2027-02-13T10:00",
  ends_at: "2027-02-13T12:00",
  needed: "4",
  event_id: "",
  cancelled: false,
};

describe("parseTask", () => {
  it("reads a task, the times in Kaiserslautern", () => {
    expect(parseTask(values)).toEqual({
      ok: true,
      task: {
        title_de: "Aufbau Kulturtag",
        title_fr: null,
        title_en: null,
        note: null,
        location: "Gemeindesaal",
        starts_at: "2027-02-13T09:00:00.000Z",
        ends_at: "2027-02-13T11:00:00.000Z",
        needed: 4,
        event_id: null,
        cancelled: false,
      },
    });
  });

  it("needs a German title, an end after the start and a number of helpers", () => {
    expect(parseTask({ ...values, title_de: " ", ends_at: "2027-02-13T10:00", needed: "0" })).toEqual({
      ok: false,
      errors: { title_de: "required", ends_at: "endBeforeStart", needed: "needed" },
    });
  });

  it("refuses an activity that is no id", () => {
    expect(parseTask({ ...values, event_id: "x" })).toEqual({ ok: false, errors: { event_id: "choice" } });
  });
});

describe("parseHours", () => {
  it("accepts half hours with comma or point, empty as not recorded", () => {
    expect(parseHours("2,5")).toEqual({ ok: true, hours: 2.5 });
    expect(parseHours("3")).toEqual({ ok: true, hours: 3 });
    expect(parseHours("")).toEqual({ ok: true, hours: null });
  });

  it("refuses other values", () => {
    expect(parseHours("2.3")).toEqual({ ok: false });
    expect(parseHours("25")).toEqual({ ok: false });
    expect(parseHours("-1")).toEqual({ ok: false });
  });
});

describe("taskHours", () => {
  it("rounds the length of the task to the half hour", () => {
    expect(taskHours("2027-02-13T09:00:00Z", "2027-02-13T11:20:00Z")).toBe(2.5);
  });
});
