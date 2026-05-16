import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DrizzleDB = ReturnType<typeof drizzle<typeof schema>>;

let cached: DrizzleDB | null = null;

const init = (): DrizzleDB => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const queryClient = postgres(url, { max: 10 });
  return drizzle(queryClient, { schema });
};

export const db = new Proxy({} as DrizzleDB, {
  get(_target, prop, receiver) {
    cached ??= init();
    return Reflect.get(cached, prop, receiver);
  },
});

export type DB = DrizzleDB;
