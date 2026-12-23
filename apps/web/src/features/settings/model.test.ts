import { describe, expect, it } from "vite-plus/test";
import { statementText } from "../../ui/kit/statement.ts";
import { serverAddress, settingsStatement, splitWhen } from "./model.ts";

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

  it("opens with how long the account has been here and its listens", () => {
    const text = statementText(settingsStatement({ createdAt: 1_614_729_600, listenCount: 1204 }));
    expect(text.replace(/[\u202f\u00a0]/g, " ")).toBe(
      "Membre depuis le 3 mars 2021, 1 204 écoutes plus tard.",
    );
  });
});
