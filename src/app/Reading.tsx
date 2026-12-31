import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { Briefing, Lens, Project } from "@/lib/types";
import { purpose } from "./guide";
import "./reading.css";

type Open = { open: (item: Briefing | Project) => void };
type Feature = {
  label: string;
  question: string;
  views: [string, string | undefined][];
  sources: { article: Briefing; quote?: string }[];
};

function Analysis({ feature, open }: { feature: Feature } & Open) {
  const [index, setIndex] = useState(0);
  const views = feature.views.filter(([, text]) => text);
  const view = views[index] || views[0];
  return (
    <div className="analysis">
      <div className="angle">
        <h3>{feature.question}</h3>
        <div className="facets" role="group" aria-label="解读角度">
          {views.map(([label], i) => (
            <button
              key={label}
              aria-pressed={view[0] === label}
              onClick={() => setIndex(i)}
            >
              {label}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <p key={view[0]}>{view[1]}</p>
        </div>
      </div>
      <div className="proof">
        <small>
          {!feature.sources[0].quote
            ? "延伸阅读"
            : new Set(
                  feature.sources.map((s) => s.article.source.split(" ")[0]),
                ).size === 1
              ? "报道摘录 · 同一媒体"
              : "报道摘录"}
        </small>
        {feature.sources.map(({ article, quote }) => (
          <button key={article.id} onClick={() => open(article)}>
            <span>
              <small>
                {article.source}
                {article.change && " · 有新进展"}
              </small>
              <strong>{article.title}</strong>
              {quote && <q>{quote}</q>}
            </span>
            <ChevronRight aria-hidden size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Reading({
  news,
  lens,
  open,
  morning = false,
}: {
  news: Briefing[];
  lens?: Lens;
  morning?: boolean;
} & Open) {
  const [choice, choose] = useState("");
  const features: Feature[] = [];
  if (lens) {
    const sources = lens.links.flatMap(({ id, quote }) => {
      const article = news.find((x) => x.id === id && !x.conflict);
      return article ? [{ article, quote }] : [];
    });
    if (sources.length === lens.links.length && sources.length >= 2) {
      features.push({
        label: "联读",
        question: lens.question,
        sources,
        views: [
          ["核心判断", lens.answer],
          ["换个角度", lens.counter],
          ["如何验证", lens.watch],
        ],
      });
    }
  }
  for (const channel of ["tech", "finance"]) {
    const items = news.filter(
      (x) => !x.conflict && x.channel === channel && x.why,
    );
    if (!items.length) continue;
    const headline = items.find((x) => x.change) || items[0];
    features.push({
      label: channel === "tech" ? "科技" : "金融",
      question: headline.title,
      views: [
        ["新进展", headline.change],
        ["为何重要", headline.why],
        ["影响谁", headline.effect],
        ["看后续", headline.watch],
      ],
      sources: [headline, ...items.filter((x) => x !== headline)]
        .slice(0, 3)
        .map((article) => ({ article })),
    });
  }
  const current = features.find((x) => x.label === choice) || features[0];
  if (!current) return null;
  return (
    <section
      className="reader"
      tabIndex={-1}
      aria-label={morning ? "AI 早读" : "AI 导读"}
      id={morning ? "morning-reader" : "reader"}
    >
      <div className="heading">
        <h2>
          <span>AI</span> {morning ? "早读" : "导读"}
        </h2>
        {features.length > 1 && (
          <div className="reading-tabs" role="group" aria-label="解读主题">
            {features.map((f) => (
              <button
                key={f.label}
                aria-pressed={current === f}
                onClick={() => choose(f.label)}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <Analysis
        key={current.label + current.question}
        feature={current}
        open={open}
      />
    </section>
  );
}

// All input stays in the tab. Use model-prepared task phrases, not a public chat endpoint.
function terms(text: string) {
  const tokens = text.toLowerCase().match(/[a-z0-9+#]+|[一-龥]+/g) || [];
  return new Set(
    tokens.flatMap((word) =>
      /^[一-龥]/.test(word)
        ? Array.from({ length: word.length - 1 }, (_, i) =>
            word.slice(i, i + 2),
          )
        : [word],
    ),
  );
}

function relevance(item: Project, query: string) {
  const goal = terms(query);
  const tasks = terms(
    [purpose(item), ...(item.tasks || []), item.name].join(" "),
  );
  const context = terms(
    [item.example, item.audience, item.description, item.trial].join(" "),
  );
  let score = 0;
  for (const t of goal) {
    if (tasks.has(t)) score += 4;
    else if (context.has(t)) score += 1;
  }
  return score;
}

export function Advisor({
  projects,
  open,
  close,
}: { projects: Project[]; close: () => void } & Open) {
  const [query, setQuery] = useState("");
  const items = [
    ...new Map(
      projects.filter((x) => x.example && x.audience).map((x) => [x.id, x]),
    ).values(),
  ];
  const tasks = items.flatMap((x) => x.tasks?.[0] || []);
  const suggestions = [
    ...new Set([...tasks, ...items.flatMap((x) => x.purpose || [])]),
  ].slice(0, 3);
  const results = query.trim()
    ? items
        .map((item) => ({ item, score: relevance(item, query) }))
        .filter((r) => r.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((r) => r.item)
    : [];
  return (
    <aside className="advisor" id="advisor">
      <div className="ask">
        <Search aria-hidden size={20} />
        <input
          aria-label="按任务匹配项目"
          type="search"
          maxLength={100}
          autoComplete="off"
          placeholder="你想做什么？例如，把 PDF 转成表格"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button aria-label="关闭项目匹配" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="examples">
        {suggestions.map((s, i) => (
          <button key={i} onClick={() => setQuery(s)}>
            {s} <ArrowUpRight size={13} />
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {!!results.length && (
          <div className="matches">
            {results.slice(0, 2).map((item) => (
              <button key={item.id} onClick={() => open(item)}>
                <small>
                  {item.name} <ArrowRight size={14} />
                </small>
                <strong>{item.example}</strong>
                <span>{item.trial || item.caution}</span>
              </button>
            ))}
          </div>
        )}
        {query.trim() && !results.length && (
          <p>本期暂无匹配，试试更具体的任务或文件格式。</p>
        )}
      </div>
      <small>使用 AI 整理的用途在本机匹配，输入不会上传。</small>
    </aside>
  );
}

export function AdvisorToggle({
  active,
  toggle,
}: {
  active: boolean;
  toggle: () => void;
}) {
  return (
    <button
      className="matchToggle"
      aria-expanded={active}
      aria-controls="advisor"
      onClick={toggle}
    >
      <Sparkles size={16} aria-hidden /> 按任务选工具
    </button>
  );
}
