import { parse, type DefaultTreeAdapterMap } from "parse5";
import { createHash } from "node:crypto";
import { TOPICS, type Briefing, type Project } from "@/lib/types";

const topicSearches = [
  { id: "ai", label: "人工智能" },
  { id: "robotics", label: "机器人" },
  { id: "embodied-ai", label: "具身智能" },
  { id: "semiconductors", label: "半导体" },
  { id: "consumer-electronics", label: "消费电子" },
  { id: "materials", label: "材料" },
];

const keywords: Record<string, string[]> = {
  ai: [
    "artificial intelligence",
    "AI model",
    "machine learning",
    "large language model",
  ],
  robotics: ["robotics", "robot", "humanoid robot"],
  "embodied-ai": ["embodied AI", "robot foundation model", "physical AI"],
  semiconductors: ["semiconductor", "chip", "advanced packaging", "foundry"],
  "consumer-electronics": [
    "consumer electronics",
    "smartphone",
    "wearables",
    "edge AI device",
  ],
  materials: [
    "advanced materials",
    "battery materials",
    "semiconductor materials",
  ],
};

function categorize(text: string) {
  const value = text.toLowerCase();
  const rules: [string, RegExp][] = [
    [
      "embodied-ai",
      /embodied ai|physical ai|robot foundation|lerobot|robot manipulation/,
    ],
    ["robotics", /robot|ros2|ros |autonomous system|actuator/],
    ["semiconductors", /semiconductor|chip|cuda|fpga|asic|silicon|verilog/],
    [
      "consumer-electronics",
      /raspberry pi|arduino|wearable|smartphone|embedded|iot|firmware/,
    ],
    [
      "materials",
      /material science|battery material|polymer|chemistry|molecule|materials/,
    ],
    [
      "ai",
      /artificial intelligence|machine learning|deep learning|llm|language model|diffusion|neural|agent|inference|pytorch|tensorflow|generative ai/,
    ],
    ["data", /database|analytics|data pipeline|warehouse|parquet/],
    [
      "developer-tools",
      /developer tool|framework|editor|cli|sdk|workflow|testing/,
    ],
  ];
  return rules.find(([, pattern]) => pattern.test(value))?.[0] ?? "other";
}

function parseCount(value: string) {
  const normalized = value.replace(/,/g, "").trim().toLowerCase();
  const match = normalized.match(/([\d.]+)\s*([km])?/);
  if (!match) return 0;
  const amount = Number(match[1]);
  return Math.round(
    amount * (match[2] === "k" ? 1000 : match[2] === "m" ? 1_000_000 : 1),
  );
}

type Element = DefaultTreeAdapterMap["element"];
type Node = DefaultTreeAdapterMap["node"];
function* walk(root: Node) {
  const stack: Node[] = [root];
  while (stack.length) {
    const current = stack.pop()!;
    yield current;
    if ("childNodes" in current) {
      for (let i = current.childNodes.length - 1; i >= 0; i--)
        stack.push(current.childNodes[i]);
    }
  }
}
function attr(el: Element, name: string) {
  return el.attrs.find((a) => a.name === name)?.value ?? "";
}
function text(el?: Element) {
  if (!el) return "";
  const parts: string[] = [];
  for (const node of walk(el)) if ("value" in node) parts.push(node.value);
  return parts.join("").trim();
}
function hasClass(el: Element, name: string) {
  return attr(el, "class").split(/\s+/).includes(name);
}

export async function collectTrending(
  language: string | null,
  week: string,
): Promise<Project[]> {
  const url = new URL("https://github.com/trending");
  url.searchParams.set("since", "weekly");
  if (language) url.pathname = `/trending/${encodeURIComponent(language)}`;
  const response = await fetch(url, {
    headers: {
      "User-Agent": "SignalWeekly/1.0 (+https://github.com/trending)",
    },
    next: { revalidate: 0 },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error(`GitHub Trending returned ${response.status}`);
  const document = parse(await response.text());
  const projects: Project[] = [];
  for (const article of walk(document)) {
    if (
      !("tagName" in article) ||
      article.tagName !== "article" ||
      !hasClass(article, "Box-row")
    )
      continue;
    const row = Array.from(walk(article)).filter(
      (n): n is Element => "tagName" in n,
    );
    const heading = row.find((n) => n.tagName === "h2");
    if (!heading) continue;
    const link = Array.from(walk(heading)).find(
      (n): n is Element => "tagName" in n && n.tagName === "a",
    );
    const path =
      link &&
      attr(link, "href")
        .trim()
        .match(/^\/([\w.-]+)\/([\w.-]+)$/);
    if (!path) continue;
    const [, owner, name] = path;
    const description = text(row.find((n) => n.tagName === "p")).replace(
      /\s+/g,
      " ",
    );
    const languageText = text(
      row.find((n) => attr(n, "itemprop") === "programmingLanguage"),
    );
    const starsText = text(
      row.find((n) => attr(n, "href").endsWith("/stargazers")),
    );
    const weeklyText =
      text(article).match(/[\d,.]+\s*[km]?\s+stars?\s+this\s+week/i)?.[0] ??
      "0";
    const topics = row
      .filter((n) => n.tagName === "a" && hasClass(n, "topic-tag"))
      .map(text);
    projects.push({
      id: `${owner}/${name}`,
      owner,
      name,
      description,
      language: languageText || language || "Unknown",
      domain: categorize([name, description, ...topics].join(" ")),
      totalStars: parseCount(starsText),
      weeklyStars: parseCount(weeklyText),
      url: `https://github.com/${owner}/${name}`,
      topics,
      week,
    });
  }
  return projects;
}

async function searchDeepSeek(query: string, count = 10) {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key)
    throw new Error(
      "DEEPSEEK_API_KEY is required to collect the weekly briefing",
    );
  const base = (
    process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
  ).replace(/\/$/, "");
  const response = await fetch(`${base}/v1/tools/search`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, count, need_content: false }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok)
    throw new Error(`DeepSeek Search returned ${response.status}`);
  return (await response.json()) as {
    results?: Array<{
      title: string;
      url: string;
      summary?: string;
      snippet?: string;
      site_name?: string | null;
      date?: string | null;
      rerank_score?: number;
      authority?: number;
    }>;
  };
}

async function fetchDeepSeek(url: string) {
  const key = process.env.DEEPSEEK_API_KEY!;
  const base = (
    process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
  ).replace(/\/$/, "");
  const response = await fetch(`${base}/v1/tools/fetch`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) return "";
  const result = (await response.json()) as { content?: string };
  return result.content?.slice(0, 10000) ?? "";
}

function findArticleImage(markdown: string) {
  for (const match of markdown.matchAll(
    /!\[[^\]]*\]\((https:\/\/[^\s)]+)(?:\s+[^)]*)?\)/g,
  )) {
    try {
      const image = new URL(match[1]);
      if (
        !/\.(?:svg|gif)(?:$|\?)/i.test(image.href) &&
        !/(?:logo|icon|avatar|pixel|tracking)/i.test(image.pathname)
      ) {
        return image.href;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export async function collectBriefings(week: string): Promise<Briefing[]> {
  const found: Array<{
    topic: (typeof topicSearches)[number];
    results: NonNullable<Awaited<ReturnType<typeof searchDeepSeek>>["results"]>;
  }> = [];
  for (const topic of topicSearches) {
    const query = `${keywords[topic.id].join(" OR ")} after:${week}`;
    const result = await searchDeepSeek(query, 10);
    found.push({ topic, results: result.results ?? [] });
  }

  const selected: Array<{
    topic: (typeof topicSearches)[number];
    item: NonNullable<(typeof found)[number]["results"][number]>;
  }> = [];
  const seenUrls = new Set<string>();
  for (const { topic, results } of found) {
    const ranked = results
      .filter((item) => item.url && item.title)
      .sort(
        (a, b) =>
          (b.authority ?? 0) * 2 +
            (b.rerank_score ?? 0) -
            ((a.authority ?? 0) * 2 + (a.rerank_score ?? 0)) ||
          (Date.parse(b.date ?? "") || 0) - (Date.parse(a.date ?? "") || 0),
      );
    let added = 0;
    for (const item of ranked) {
      if (seenUrls.has(item.url) || added === 2) continue;
      seenUrls.add(item.url);
      selected.push({ topic, item });
      added += 1;
    }
  }

  const enriched: Array<(typeof selected)[number] & { content: string }> = [];
  for (const entry of selected) {
    enriched.push({ ...entry, content: await fetchDeepSeek(entry.item.url) });
  }
  const sourceMaterial = enriched.map(({ topic, item, content }) => ({
    topic: topic.id,
    title: item.title,
    url: item.url,
    source: item.site_name ?? new URL(item.url).hostname,
    publishedAt: item.date ?? null,
    imageUrl: findArticleImage(content),
    material: content || item.summary || item.snippet || "",
  }));
  const apiKey = process.env.DEEPSEEK_API_KEY!;
  const base = (
    process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
  ).replace(/\/$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: `你是科技周报编辑。只根据给定材料撰写简体中文摘要，不得补充材料之外的事实。合并重复事件，每个领域最多保留2条。摘要约80-140字，准确、克制。仅返回JSON对象，格式为 {"items":[{"sourceUrl":"...","title":"...","summary":"...","topic":"..."}]}。topic 必须是 ${TOPICS.map((topic) => topic.id).join(", ")} 之一。`,
        },
        { role: "user", content: JSON.stringify(sourceMaterial) },
      ],
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok)
    throw new Error(`DeepSeek chat completion returned ${response.status}`);
  const completion = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = completion.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")) as
    | {
        items?: Array<{
          sourceUrl: string;
          title: string;
          summary: string;
          topic: string;
        }>;
      }
    | Array<{
        sourceUrl: string;
        title: string;
        summary: string;
        topic: string;
      }>;
  const generated = Array.isArray(parsed) ? parsed : (parsed.items ?? []);
  const byUrl = new Map(sourceMaterial.map((item) => [item.url, item]));
  return generated.flatMap((item) => {
    const original = byUrl.get(item.sourceUrl);
    if (!original || !item.title || !item.summary) return [];
    return [
      {
        id: createHash("sha256")
          .update(`${week}:${original.url}`)
          .digest("hex")
          .slice(0, 24),
        title: item.title.slice(0, 240),
        summary: item.summary.slice(0, 1200),
        topic: TOPICS.some((topic) => topic.id === item.topic)
          ? item.topic
          : original.topic,
        source: original.source,
        sourceUrl: original.url,
        imageUrl: original.imageUrl,
        publishedAt: original.publishedAt,
        week,
      },
    ];
  });
}
