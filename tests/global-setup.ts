import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { TEST_DB_URL } from "./helpers";

// Antes de toda la corrida: recrea el esquema en una base de prueba limpia.
// Borramos el archivo y hacemos `db push` normal (sin --force-reset), para no
// usar flags destructivos.
export default function setup() {
  const dbFile = path.join(process.cwd(), "prisma", "test.db");
  for (const f of [dbFile, `${dbFile}-journal`]) {
    if (existsSync(f)) rmSync(f);
  }
  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    stdio: "ignore",
  });
}
