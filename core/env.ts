import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  AUTH_SECRET: z.string().optional(),
  AI_GATEWAY_API_KEY: z.string().optional(),
});

export const env = schema.parse(process.env);
