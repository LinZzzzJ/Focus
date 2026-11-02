import { NextRequest, NextResponse } from "next/server";
import { collectBriefings, collectTrending } from "@/lib/collect";
import { ensureSchema, getPool } from "@/lib/db";
import { previousWeekStart } from "@/lib/week";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getPool();
  if (!db) return NextResponse.json({ error: "DATABASE_URL is required for publishing" }, { status: 503 });
  if (!process.env.DEEPSEEK_API_KEY) return NextResponse.json({ error: "DEEPSEEK_API_KEY is required for publishing" }, { status: 503 });

  await ensureSchema();
  const week = previousWeekStart();
  const claimed = await db.query(
    `INSERT INTO weekly_runs (week_start, status) VALUES ($1, 'running')
     ON CONFLICT (week_start) DO UPDATE SET status = 'running', started_at = now(), error = NULL
     WHERE weekly_runs.status <> 'published'
       AND (weekly_runs.status <> 'running' OR weekly_runs.started_at < now() - interval '30 minutes')
     RETURNING week_start`, [week],
  );
  if (!claimed.rowCount) {
    const current = await db.query("SELECT status FROM weekly_runs WHERE week_start = $1", [week]);
    return NextResponse.json({ status: current.rows[0]?.status === "published" ? "already_published" : "already_running", week }, { status: 200 });
  }

  try {
    const languages = (process.env.TRENDING_LANGUAGES || "python,c++,typescript,rust,go,java")
      .split(",").map((language) => language.trim()).filter(Boolean);
    const batches = await Promise.all([
      collectTrending(null, week),
      ...languages.map((language) => collectTrending(language, week)),
    ]);
    const projects = [...new Map(batches.flat().map((project) => [project.id, project])).values()];
    if (!projects.length) throw new Error("GitHub Trending returned no projects");
    const briefings = await collectBriefings(week);

    const client = await db.connect();
    try {
      await client.query("BEGIN");
      await client.query("DELETE FROM projects WHERE week_start = $1", [week]);
      await client.query("DELETE FROM briefings WHERE week_start = $1", [week]);
      for (const project of projects) {
        await client.query(
          `INSERT INTO projects (id, week_start, owner, name, description, language, domain, total_stars, weekly_stars, url, topics)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,
          [project.id, week, project.owner, project.name, project.description, project.language, project.domain, project.totalStars, project.weeklyStars, project.url, JSON.stringify(project.topics)],
        );
      }
      for (const briefing of briefings) {
        await client.query(
          `INSERT INTO briefings (id, week_start, title, summary, topic, source, source_url, image_url, published_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [briefing.id, week, briefing.title, briefing.summary, briefing.topic, briefing.source, briefing.sourceUrl, briefing.imageUrl ?? null, briefing.publishedAt],
        );
      }
      await client.query("UPDATE weekly_runs SET status = 'published', published_at = now() WHERE week_start = $1", [week]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    return NextResponse.json({ status: "published", week, projects: projects.length, briefings: briefings.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown update error";
    await db.query("UPDATE weekly_runs SET status = 'failed', error = $2 WHERE week_start = $1", [week, message.slice(0, 1000)]);
    console.error("weekly publish failed", error);
    return NextResponse.json({ error: "Weekly update failed", detail: message, week }, { status: 500 });
  }
}
