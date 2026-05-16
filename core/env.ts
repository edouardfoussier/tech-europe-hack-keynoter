import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().url(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  WORKSPACES_DIR: z.string().default("./workspaces"),
});

export const env = schema.parse(process.env);
