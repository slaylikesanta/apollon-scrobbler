import { expect, test } from "vite-plus/test";
import { statementParts, statementText, strong } from "./statement.ts";

test("a statement is cut into grey words and marked figures, links kept", () => {
  const sentence = `Tu as écouté ${strong("12 minutes")} de ${strong("JUL", "/explorer?artiste=JUL")}.`;
  expect(statementParts(sentence)).toEqual([
    { text: "Tu as écouté ", strong: false },
    { text: "12 minutes", strong: true },
    { text: " de ", strong: false },
    { text: "JUL", strong: true, href: "/explorer?artiste=JUL" },
    { text: ".", strong: false },
  ]);
  expect(statementText(sentence)).toBe("Tu as écouté 12 minutes de JUL.");
});

test("a sentence without marks is one plain part; an empty one has none", () => {
  expect(statementParts("Rien sur cette période.")).toEqual([
    { text: "Rien sur cette période.", strong: false },
  ]);
  expect(statementParts("")).toEqual([]);
});
