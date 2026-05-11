import { describe, expect, it } from "vitest";
import {
  DEFAULT_USERS_PASSWORD_ENV,
  getDefaultUsersPassword,
  USERS_TO_CREATE,
} from "../server/defaultUsers";

const ORIGINAL_ENV = { ...process.env };

function resetEnv() {
  process.env = { ...ORIGINAL_ENV };
}

describe("default team user seed configuration", () => {
  it("keeps the intentional usernames and emails", () => {
    expect(
      USERS_TO_CREATE.map(({ username, email }) => ({ username, email })),
    ).toEqual([
      { username: "jmlampkinjr", email: "jimmy.lampkin@ravdevtech.com" },
      { username: "admin787", email: "bts@ravdevtech.com" },
      { username: "admin187", email: "admin187@ravdevtech.com" },
    ]);
  });

  it("reads the seed password from the environment", () => {
    resetEnv();
    process.env[DEFAULT_USERS_PASSWORD_ENV] = "  use-a-secret-from-your-vault  ";

    expect(getDefaultUsersPassword()).toBe("use-a-secret-from-your-vault");
  });

  it("returns undefined when the seed password is unset or blank", () => {
    resetEnv();
    delete process.env[DEFAULT_USERS_PASSWORD_ENV];
    expect(getDefaultUsersPassword()).toBeUndefined();

    process.env[DEFAULT_USERS_PASSWORD_ENV] = "   ";
    expect(getDefaultUsersPassword()).toBeUndefined();
  });
});
