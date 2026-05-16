import { fal } from "@fal-ai/client";

let configured = false;

export function configureFal() {
  if (configured) return;
  const key = process.env.FAL_KEY;
  if (!key) {
    throw new Error(
      "FAL_KEY missing. Set it in .env.local (get it at https://fal.ai/dashboard/keys)",
    );
  }
  fal.config({ credentials: key });
  configured = true;
}

export { fal };
