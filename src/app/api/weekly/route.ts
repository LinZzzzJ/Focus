import { snapshot } from "@/lib/snapshot";
import { NextRequest, NextResponse } from "next/server";
import { DEMO_BRIEFINGS, DEMO_PROJECTS, DEMO_WEEK } from "@/lib/demo-data";
import { ensureSchema, getPool } from "@/lib/db";
import type { Briefing, Project } from "@/lib/types";
import { previousWeekStart } from "@/lib/week";

export const dynamic = "force-dynamic";

function nonNegativeInt(value: string | null) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function sqlDate(value: Date | string) {
  if (!(value instanceof Date)) return String(value).slice(0, 10);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function projectFromRow(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    owner: String(row.owner),
    name: String(row.name),
    description: String(row.description ?? ""),
    language: String(row.language ?? "Unknown"),
    domain: String(row.domain ?? "other"),
    totalStars: Number(row.total_stars ?? 0),
    weeklyStars: Number(row.weekly_stars ?? 0),
    url: String(row.url),
    topics: (row.topics as string[] | null) ?? [],
    week: sqlDate(row.week_start as Date | string),
  };
}

function briefingFromRow(row: Record<string, unknown>): Briefing {
  return {
    id: String(row.id),
    title: String(row.title),
    summary: String(row.summary),
    topic: String(row.topic),
    source: String(row.source),
    sourceUrl: String(row.source_url),
    imageUrl: row.image_url ? String(row.image_url) : null,
    publishedAt: row.published_at
      ? new Date(String(row.published_at)).toISOString()
      : null,
    week: sqlDate(row.week_start as Date | string),
  };
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const requestedWeek = params.get("week");
  if (process.env.SIGNAL_DIR) {
    const dir = process.env.SIGNAL_DIR;
    const id = requestedWeek || "live";
    if (!/^(live|\d{4}-\d\d-\d\d)$/.test(id))
      return NextResponse.json({}, { status: 400 });
    try {
      const load = async (name: string) =>
        JSON.parse((await snapshot(dir + "/" + name + ".json")).toString("utf8"));
      const live = await load("live");
      if (id !== "live" && !live.weeks.includes(id)) return NextResponse.json({}, {status:404});
      const data = id === "live" ? live : await load(id);
      // A published issue keeps the same weekly discovery even when ranks move.
      const latest = live.weeks?.[0];
      const issue = id === "live" && /^\d{4}-\d{2}-\d{2}$/.test(latest)
        ? await load(latest).catch(() => data)
        : data;
      const discovery = issue.projects?.[6] ?? issue.projects?.[0];
      const q = (params.get("q") || "").trim().toLowerCase();
      const lang = params.get("language"),
        domain = params.get("domain");
      const projects = data.projects.filter(
        (p: Project) =>
          (!lang || p.language === lang) &&
          (!domain || p.domain === domain) &&
          p.totalStars >= nonNegativeInt(params.get("minStars")) &&
          (p.id + " " + p.description + " " + p.language)
            .toLowerCase()
            .includes(q),
      );
      const briefings = data.briefings.filter(
        (b: Briefing) =>
          (!domain || b.topic === domain) &&
          (b.title + " " + b.summary + " " + b.source)
            .toLowerCase()
            .includes(q),
      );
      return NextResponse.json(
        {
          ...data,
          discovery,
          projects,
          briefings,
          weeks: live.weeks,
          languages: [
            ...new Set(data.projects.map((x: Project) => x.language)),
          ],
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch {
      return NextResponse.json(
        { error: "本期暂不可用" },
        { status: id === "live" ? 503 : 404 },
      );
    }
  }
  const db = getPool();
  if (!db) {
    const week = requestedWeek ?? DEMO_WEEK;
    const q = (params.get("q") ?? "").trim().toLocaleLowerCase("zh-CN");
    const language = params.get("language") ?? "";
    const domain = params.get("domain") ?? "";
    const minStars = nonNegativeInt(params.get("minStars"));
    const projects = DEMO_PROJECTS.filter(
      (project) =>
        (project.language.toLowerCase() === language.toLowerCase() ||
          !language) &&
        (project.domain === domain || !domain) &&
        project.totalStars >= minStars &&
        (!q ||
          `${project.owner} ${project.name} ${project.description} ${project.topics.join(" ")}`
            .toLocaleLowerCase("zh-CN")
            .includes(q)),
    );
    const briefings = DEMO_BRIEFINGS.filter(
      (briefing) =>
        (!domain || briefing.topic === domain) &&
        (!q ||
          `${briefing.title} ${briefing.summary}`
            .toLocaleLowerCase("zh-CN")
            .includes(q)),
    );
    return NextResponse.json({
      week,
      projects,
      briefings,
      languages: [
        ...new Set(DEMO_PROJECTS.map((project) => project.language)),
      ].sort(),
      weeks: [DEMO_WEEK],
      updatedAt: "2026-11-02T01:00:00.000Z",
      demo: true,
    });
  }

  try {
    await ensureSchema();
    const latestWeek = (
      await db.query(
        "SELECT week_start FROM weekly_runs WHERE status = 'published' ORDER BY week_start DESC LIMIT 1",
      )
    ).rows[0]?.week_start;
    const week =
      requestedWeek ?? (latestWeek ? sqlDate(latestWeek) : previousWeekStart());
    const [
      projectResult,
      briefingResult,
      weeksResult,
      languagesResult,
      runResult,
    ] = await Promise.all([
      db.query(
        `SELECT * FROM projects WHERE week_start = $1
        AND ($2 = '' OR lower(language) = lower($2))
        AND ($3 = '' OR domain = $3)
        AND total_stars >= $4
        AND ($5 = '' OR lower(owner || ' ' || name || ' ' || description || ' ' || array_to_string(ARRAY(SELECT jsonb_array_elements_text(topics)), ' ')) LIKE '%' || lower($5) || '%')
        ORDER BY weekly_stars DESC, total_stars DESC LIMIT 200`,
        [
          week,
          params.get("language") ?? "",
          params.get("domain") ?? "",
          nonNegativeInt(params.get("minStars")),
          params.get("q") ?? "",
        ],
      ),
      db.query(
        `SELECT * FROM briefings WHERE week_start = $1
        AND ($2 = '' OR topic = $2)
        AND ($3 = '' OR lower(title || ' ' || summary) LIKE '%' || lower($3) || '%')
        ORDER BY published_at DESC NULLS LAST LIMIT 100`,
        [week, params.get("domain") ?? "", params.get("q") ?? ""],
      ),
      db.query(
        "SELECT week_start FROM weekly_runs WHERE status = 'published' ORDER BY week_start DESC LIMIT 60",
      ),
      db.query(
        "SELECT DISTINCT language FROM projects WHERE week_start = $1 ORDER BY language",
        [week],
      ),
      db.query(
        "SELECT published_at FROM weekly_runs WHERE week_start = $1 AND status = 'published'",
        [week],
      ),
    ]);
    return NextResponse.json({
      week,
      projects: projectResult.rows.map(projectFromRow),
      briefings: briefingResult.rows.map(briefingFromRow),
      languages: languagesResult.rows.map((row) => row.language),
      weeks: weeksResult.rows.map((row) => sqlDate(row.week_start)),
      updatedAt: runResult.rows[0]?.published_at?.toISOString?.() ?? null,
      demo: false,
    });
  } catch {
    console.error("weekly query failed");
    return NextResponse.json(
      { error: "暂时无法读取周报数据" },
      { status: 503 },
    );
  }
}
