"use client";
import { preload } from "react-dom";
import {
  memo,
  useDeferredValue,
  useMemo,
  useState,
  useEffect,
  useRef,
} from "react";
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
const numbers = new Intl.NumberFormat("en-US");
const dates = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Shanghai",
});
const num = (n: number) => numbers.format(n);
const time = (s?: string) =>
  s && Number.isFinite(Date.parse(s)) ? dates.format(new Date(s)) : "—";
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

const REFRESH_MS = 300_000;
const scroll = (id: string) => document.getElementById(id)?.scrollIntoView();
type Edition = { week: string; data: Issue; loaded: number };
type Open = { open: (item: Item) => void };

export default function Home() {
  preload("/api/weekly", { as: "fetch", crossOrigin: "anonymous" });
  const cache = useRef(new Map<string, Edition>());
  const [current, show] = useState<Edition>();
  const [target, choose] = useState("live");
  const [error, fail] = useState(false);
  const [tick, retry] = useState(0);
  const week = current?.week ?? "live";
  useEffect(() => {
    const ctrl = new AbortController();
    let pending = false;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (delay: number) => {
      clearTimeout(timer);
      timer = setTimeout(check, delay);
    };
    const refresh = async () => {
      if (pending || ctrl.signal.aborted) return;
      const cached = cache.current.get(target);
      if (cached && Date.now() - cached.loaded < REFRESH_MS) {
        schedule(REFRESH_MS - (Date.now() - cached.loaded));
        show(cached);
        fail(false);
        return;
      }
      pending = true;
      try {
        const response = await fetch(
          "/api/weekly" +
            (target === "live" ? "" : "?week=" + encodeURIComponent(target)),
          {
            cache: "no-store",
            signal: ctrl.signal,
          },
        );
        if (!response.ok) throw Error();
        const data: Issue = await response.json();
        if (ctrl.signal.aborted) return;
        const edition = { week: target, data, loaded: Date.now() };
        const entries = cache.current;
        entries.delete(target);
        entries.set(target, edition);
        if (entries.size > 6) entries.delete(entries.keys().next().value!);
        show(edition);
        fail(false);
      } catch {
        if (!ctrl.signal.aborted) fail(true);
      } finally {
        pending = false;
        if (!ctrl.signal.aborted) schedule(REFRESH_MS);
      }
    };
    const check = () => {
      if (!document.hidden) void refresh();
    };
    fail(false);
    void refresh();
    document.addEventListener("visibilitychange", check);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [target, tick]);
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
              value={target}
              onChange={(e) => {
                choose(e.target.value);
                scroll("top");
              }}
            >
              <option value="live">实时版</option>
              {current?.data.weeks.map((x) => (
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
        {error ? (
          <button className="alert" onClick={() => retry((n) => n + 1)}>
            {target === "live" ? "实时版" : target + " 周刊"}加载失败，点击重试{" "}
            <RefreshCw size={15} />
          </button>
        ) : !current ? (
          <div className="loading" role="status">
            正在载入本期内容…
          </div>
        ) : target !== week ? (
          <div className="switching" role="status">
            正在加载{target === "live" ? "实时版" : target + " 周刊"}…
          </div>
        ) : null}
        {current && <EditionView key={week} data={current.data} week={week} />}
      </main>
    </>
  );
}

const Hero = memo(function Hero({
  data,
  week,
  open,
}: { data: Issue; week: string } & Open) {
  const [index, select] = useState(0);
  const touch = useRef<[number, number] | null>(null);
  const growth = data.method !== "new";
  const list: Item[] = [data.projects[0], ...data.briefings.slice(0, 2)].filter(
    Boolean,
  );
  if (!list.length) return null;
  const slide = index % list.length;
  const lead = list[slide];
  const step = (offset: number) =>
    select((i) => (i + offset + list.length) % list.length);
  return (
    <section
      className="stage"
      aria-label="本期焦点"
      onTouchStart={(event) => {
        const t = event.touches[0];
        touch.current =
          event.touches.length === 1 ? [t.clientX, t.clientY] : null;
      }}
      onTouchCancel={() => {
        touch.current = null;
      }}
      onTouchEnd={(event) => {
        if (!touch.current) return;
        const [x, y] = touch.current;
        touch.current = null;
        const t = event.changedTouches[0];
        const dx = t.clientX - x;
        if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(t.clientY - y) * 1.5)
          step(dx < 0 ? 1 : -1);
      }}
    >
      <div className="wrap theater">
        <div className="art">
          <Art variant={slide} priority />
        </div>
        <div
          className="copy"
          aria-live="polite"
          aria-atomic="true"
          key={lead.id}
        >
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
          <h1 className={"owner" in lead ? "" : "headline"}>{title(lead)}</h1>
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
          <button aria-label="上一条" onClick={() => step(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="下一条" onClick={() => step(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  );
});

const Rows = memo(function Rows({
  projects,
  all,
  trending,
  open,
}: { projects: Project[]; all: boolean; trending: boolean } & Open) {
  return (
    <>
      {(all ? projects : projects.slice(0, 10)).map((x, i) => (
        <button className="row" key={x.id} onClick={() => open(x)}>
          <b>{String(i + 1).padStart(2, "0")}</b>
          <div>
            <strong>{x.name}</strong>
            <p>{x.description}</p>
          </div>
          <small>{x.language}</small>
          <span>
            {trending ? "+" + num(x.weeklyStars) : num(x.totalStars)}{" "}
            <Star size={15} />
          </span>
        </button>
      ))}
    </>
  );
});
const Stories = memo(function Stories({
  news,
  open,
}: { news: Briefing[] } & Open) {
  return (
    <div className="stories">
      {news.map((x, i) => (
        <button key={x.id} onClick={() => open(x)}>
          {i === 0 && (
            <div className="poster">
              <Art variant={4} />
            </div>
          )}
          <small>
            {labelForDomain(x.topic)} · {x.source}　{time(x.publishedAt || "")}
          </small>
          <h3>{x.title}</h3>
          {i === 0 && <p>{x.summary}</p>}
        </button>
      ))}
    </div>
  );
});

const EditionView = memo(function EditionView({
  data,
  week,
}: {
  data: Issue;
  week: string;
}) {
  const [query, search] = useState(""),
    [lang, language] = useState(""),
    [domain, filter] = useState(""),
    [stars, minimum] = useState(""),
    [view, toggle] = useState(false);
  const [item, open] = useState<Item>(),
    [all, more] = useState(false),
    [fresh, switchFeed] = useState(false),
    [daily, showDaily] = useState(false);
  const reset = () => {
    language("");
    filter("");
    minimum("");
    search("");
    more(false);
  };
  const languages = useMemo(
    () =>
      Array.from(
        new Set(
          [...data.projects, ...(data.rising || [])].map((x) => x.language),
        ),
      ),
    [data],
  );
  const q = useDeferredValue(query).toLowerCase().trim();
  const news = useMemo(
    () =>
      (daily && data.daily ? data.daily.items : data.briefings || []).filter(
        (x) =>
          (!q || (x.title + x.summary + x.source).toLowerCase().includes(q)) &&
          (!domain || domain === x.topic),
      ),
    [daily, data, domain, q],
  );
  const growth = data.method !== "new";
  const projects = useMemo(
    () =>
      (fresh && growth && data.rising
        ? data.rising
        : data.projects || []
      ).filter(
        (x) =>
          (!domain || domain === x.domain) &&
          (!lang || x.language === lang) &&
          x.totalStars >= Number(stars) &&
          (!q || (x.id + x.description + x.language).toLowerCase().includes(q)),
      ),
    [fresh, growth, data, domain, lang, stars, q],
  );

  return (
    <>
      <Hero data={data} week={week} open={open} />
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
                {languages.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <input
                aria-label="最低总星数"
                placeholder="最低总星数"
                inputMode="numeric"
                value={stars}
                onChange={(e) => minimum(e.target.value.replace(/\D/g, ""))}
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
          <Rows
            projects={projects}
            all={all}
            trending={growth && !fresh}
            open={open}
          />
          {!projects.length && (
            <button className="more" onClick={reset}>
              暂无匹配项目 · 重置筛选
            </button>
          )}
          {projects.length > 10 && (
            <button
              className="more"
              onClick={() => {
                if (all) scroll("rank");
                more(!all);
              }}
            >
              {all ? "收起榜单" : "查看全部 " + projects.length + " 个项目"}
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
              <button aria-pressed={!daily} onClick={() => showDaily(false)}>
                最新
              </button>
              <button aria-pressed={daily} onClick={() => showDaily(true)}>
                {data.daily.date.slice(5)} 早报
              </button>
            </div>
          )}
          <Stories news={news} open={open} />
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
          {data.warnings?.length ? "部分更新延迟，保留最近可用内容。" : ""}
        </footer>
      </div>

      {item && <Detail item={item} close={() => open(undefined)} />}
    </>
  );
});
