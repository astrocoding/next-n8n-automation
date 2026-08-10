import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 characters"),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  AUTH_ACCESS_TTL_SECONDS: z.coerce.number().default(900), // 15 mins
  AUTH_REFRESH_TTL_SECONDS: z.coerce.number().default(2592000), // 30 days
  AUTH_REMEMBER_REFRESH_TTL_SECONDS: z.coerce.number().default(7776000), // 90 days
  AUTH_REFRESH_GRACE_SECONDS: z.coerce.number().default(30), // 30 seconds race grace
  N8N_WEBHOOK_URL: z.string().default("http://localhost:5678/webhook/marketplace-script-automation"),
  N8N_WEBHOOK_SECRET: z.string().default("password123"),
  N8N_REQUEST_TIMEOUT_SECONDS: z.coerce.number().default(300),
});

export type Env = z.infer<typeof envSchema>;

function getEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error("Invalid environment variables:", result.error.flatten().fieldErrors);
    throw new Error("Invalid environment variables");
  }
  return result.data;
}

export const env = getEnv();
