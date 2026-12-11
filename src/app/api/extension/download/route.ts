import { readFile } from "node:fs/promises";
import path from "node:path";
import { siteUrl } from "@/lib/site";
import { zip } from "@/lib/zip";

export const runtime = "nodejs";

const FILES = [
  "manifest.json",
  "config.js",
  "match.js",
  "fill.js",
  "popup.html",
  "popup.js",
  "README.md",
  "_locales/en/messages.json",
  "_locales/ru/messages.json",
  "_locales/uz/messages.json",
];

/** The extension as a .zip, with this site's address written into config.js. */
export async function GET() {
  const dir = path.join(process.cwd(), "extension");
  const files = await Promise.all(
    FILES.map(async (name) => {
      let data = await readFile(path.join(dir, name));
      if (name === "config.js") data = Buffer.from(data.toString("utf8").replace("__SITE_URL__", siteUrl()));
      return { name: `gochance-extension/${name}`, data: new Uint8Array(data) };
    }),
  );
  return new Response(Buffer.from(zip(files)), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="gochance-extension.zip"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
