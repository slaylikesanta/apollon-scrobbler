import { expect, test } from "vite-plus/test";
import { statementText } from "../../ui/kit/statement.ts";
import { daysSince, obsessionStatement } from "./model.ts";

const plain = (s: string) => statementText(s).replace(/[\u202f\u00a0]/g, " ");
const o = { track: "honeybee", artist: "Olivia Rodrigo", since: 1_000_000 };

test("the opening names the obsession, its artist and how long it has lasted", () => {
  const sentence = obsessionStatement(o, 1_000_000 + 18 * 86_400 + 5);
  expect(plain(sentence)).toBe(
    "Ton obsession du moment : honeybee, par Olivia Rodrigo, depuis 18 jours.",
  );
  expect(sentence).toContain("titre=honeybee");
});

test("no duration without a start; a first day counts as one", () => {
  expect(plain(obsessionStatement({ ...o, since: null }))).toBe(
    "Ton obsession du moment : honeybee, par Olivia Rodrigo.",
  );
  expect(daysSince(1_000_000, 1_000_100)).toBe(1);
});
