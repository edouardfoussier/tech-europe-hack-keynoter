import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type Browser, chromium, type Page } from "playwright";

export type CapturedRoute = {
  path: string;
  status: number;
  finalUrl: string;
  title: string;
  screenshot: string;
};

export type CapturedTokens = {
  background: string;
  foreground: string;
  primary: string | null;
  fontFamilyBody: string;
  fontFamilyHeading: string | null;
  borderRadiusPx: number;
  palette: string[];
};

export type CaptureBundle = {
  routes: CapturedRoute[];
  tokens: CapturedTokens;
  fonts: string[];
};

// Normalize any CSS color (rgb / rgba / lab / oklab / oklch / named / hex)
// into `#rrggbb[aa]`. Modern Chromium preserves color-space in
// `ctx.fillStyle`, so we paint a pixel and read its sRGB bytes back to
// canonicalize.
const normalizeColor = `
const _nCanvas = document.createElement("canvas");
_nCanvas.width = 1; _nCanvas.height = 1;
const _nCtx = _nCanvas.getContext("2d", { willReadFrequently: true });
function _normalize(input) {
  if (!input || !_nCtx) return null;
  _nCtx.clearRect(0, 0, 1, 1);
  try { _nCtx.fillStyle = input; } catch { return null; }
  _nCtx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = _nCtx.getImageData(0, 0, 1, 1).data;
  if (a === 0) return null;
  const hx = (n) => n.toString(16).padStart(2, "0");
  const base = "#" + hx(r) + hx(g) + hx(b);
  if (a === 255) return base;
  return base + hx(a);
}
`;

const extractTokens = async (page: Page): Promise<CapturedTokens> => {
  return (await page.evaluate(`(() => {
    ${normalizeColor}

    const body = document.body;
    const bodyStyle = getComputedStyle(body);
    const html = document.documentElement;
    const htmlStyle = getComputedStyle(html);

    const heading = document.querySelector("h1, h2");
    const headingFont = heading
      ? getComputedStyle(heading).fontFamily
      : null;

    const samples = document.querySelectorAll(
      "h1, h2, h3, p, button, a, [class*='bg-'], [style*='background']",
    );
    const colorCount = new Map();
    samples.forEach((el) => {
      const s = getComputedStyle(el);
      for (const raw of [s.color, s.backgroundColor, s.borderColor]) {
        const c = _normalize(raw);
        if (!c) continue;
        if (c === "#00000000" || c === "#000000") continue;
        colorCount.set(c, (colorCount.get(c) || 0) + 1);
      }
    });
    const palette = [...colorCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([c]) => c);

    const bg = _normalize(bodyStyle.backgroundColor || htmlStyle.backgroundColor) || "#000000";
    const fg = _normalize(bodyStyle.color) || "#ffffff";
    const isGray = (hex) => {
      const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/);
      if (!m) return true;
      const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
      return Math.abs(r - g) < 16 && Math.abs(g - b) < 16 && Math.abs(r - b) < 16;
    };
    const primary = palette.find((c) => c !== bg && c !== fg && !isGray(c)) || null;

    const rounded = document.querySelector(
      "button, [class*='rounded'], [class*='radius']",
    );
    const radiusRaw = rounded ? getComputedStyle(rounded).borderRadius : "0px";
    const radiusPx = parseFloat(radiusRaw) || 0;

    return {
      background: bg,
      foreground: fg,
      primary,
      fontFamilyBody: bodyStyle.fontFamily,
      fontFamilyHeading: headingFont,
      borderRadiusPx: radiusPx,
      palette,
    };
  })()`)) as CapturedTokens;
};

const extractFonts = async (page: Page): Promise<string[]> => {
  return (await page.evaluate(`(() => {
    const urls = new Set();
    document.querySelectorAll("link[rel='preload'][as='font']").forEach((l) => {
      const href = l.href;
      if (href) urls.add(href);
    });
    document.querySelectorAll("link[rel='stylesheet']").forEach((l) => {
      const href = l.href;
      if (href) urls.add(href);
    });
    return [...urls];
  })()`)) as string[];
};

const slugify = (path: string): string =>
  path === "/"
    ? "root"
    : path.replace(/\W+/g, "_").replace(/^_|_$/g, "") || "root";

export const captureBundle = async (params: {
  baseUrl: string;
  routes: string[];
  outDir: string;
  perRouteTimeoutMs?: number;
}): Promise<CaptureBundle> => {
  const { baseUrl, routes, outDir, perRouteTimeoutMs = 15_000 } = params;
  await mkdir(join(outDir, "routes"), { recursive: true });

  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({
      headless: true,
      // Reuse the system chromium binary already installed for Remotion in
      // production so we don't ship Playwright's own ~92MB build.
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
    });
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();

    const captured: CapturedRoute[] = [];
    let tokens: CapturedTokens | null = null;
    let fonts: string[] = [];

    for (const path of routes) {
      const url = baseUrl + path;
      let response: { status: () => number; url: () => string } | null = null;
      try {
        response = await page.goto(url, {
          waitUntil: "networkidle",
          timeout: perRouteTimeoutMs,
        });
      } catch {
        try {
          response = await page.goto(url, {
            waitUntil: "domcontentloaded",
            timeout: perRouteTimeoutMs,
          });
        } catch {
          continue;
        }
      }

      const slug = slugify(path);
      const shotPath = join("routes", `${slug}.png`);
      try {
        await page.screenshot({
          path: join(outDir, shotPath),
          fullPage: true,
        });
      } catch {
        continue;
      }

      const title = await page.title().catch(() => "");
      captured.push({
        path,
        status: response?.status() ?? 0,
        finalUrl: response?.url() ?? url,
        title,
        screenshot: shotPath,
      });

      if (!tokens && (response?.status() ?? 0) < 400) {
        tokens = await extractTokens(page);
        fonts = await extractFonts(page);
      }
    }

    return {
      routes: captured,
      tokens: tokens ?? {
        background: "#000000",
        foreground: "#ffffff",
        primary: null,
        fontFamilyBody: "sans-serif",
        fontFamilyHeading: null,
        borderRadiusPx: 0,
        palette: [],
      },
      fonts,
    };
  } finally {
    if (browser) await browser.close();
  }
};

export const writeBundle = async (
  outDir: string,
  bundle: CaptureBundle,
): Promise<void> => {
  await writeFile(
    join(outDir, "manifest.json"),
    JSON.stringify(bundle, null, 2),
    "utf-8",
  );
};
