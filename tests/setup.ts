// Runs before every test file. Integration tests hit a real local Postgres
// (the docker-compose service) — never anything remote.
import { vi } from "vitest";

const TEST_DB = "postgresql://pomodash:pomodash@localhost:5441/pomodash_test";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? TEST_DB;
process.env.NEXTAUTH_URL = "http://localhost:3000";
process.env.NEXTAUTH_SECRET = "test-secret-test-secret-test-secret-123";
process.env.GOOGLE_CLIENT_ID = "test";
process.env.GOOGLE_CLIENT_SECRET = "test";

const host = new URL(process.env.DATABASE_URL).hostname;
if (!["localhost", "127.0.0.1"].includes(host)) {
  throw new Error(`Refusing to run tests against non-local database host: ${host}`);
}

type G = typeof globalThis & { __testUserId?: string | null; __testTz?: string };

vi.mock("@/lib/auth", () => ({
  auth: async () => {
    const id = (globalThis as G).__testUserId;
    return id ? { user: { id } } : null;
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const tz = (globalThis as G).__testTz;
      return name === "tz" && tz ? { value: tz } : undefined;
    },
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => {},
  revalidateTag: () => {},
  unstable_cache: <T extends (...a: never[]) => unknown>(fn: T) => fn,
}));
