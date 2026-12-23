import { expect, test } from "vite-plus/test";
import { statementText } from "../../ui/kit/statement.ts";
import { lostStatement } from "./model.ts";

const plain = (s: string) => statementText(s).replace(/[\u202f\u00a0]/g, " ");

test("the opening counts the artists left and says since when", () => {
  expect(plain(lostStatement(88, 2))).toBe(
    "88 artistes que tu n'écoutes plus depuis plus de 2 ans.",
  );
  expect(plain(lostStatement(1, 2))).toBe("1 artiste que tu n'écoutes plus depuis plus de 2 ans.");
});
