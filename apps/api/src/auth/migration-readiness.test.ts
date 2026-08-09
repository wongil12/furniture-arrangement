import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { inspectTf04MigrationReadiness } from "./postgres.js";

describe("TF-04 approved migration consumer readiness", () => {
  it("records the exact out-of-scope schema/grant gap instead of claiming a PostgreSQL PASS", async () => {
    const migrationDirectory = fileURLToPath(new URL("../../../../infra/migrations/", import.meta.url));
    const sql = `${await readFile(`${migrationDirectory}0001_tf02_schema.sql`, "utf8")}\n${await readFile(`${migrationDirectory}0002_tf02_guards.sql`, "utf8")}`;
    expect(inspectTf04MigrationReadiness(sql)).toEqual({
      missingTables: ["auth_sessions", "oidc_login_transactions", "internal_role_grants"],
      missingApplicationUpdateGrants: ["feedback", "reports"],
      ready: false,
    });
  });

  it("confirms the Reviewer-approved TASK-015 migration closes the static adapter contract", async () => {
    const migrationDirectory = fileURLToPath(new URL("../../../../infra/migrations/", import.meta.url));
    const sql = await Promise.all(["0001_tf02_schema.sql", "0002_tf02_guards.sql", "0003_tf02b_auth_schema_grants.sql"].map((file) => readFile(`${migrationDirectory}${file}`, "utf8")));
    expect(inspectTf04MigrationReadiness(sql.join("\n"))).toEqual({ missingTables: [], missingApplicationUpdateGrants: [], ready: true });
  });
});
