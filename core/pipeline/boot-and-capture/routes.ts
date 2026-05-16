import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import type { Framework } from "./detect";

const PAGE_FILES = ["page.tsx", "page.ts", "page.jsx", "page.js"];

const walk = async (root: string): Promise<string[]> => {
  const out: string[] = [];
  const stack: string[] = [root];
  while (stack.length > 0) {
    const dir = stack.pop() as string;
    let entries: string[] = [];
    try {
      entries = await readdir(dir);
    } catch {
      continue;
    }
    for (const name of entries) {
      if (name.startsWith(".") || name === "node_modules") continue;
      const full = join(dir, name);
      let isDir = false;
      try {
        isDir = (await stat(full)).isDirectory();
      } catch {
        continue;
      }
      if (isDir) stack.push(full);
      else out.push(full);
    }
  }
  return out;
};

// Pick a concrete sample for a dynamic segment.
// Common patterns:
//   [locale]     → "en"
//   [...slug]    → skip (catch-all)
//   [[...x]]     → "" (optional catch-all)
//   [id]         → "1"
const fillSegment = (seg: string): string | null => {
  if (!seg.startsWith("[")) return seg;
  const inner = seg.replace(/^\[+|\]+$/g, "");
  if (inner.startsWith("...")) return null; // skip catch-all
  if (inner === "locale" || inner === "lang") return "en";
  return "1";
};

const nextAppRoutes = async (repoPath: string): Promise<string[]> => {
  const candidates = [join(repoPath, "app"), join(repoPath, "src", "app")];
  const routes = new Set<string>(["/"]);
  for (const root of candidates) {
    let files: string[] = [];
    try {
      files = await walk(root);
    } catch {
      continue;
    }
    for (const f of files) {
      const base = f.split("/").pop() ?? "";
      if (!PAGE_FILES.includes(base)) continue;
      const rel = relative(root, f).split("/").slice(0, -1);
      // Skip API/route groups handled implicitly.
      if (rel.some((seg) => seg.startsWith("("))) {
        // route group: just strip the group segment
      }
      const segments: string[] = [];
      let ok = true;
      for (const seg of rel) {
        if (seg.startsWith("(") && seg.endsWith(")")) continue; // group
        const filled = fillSegment(seg);
        if (filled === null) {
          ok = false;
          break;
        }
        segments.push(filled);
      }
      if (!ok) continue;
      const path = `/${segments.join("/")}`.replace(/\/+/g, "/");
      routes.add(path === "" ? "/" : path);
    }
  }
  return [...routes];
};

const nextPagesRoutes = async (repoPath: string): Promise<string[]> => {
  const candidates = [join(repoPath, "pages"), join(repoPath, "src", "pages")];
  const routes = new Set<string>(["/"]);
  for (const root of candidates) {
    let files: string[] = [];
    try {
      files = await walk(root);
    } catch {
      continue;
    }
    for (const f of files) {
      const rel = relative(root, f);
      if (rel.startsWith("api/") || rel.startsWith("api\\")) continue;
      const noExt = rel.replace(/\.(t|j)sx?$/, "");
      if (noExt === "index" || noExt === "_app" || noExt === "_document")
        continue;
      const segments = noExt.split("/").map((seg) => {
        if (seg === "index") return "";
        return fillSegment(seg) ?? "";
      });
      if (segments.includes("")) {
        // Possible catch-all encountered → fall back to just adding the prefix.
      }
      const cleaned = segments.filter(Boolean);
      const path = `/${cleaned.join("/")}`;
      routes.add(path);
    }
  }
  return [...routes];
};

export const discoverRoutes = async (
  repoPath: string,
  framework: Framework,
): Promise<string[]> => {
  if (framework === "next-app") return nextAppRoutes(repoPath);
  if (framework === "next-pages") return nextPagesRoutes(repoPath);
  // Vite / CRA / SvelteKit / Astro / Nuxt → root only for the spike.
  // Each framework's routing convention can be wired incrementally.
  return ["/"];
};

// Cap how many routes we try, prioritizing shorter (more "landing"-y) paths.
export const prioritize = (routes: string[], max = 6): string[] => {
  return [...new Set(routes)]
    .sort((a, b) => {
      if (a === "/") return -1;
      if (b === "/") return 1;
      return a.length - b.length;
    })
    .slice(0, max);
};
