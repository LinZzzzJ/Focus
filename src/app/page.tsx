"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  Search,
  ChevronDown,
  ArrowRight,
  X,
  ChevronRight,
  ChevronLeft,
  Star,
  SlidersHorizontal,
  Clock3,
  RefreshCw,
} from "lucide-react";
import {
  DOMAINS,
  labelForDomain,
  type Project,
  type Briefing,
} from "@/lib/types";
import { Art } from "./Art";
type Issue = {
  projects: Project[];
  briefings: Briefing[];
  method?: string;
  rising?: Project[];
  risingAt?: string;
  projectAt?: string;
  newsAt?: string;
  updatedAt: string;
  demo: boolean;
  week: string;
  weeks: string[];
  daily?: { date: string; items: Briefing[] };
  warnings?: string[];
  editedAt?: string;
};
const num = (n: number) => n.toLocaleString("en-US");
const time = (s?: string) =>
  s
    ? new Date(s).toLocaleString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Shanghai",
      })
    : "—";
const pretty = (s: string) =>
  s
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (a) => a.toUpperCase())
    .replace(/^Ui Ux /, "UI UX ");
type Item = Project | Briefing;
const title = (x: Item) => ("owner" in x ? pretty(x.name) : x.title);
const body = (x: Item) => ("owner" in x ? x.description : x.summary);
function Detail({ item, close }: { item: Item; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  const repo = "owner" in item,
    url = repo ? item.url : item.sourceUrl;
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <button className="close" aria-label="关闭" onClick={close}>
          <X />
        </button>
        <small>
          {repo ? item.id : item.source + " · " + time(item.publishedAt || "")}
        </small>
        <h2>{title(item)}</h2>
        <p>{body(item)}</p>
        {repo && (
          <p>
            {item.language}　★ {num(item.totalStars)}{" "}
            {item.weeklyStars > 0 ? "　近七日 +" + num(item.weeklyStars) : ""}
          </p>
        )}
        {url.startsWith("https://") && (
          <a className="cta" href={url} target="_blank" rel="noreferrer">
            {repo ? "打开 GitHub" : "阅读原文"}
            <ArrowUpRight size={17} />
          </a>
        )}
      </article>
    </dialog>
  );
}
export default function Home() {
  const [data, set] = useState<Issue>(),
    [error, fail] = useState(false),
    [week, choose] = useState("live"),
    [tick, retry] = useState(0);
  const [query, search] = useState(""),
    [lang, language] = useState(""),
    [domain, filter] = useState(""),
    [stars, minimum] = useState(""),
    [view, toggle] = useState(false);
  const [slide, select] = useState(0),
    [item, open] = useState<Item>(),
    [all, more] = useState(false),
    [fresh, switchFeed] = useState(false),
    [daily, showDaily] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    const refresh = () =>
      fetch("/api/weekly" + (week === "live" ? "" : "?week=" + week), {
        cache: "no-store",
        signal: ctrl.signal,
      })
        .then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then((d) => {
          set(d);
          fail(false);
        })
        .catch(() => {
          if (!ctrl.signal.aborted) {
            fail(true);
            if (data) choose(data.week === "live" ? "live" : data.week);
          }
        });
    refresh();
    const id = setInterval(() => {
      if (!document.hidden) refresh();
    }, 300000);
    return () => {
      clearInterval(id);
      ctrl.abort();
    };
  }, [week, tick]);
  const reset = () => {
    language("");
    filter("");
    minimum("");
    search("");
    more(false);
  };
  const q = query.toLowerCase().trim();
  const news = (
    daily && data?.daily ? data.daily.items : data?.briefings || []
  ).filter(
    (x) =>
      (x.title + x.summary + x.source).toLowerCase().includes(q) &&
      (!domain || domain === x.topic),
  );
  const growth = data?.method !== "new";
  const projects = (
    fresh && growth && data?.rising ? data.rising : data?.projects || []
  ).filter(
    (x) =>
      (!domain || domain === x.domain) &&
      (!lang || x.language === lang) &&
      x.totalStars >= Number(stars) &&
      (x.id + x.description + x.language).toLowerCase().includes(q),
  );
  const top = data?.projects[0],
    list: Item[] = data && top ? [top, ...data.briefings.slice(0, 2)] : [];
  const lead = list[slide % list.length];
  const scroll = (id: string) => document.getElementById(id)?.scrollIntoView();
  return (
    <>
      <header>
        <div className="wrap nav">
          <a className="word" href="#top">
            <i aria-label="成森">
              <b />
              <b />
              <b />
            </i>
            Focus
          </a>
          <nav>
            <a href="#picks">精选</a>
            <a href="#rank">开源榜单</a>
            <a href="#news">科技前沿</a>
          </nav>
          <label className="issue">
            <Clock3 size={16} />
            <span>{week === "live" ? "实时版" : week}</span>
            <ChevronDown size={13} />
            <select
              aria-label="历史周刊"
              value={week}
              onChange={(e) => {
                choose(e.target.value);
                reset();
                select(0);
                switchFeed(false);
                showDaily(false);
                scroll("top");
              }}
            >
              <option value="live">实时版</option>
              {data?.weeks.map((x) => (
                <option key={x} value={x}>
                  {x} 周刊
                </option>
              ))}
            </select>
          </label>
          <button
            aria-label="搜索"
            onClick={() => {
              scroll("rank");
              document
                .querySelector<HTMLInputElement>("#search")
                ?.focus({ preventScroll: true });
            }}
          >
            <Search size={20} />
          </button>
        </div>
      </header>
      <main id="top">
        {error && (
          <button className="alert" onClick={() => retry(tick + 1)}>
            更新失败，点击重试 <RefreshCw size={15} />
          </button>
        )}
        {!data && !error && <div className="loading">正在载入本期内容…</div>}
        {data && (
          <>
            {lead && (
              <section className="stage">
                <div className="wrap theater">
                  <div className="art" key={slide}>
                    <Art variant={slide} />
                  </div>
                  <div className="copy" key={lead.id}>
                    <small>
                      <em />
                      {data.demo
                        ? "示例数据"
                        : week !== "live"
                          ? data.week + " 周刊"
                          : "owner" in lead
                            ? growth
                              ? "本周开源焦点"
                              : "新项目焦点"
                            : "科技前沿"}
                      　/　{"owner" in lead ? "GitHub" : lead.source}
                    </small>
                    <h1 className={"owner" in lead ? "" : "headline"}>
                      {title(lead)}
                    </h1>
                    <p>{body(lead)}</p>
                    <div className="heroRow">
                      <button className="cta" onClick={() => open(lead)}>
                        深入了解 <ArrowRight size={17} />
                      </button>
                      {"owner" in lead && (
                        <span>
                          <Star size={16} />{" "}
                          {growth
                            ? "近七日 +" + num(lead.weeklyStars)
                            : num(lead.totalStars)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="controls">
                    <div>
                      {list.map((x, i) => (
                        <button
                          aria-label={"焦点 " + (i + 1)}
                          key={x.id}
                          aria-pressed={slide === i}
                          onClick={() => select(i)}
                        />
                      ))}
                    </div>
                    <button
                      aria-label="上一条"
                      onClick={() =>
                        select((slide + list.length - 1) % list.length)
                      }
                    >
                      <ChevronLeft />
                    </button>
                    <button
                      aria-label="下一条"
                      onClick={() => select((slide + 1) % list.length)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>
              </section>
            )}
            <div className="wrap">
              <section id="picks">
                <div className="heading">
                  <h2>本周精选</h2>
                  <small>
                    {data.demo
                      ? "演示"
                      : week === "live"
                        ? "更新于 " + time(data.updatedAt)
                        : data.week + " 周刊"}
                  </small>
                </div>
                <div className="cards">
                  {data.projects.slice(1, 4).map((p, i) => (
                    <button key={p.id} onClick={() => open(p)}>
                      <div className="poster">
                        <Art variant={i + 1} />
                        <span>{p.language}</span>
                        <ArrowUpRight />
                      </div>
                      <div className="caption">
                        <h3>{pretty(p.name)}</h3>
                        <p>{p.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
              <section id="rank">
                <div className="heading">
                  <h2>开源榜单</h2>
                  <small>
                    GitHub ·{" "}
                    {time(
                      fresh && growth
                        ? data.risingAt
                        : data.projectAt || data.updatedAt,
                    )}
                  </small>
                </div>
                {growth && data.rising && (
                  <div className="switch">
                    <button
                      aria-pressed={!fresh}
                      onClick={() => {
                        reset();
                        switchFeed(false);
                      }}
                    >
                      七日趋势
                    </button>
                    <button
                      aria-pressed={fresh}
                      onClick={() => {
                        reset();
                        switchFeed(true);
                      }}
                    >
                      近七日新建
                    </button>
                  </div>
                )}
                <div className="tools">
                  <label>
                    <Search size={18} />
                    <input
                      id="search"
                      type="search"
                      aria-label="搜索项目和资讯"
                      placeholder="搜索项目和资讯"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <button aria-expanded={view} onClick={() => toggle(!view)}>
                    <SlidersHorizontal size={16} />
                    筛选{domain || lang || stars ? " •" : ""}
                  </button>
                </div>
                {view && (
                  <div className="filters">
                    <select
                      aria-label="领域"
                      value={domain}
                      onChange={(e) => filter(e.target.value)}
                    >
                      <option value="">全部领域</option>
                      {DOMAINS.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="语言"
                      value={lang}
                      onChange={(e) => language(e.target.value)}
                    >
                      <option value="">全部语言</option>
                      {Array.from(
                        new Set(
                          [...data.projects, ...(data.rising || [])].map(
                            (x) => x.language,
                          ),
                        ),
                      ).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                    <input
                      aria-label="最低总星数"
                      placeholder="最低总星数"
                      inputMode="numeric"
                      value={stars}
                      onChange={(e) =>
                        minimum(e.target.value.replace(/\D/g, ""))
                      }
                    />
                    <button onClick={reset}>重置</button>
                  </div>
                )}
                <div className="meta">
                  <span>
                    {growth && !fresh ? "GitHub Trending" : "GitHub 近七日新建"}
                  </span>
                  <span>{growth && !fresh ? "近七日新增" : "总星数"}</span>
                </div>
                {projects.slice(0, all ? 200 : 10).map((x, i) => (
                  <button className="row" key={x.id} onClick={() => open(x)}>
                    <b>{String(i + 1).padStart(2, "0")}</b>
                    <div>
                      <strong>{x.name}</strong>
                      <p>{x.description}</p>
                    </div>
                    <small>{x.language}</small>
                    <span>
                      {growth && !fresh
                        ? "+" + num(x.weeklyStars)
                        : num(x.totalStars)}{" "}
                      <Star size={15} />
                    </span>
                  </button>
                ))}
                {!projects.length && (
                  <button className="more" onClick={reset}>
                    暂无匹配项目 · 重置筛选
                  </button>
                )}
                {projects.length > 10 && (
                  <button className="more" onClick={() => more(!all)}>
                    {all
                      ? "收起榜单"
                      : "查看全部 " + projects.length + " 个项目"}
                  </button>
                )}
              </section>
              <section id="news">
                <div className="heading">
                  <h2>科技前沿</h2>
                  <small>{time(data.newsAt || data.updatedAt)}</small>
                </div>
                {data.daily && (
                  <div className="switch">
                    <button
                      aria-pressed={!daily}
                      onClick={() => showDaily(false)}
                    >
                      最新
                    </button>
                    <button
                      aria-pressed={daily}
                      onClick={() => showDaily(true)}
                    >
                      {data.daily.date.slice(5)} 早报
                    </button>
                  </div>
                )}
                <div className="stories">
                  {news.map((x, i) => (
                    <button key={x.id} onClick={() => open(x)}>
                      {i === 0 && (
                        <div className="poster">
                          <Art variant={4} />
                        </div>
                      )}
                      <small>
                        {labelForDomain(x.topic)} · {x.source}　
                        {time(x.publishedAt || "")}
                      </small>
                      <h3>{x.title}</h3>
                      {i === 0 && <p>{x.summary}</p>}
                    </button>
                  ))}
                </div>
                {!news.length && (
                  <button className="more" onClick={reset}>
                    暂无匹配资讯 · 重置筛选
                  </button>
                )}
              </section>
              <footer>
                Focus　·　北京时间每周一 09:00 出刊
                <br />
                来源见各条目。
                {data.editedAt ? "部分摘要由 AI 辅助整理，请以原文为准。" : ""}
                {data.warnings?.length
                  ? "部分更新延迟，保留最近可用内容。"
                  : ""}
              </footer>
            </div>
          </>
        )}
      </main>
      {item && <Detail item={item} close={() => open(undefined)} />}
    </>
  );
}
