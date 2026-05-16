import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export type JobStatus =
  | "queued"
  | "cloning"
  | "analyzing"
  | "rendering"
  | "done"
  | "failed";

export type JobError = {
  stage: string;
  message: string;
};

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  repoOwner: text("repo_owner").notNull(),
  repoName: text("repo_name").notNull(),
  repoUrl: text("repo_url").notNull(),

  status: text("status").$type<JobStatus>().notNull().default("queued"),
  progressMessage: text("progress_message"),

  storyboard: jsonb("storyboard").$type<unknown>(),
  videoPath: text("video_path"),

  // Codex thread id captured after a successful analyze. Future jobs for
  // the same repo resume this thread to skip the file-walking phase.
  codexThreadId: text("codex_thread_id"),

  error: jsonb("error").$type<JobError | null>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
