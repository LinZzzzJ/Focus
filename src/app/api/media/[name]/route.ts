import { readFile } from "node:fs/promises";
import { join } from "node:path";
export const dynamic = "force-dynamic";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const dir = process.env.SIGNAL_DIR;
  if (
    !dir ||
    !/^(?:(?:photo-\d{1,3}|[a-f0-9]{24})\.webp|repo-[a-z0-9-]{1,80}\.(?:webp|txt))$/.test(
      name,
    )
  )
    return new Response(null, { status: 404 });
  try {
    const data = await readFile(join(dir, "media", name));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": name.endsWith(".txt")
          ? "text/plain; charset=utf-8"
          : "image/webp",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=86400",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
