import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { type NextRequest, NextResponse } from "next/server";
import { KeynotePromoPropsSchema } from "@/remotion/schema";

export const runtime = "nodejs";
export const maxDuration = 300;

// Lazy import @remotion/bundler + @remotion/renderer to avoid loading them at
// module evaluation time (they pull in puppeteer + chromium tooling).
async function loadRemotionServer() {
  const [bundlerMod, rendererMod] = await Promise.all([
    import("@remotion/bundler"),
    import("@remotion/renderer"),
  ]);
  return { bundler: bundlerMod, renderer: rendererMod };
}

// Cache the Remotion bundle across requests (process lifetime). First render
// is slow (~30s for the bundle), subsequent ones are fast.
let bundleLocation: string | null = null;

async function ensureBundle(): Promise<string> {
  if (bundleLocation) return bundleLocation;
  const { bundler } = await loadRemotionServer();
  const entryPoint = path.resolve(process.cwd(), "remotion/index.ts");
  bundleLocation = await bundler.bundle({
    entryPoint,
    webpackOverride: (config) => config,
  });
  return bundleLocation;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = KeynotePromoPropsSchema.safeParse(body.inputProps);
    if (!parsed.success) {
      return NextResponse.json(
        { error: `Invalid inputProps: ${parsed.error.message}` },
        { status: 400 },
      );
    }
    const inputProps = parsed.data;

    // Object URLs (blob:) work in Player but NOT in headless Chrome rendering
    // (they're scope-local). file:// URLs aren't reachable either. Data URLs are fine.
    const candidateUrls = [
      inputProps.silentVideoUrl,
      inputProps.narrationAudioUrl,
      inputProps.lipsyncVideoUrl,
    ].filter((u): u is string => typeof u === "string");
    const blobOnly = candidateUrls.find(
      (u) => u.startsWith("blob:") || u.startsWith("file:"),
    );
    if (blobOnly) {
      return NextResponse.json(
        {
          error: `Render cannot resolve blob:/file: URL: ${blobOnly}. Upload to a reachable HTTP URL first.`,
        },
        { status: 422 },
      );
    }

    const { renderer } = await loadRemotionServer();
    const serveUrl = await ensureBundle();

    const composition = await renderer.selectComposition({
      serveUrl,
      id: "KeynotePromo",
      inputProps,
      timeoutInMilliseconds: 120000,
    });

    const outDir = path.resolve(process.cwd(), "public", "renders");
    if (!existsSync(outDir)) await mkdir(outDir, { recursive: true });
    const filename = `keynoter-${Date.now()}.mp4`;
    const outputLocation = path.join(outDir, filename);

    await renderer.renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      outputLocation,
      inputProps,
      timeoutInMilliseconds: 120000,
    });

    return NextResponse.json({
      videoUrl: `/renders/${filename}`,
      durationInFrames: composition.durationInFrames,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[render]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
