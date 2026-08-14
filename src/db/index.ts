import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Next.js dev mode re-evaluates modules on every hot reload, which would open a
 * new pool each time and exhaust Postgres connections. Cache the client on
 * globalThis so reloads reuse one pool.
 */
const globalForDb = globalThis as unknown as {
  recikeepDb?: ReturnType<typeof drizzle<typeof schema>>;
};

function connect() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. On Replit, create a database from the Database " +
        "pane; locally, copy .env.example to .env and point it at a Postgres instance.",
    );
  }

  // Autoscale instances are small and short-lived; a wide pool buys nothing.
  const client = postgres(connectionString, { max: 5 });
  return drizzle(client, { schema });
}

/**
 * Connects on first query rather than at import time.
 *
 * `next build` imports every route module to collect page data, so throwing in
 * module scope would make the production build require a live DATABASE_URL —
 * which it has no reason to need.
 */
export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, property, receiver) {
    globalForDb.recikeepDb ??= connect();
    return Reflect.get(globalForDb.recikeepDb, property, receiver);
  },
});

export { schema };
