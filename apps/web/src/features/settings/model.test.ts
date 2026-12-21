import { describe, expect, it } from "vite-plus/test";
import { serverAddress, splitWhen } from "./model.ts";

describe("settings model", () => {
  it("gives the origin as the server address", () => {
    expect(serverAddress("https://apollon.example")).toBe("https://apollon.example/");
    expect(serverAddress("https://apollon.example/")).toBe("https://apollon.example/");
  });

  it("splits a datetime-local value, empty meaning now", () => {
    expect(splitWhen("")).toEqual({ when: "now", date: "", time: "" });
    expect(splitWhen("2026-12-21T14:30")).toEqual({
      when: "other",
      date: "2026-12-21",
      time: "14:30",
    });
    expect(splitWhen("2026-12-21T14:30:15")).toEqual({
      when: "other",
      date: "2026-12-21",
      time: "14:30",
    });
  });
});
