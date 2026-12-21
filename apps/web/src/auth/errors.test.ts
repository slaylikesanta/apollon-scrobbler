import { describe, expect, test } from "vite-plus/test";
import { describeAuthError } from "./errors.ts";

describe("describeAuthError", () => {
  test("a wrong password is said under the password field", () => {
    expect(describeAuthError({ code: "INVALID_EMAIL_OR_PASSWORD", status: 401 })).toEqual({
      message: "E-mail ou mot de passe incorrect.",
      field: "password",
    });
  });

  test("an origin refusal is not blamed on the password", () => {
    const failure = describeAuthError({ message: "Invalid origin", status: 403 });
    expect(failure.field).toBeUndefined();
    expect(failure.message).toMatch(/pas ton mot de passe/);
  });

  test("too many tries, unknown codes and no error at all", () => {
    expect(describeAuthError({ status: 429 }).message).toMatch(/Trop d'essais/);
    expect(describeAuthError({ code: "SOMETHING", message: "Raw" }).message).toBe("Raw");
    expect(describeAuthError(null).message).toBe("Quelque chose n'a pas marché. Réessaie.");
  });
});
