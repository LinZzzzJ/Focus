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
  type Lens,
  type Briefing,
} from "@/lib/types";
import { Cover, theme, sequence } from "./Cover";
import { purpose, group, filters } from "./guide";
import Image from "next/image";
import "./paper.css";
import "./editorial.css";
import { Reading, Advisor, AdvisorToggle } from "./Reading";
type Issue = {
  discovery?: Project;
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
  lens?: Lens;
  daily?: { date: string; items: Briefing[]; lens?: Lens };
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
function Question({ text }: { text: string }) {
  const parts = text.match(/^(.{5,12}，)(.{5,12})$/u);
  return parts ? (
    <>
      {parts[1]}
      <wbr />
      <span className="question-end">{parts[2]}</span>
    </>
  ) : (
    <>{text}</>
  );
}
function Navigation() {
  const [active, set] = useState("picks");
  useEffect(() => {
    const track = () => {
      const id = ["news", "rank", "picks"].find(
        (id) =>
          (document.getElementById(id)?.getBoundingClientRect().top ??
            Infinity) <
          innerHeight * 0.32,
      );
      set(id || "picks");
    };
    track();
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, []);
  return (
    <nav>
      {[
        ["picks", "精选"],
        ["rank", "开源榜单"],
        ["news", "科技与金融"],
      ].map(([id, label]) => (
        <a
          key={id}
          aria-current={active === id ? "location" : undefined}
          href={"#" + id}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
function Spark({ p }: { p: Project }) {
  const h = p.history;
  if (!h || h.length < 3) return null;
  const lo = Math.min(...h),
    span = Math.max(...h) - lo;
  return (
    <svg
      className="spark"
      viewBox="0 0 92 30"
      role="img"
      aria-label={h.length + "次实际观测的总星数：" + h.join("、")}
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        points={h
          .map((n, i) =>
            [
              (i * 90) / (h.length - 1),
              span ? 27 - ((n - lo) * 24) / span : 15,
            ].join(","),
          )
          .join(" ")}
      />
    </svg>
  );
}

const body = (x: Item) => ("owner" in x ? x.description : x.summary);
const category = (x: Briefing) =>
  x.channel === "finance" || x.topic === "finance" ? "finance" : "tech";
function Visual({
  item,
  kind,
  priority = false,
}: {
  item: Item;
  kind: ReturnType<typeof theme>;
  priority?: boolean;
}) {
  const [broken, fail] = useState("");
  const photo = item.photo;
  if (!photo || broken === photo.key) return <Cover kind={kind} />;
  const official = photo.key.startsWith("repo-");
  return (
    <div
      className={"visual " + (official ? "official" : "photo")}
      aria-hidden="true"
    >
      <Image
        unoptimized
        alt=""
        src={"/api/media/" + photo.key + ".webp"}
        width={1280}
        height={800}
        loading={priority ? "eager" : "lazy"}
        onError={() => fail(photo.key)}
      />
    </div>
  );
}
function Detail({ item, close }: { item: Item; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  const repo = "owner" in item,
    url = repo ? item.url : item.sourceUrl;
  const notes = (
    repo
      ? [
          ["适合谁", item.audience],
          ["使用场景", item.example],
          ["先试这一步", item.trial],
          ["使用前核实", item.caution],
        ]
      : [
          ["为什么重要", item.why],
          ["可能的影响", item.effect],
          ["接下来关注", item.watch],
        ]
  ).filter(([, text]) => text);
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
        {item.photo && (
          <figure>
            <Visual item={item} kind={theme(item)} />
            <figcaption>
              <a href={item.photo.link} target="_blank" rel="noreferrer">
                {item.photo.label} ↗
              </a>
              {item.photo.key.startsWith("repo-") && (
                <a
                  href={"/api/media/" + item.photo.key + ".txt"}
                  target="_blank"
                  rel="noreferrer"
                >
                  许可与署名
                </a>
              )}
            </figcaption>
          </figure>
        )}
        {repo && <div className="purpose">{purpose(item)}</div>}
        {(!repo || purpose(item) !== body(item)) && <p>{body(item)}</p>}
        {!repo && item.previous && item.change && (
          <div className="previous-story">
            <small>进展追踪 · AI 对照</small>
            <p>{item.change}</p>
            <a href={item.previous.sourceUrl} target="_blank" rel="noreferrer">
              {time(item.previous.publishedAt)}　{item.previous.title} ↗
            </a>
          </div>
        )}
        {notes.length > 0 && (
          <aside className="insight">
            <small>
              AI 解读
              {repo &&
                (item.usedReadme
                  ? " · 参考 README 节选"
                  : " · 参考项目简介")}{" "}
              · 仅供参考
              {!repo && item.channel === "finance" && "，不构成投资建议"}
            </small>
            {notes.map(([label, text]) => (
              <div key={label}>
                <b>{label}</b>
                {text}
              </div>
            ))}
          </aside>
        )}
        {!repo && item.conflict && <p>相关报道中的数字有差异，请核对原文。</p>}
        {!repo && !!item.related?.length && (
          <p>
            相关报道　
            {item.related.map((a, i) => (
              <a key={i} href={a.sourceUrl} target="_blank" rel="noreferrer">
                {a.source} ↗　
              </a>
            ))}
          </p>
        )}
        {repo && group(item) && (
          <small>
            适合{group(item)?.[2]} · {group(item)?.[0]}
          </small>
        )}
        {repo && <Spark p={item} />}
        {repo && (
          <p>
            {item.language}　★ {num(item.totalStars)}{" "}
            {item.weeklyStars > 0 ? "　近七日 +" + num(item.weeklyStars) : ""}
          </p>
        )}
        {!repo && item.originalTitle && item.originalTitle !== item.title && (
          <small className="original">原标题　{item.originalTitle}</small>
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
          <Navigation />
          <label className="issue">
            <Clock3 size={16} />
            <span>{week === "live" ? "往期周刊" : week}</span>
            <ChevronDown size={13} />
            <select
              aria-label="历史周刊"
              value={target}
              onChange={(e) => {
                choose(e.target.value);
                scroll("top");
              }}
            >
              <option value="live">最新内容</option>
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
            {target === "live" ? "最新内容" : target + " 周刊"}
            加载失败，点击重试 <RefreshCw size={15} />
          </button>
        ) : !current ? (
          <div className="loading" role="status">
            正在载入本期内容…
          </div>
        ) : target !== week ? (
          <div className="switching" role="status">
            正在加载{target === "live" ? "最新内容" : target + " 周刊"}…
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
  read,
}: { data: Issue; week: string; read: () => void } & Open) {
  const [index, select] = useState(0);
  const touch = useRef<[number, number] | null>(null);
  const growth = data.method !== "new";
  const sources = data.briefings || [];
  const mainStory = sources.find((x) => x.id === data.lens?.links[0]?.id);
  const list: Item[] = Array.from(
    new Set([
      mainStory,
      data.projects[0],
      mainStory
        ? sources.find((x) => category(x) !== category(mainStory) && x.why)
        : (sources.find((x) => x.change) ??
          sources.find((x) => category(x) === "tech" && x.photo) ??
          sources[0]),
      data.projects[2],
      mainStory ? undefined : sources.find((x) => x.channel === "finance"),
      sources.find((x) => x.photo?.label.startsWith("报道原图")) ??
        data.projects.find((x) => theme(x) === "motion"),
      ...sources,
      ...data.projects,
    ]),
  )
    .filter((x): x is Item => !!x)
    .slice(0, 5);
  const [keyboard, setKeyboard] = useState(false),
    [hover, setHover] = useState(false),
    [hidden, hide] = useState(false),
    [reduced, reduce] = useState(false);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = root.current!,
      media = matchMedia("(prefers-reduced-motion: reduce)");
    if (!el) return;
    const sync = () => {
      reduce(media.matches);
      hide(
        document.hidden ||
          el.getBoundingClientRect().bottom < 120 ||
          !!document.querySelector("dialog[open]"),
      );
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    sync();
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("scroll", sync);
    };
  }, []);
  const stopped = keyboard || hidden || hover || reduced;
  useEffect(() => {
    if (stopped || list.length < 2) return;
    const timer = setTimeout(() => select((i) => (i + 1) % list.length), 4500);
    return () => clearTimeout(timer);
  }, [index, stopped, list.length]);
  if (!list.length) return null;
  const slide = index % list.length;
  const lead = list[slide];
  const lens = lead === mainStory ? data.lens : undefined;
  const step = (offset: number) =>
    select((i) => (i + offset + list.length) % list.length);
  return (
    <section
      ref={root}
      className={
        "stage " +
        (stopped ? "stopped " : "") +
        (lead.photo ? ("owner" in lead ? "product" : "feature") : "")
      }
      onPointerMove={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocusCapture={(e) => {
        if (e.target.matches(":focus-visible")) setKeyboard(true);
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setKeyboard(false);
      }}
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
        <div className="art" key={lead.id + "-art"}>
          <Visual item={lead} kind={sequence(list)[slide]} priority />
        </div>
        <div
          className="copy"
          aria-live={stopped ? "polite" : "off"}
          aria-atomic="true"
          key={lead.id}
        >
          <small>
            <em />
            {lens
              ? "AI 联读"
              : data.demo
                ? "示例数据"
                : week !== "live"
                  ? data.week + " 周刊"
                  : "owner" in lead
                    ? growth
                      ? "本周开源焦点"
                      : "新项目焦点"
                    : category(lead) === "finance"
                      ? "金融"
                      : "科技"}
            　/　
            {lens
              ? lens.links.length + " 篇报道"
              : "owner" in lead
                ? "GitHub"
                : lead.source}
          </small>
          <h1 className={"owner" in lead ? "" : "headline"}>
            {lens ? <Question text={lens.question} /> : title(lead)}
          </h1>
          {lens ? null : "owner" in lead ? (
            <p>{purpose(lead)}</p>
          ) : (
            (lead.change || lead.why) && <p>{lead.change || lead.why}</p>
          )}
          <div className="heroRow">
            <button className="cta" onClick={lens ? read : () => open(lead)}>
              {lens ? "看分析与依据" : "深入了解"} <ArrowRight size={17} />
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
      <div className="chart">
        {(all ? projects : projects.slice(0, 10)).map((x, i) => {
          const value = trending ? x.weeklyStars : x.totalStars;
          const max = trending
            ? projects[0].weeklyStars
            : projects[0].totalStars;
          return (
            <button
              key={x.id}
              className={"row " + (i < 3 ? "winner" : "regular")}
              onClick={() => open(x)}
            >
              {i < 3 && (
                <div className="medal">
                  <Visual item={x} kind={sequence(projects.slice(0, 3))[i]} />
                </div>
              )}
              <b>{String(i + 1).padStart(2, "0")}</b>
              <div className="info">
                <small>
                  {group(x)?.[0] || labelForDomain(x.domain)} · {x.language}
                </small>
                <strong>{purpose(x)}</strong>
                <p>{x.name}</p>
              </div>
              <Spark p={x} />
              <span>
                <Star size={15} />
                {trending ? "+" : ""}
                {num(value)}
                <i
                  style={{
                    width:
                      Math.min(100, (value / Math.max(1, max)) * 100) + "%",
                  }}
                />
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
});
const Stories = memo(function Stories({
  news,
  open,
}: { news: Briefing[] } & Open) {
  return (
    <div className="dispatch">
      {news.map((x, i) => (
        <button
          key={x.id}
          className={i === 0 ? "leadStory" : i < 3 ? "sideStory" : "brief"}
          onClick={() => open(x)}
        >
          <div className="frame">
            <Visual item={x} kind={theme(x)} />
          </div>
          <div className="storyCopy">
            <small>
              {x.source}
              {x.change && " · 有新进展"}
            </small>
            <h3>{x.title}</h3>
          </div>
          {i === 0 && <ArrowUpRight size={23} />}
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
  const [advisor, advise] = useState(false);
  const [reading, resetReading] = useState(0);
  const [item, open] = useState<Item>(),
    [all, more] = useState(false),
    [fresh, switchFeed] = useState(false),
    [daily, showDaily] = useState(false);
  const [use, setUse] = useState(""),
    [channel, setChannel] = useState("");
  const reset = () => {
    setUse("");
    setChannel("");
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
          (!channel || channel === category(x)),
      ),
    [daily, data, channel, q],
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
          (!use || group(x)?.[0] === use) &&
          (!lang || x.language === lang) &&
          x.totalStars >= Number(stars) &&
          (!q ||
            [
              x.id,
              x.description,
              x.language,
              purpose(x),
              x.example,
              x.audience,
              ...(x.tasks || []),
            ]
              .join(" ")
              .toLowerCase()
              .includes(q)),
      ),
    [fresh, growth, data, domain, lang, stars, q, use],
  );

  const pool = data.projects.slice(data.projects.length > 5 ? 1 : 0);
  const picks = [
    ...pool.filter((x) => x.photo),
    ...pool.filter((x) => !x.photo),
  ].slice(0, 5);
  const focus =
    data.discovery ??
    data.projects
      .slice(6)
      .find((p) => group(p) && purpose(p) !== p.description) ??
    data.projects[6] ??
    data.projects[0];
  return (
    <>
      <Hero
        data={data}
        week={week}
        open={open}
        read={() => {
          resetReading((n) => n + 1);
          requestAnimationFrame(() => {
            const panel = document.getElementById("reader");
            panel?.focus({ preventScroll: true });
            panel?.scrollIntoView({ block: "start" });
          });
        }}
      />
      <div className="wrap">
        <Reading
          key={reading}
          news={data.briefings || []}
          lens={data.lens}
          open={open}
        />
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
            {picks.map((p, i) => (
              <button key={p.id} onClick={() => open(p)}>
                <div className="poster">
                  <Visual item={p} kind={sequence(picks)[i]} />
                  <span>{group(p)?.[0] || p.language}</span>
                  <ArrowUpRight />
                </div>
                <div className="caption">
                  <h3>{pretty(p.name)}</h3>
                  <p>{purpose(p)}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
        {focus && (
          <section className="discovery">
            <button onClick={() => open(focus)}>
              <div>
                <small>本周发现　/　{focus.name}</small>
                <h2>{purpose(focus)}</h2>
                {focus.description !== purpose(focus) && (
                  <p>{focus.description}</p>
                )}
                <span className="cta">
                  探索项目 <ArrowRight size={18} />
                </span>
              </div>
              <Visual item={focus} kind={theme(focus)} />
            </button>
          </section>
        )}
        <section id="rank">
          <div className="heading">
            <h2>开源榜单</h2>
            {data.projects.some((x) => x.audience && x.example) ||
            data.rising?.some((x) => x.audience && x.example) ? (
              <AdvisorToggle active={advisor} toggle={() => advise(!advisor)} />
            ) : (
              <small>GitHub</small>
            )}
          </div>
          {advisor && (
            <Advisor
              projects={[...data.projects, ...(data.rising || [])]}
              open={open}
              close={() => advise(false)}
            />
          )}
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
          <div className="uses">
            {["", ...filters].map((v) => (
              <button
                key={v}
                aria-pressed={use === v}
                onClick={() => setUse(v)}
              >
                {v || "全部用途"}
              </button>
            ))}
          </div>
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
            <span>{growth && !fresh ? "本周人气" : "GitHub 近七日新建"}</span>
            <span>{growth && !fresh ? "近七日新增星数" : "总星数"}</span>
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
            <h2>科技与金融</h2>
          </div>
          <div className="switch channels">
            {[
              ["", "全部"],
              ["tech", "科技"],
              ["finance", "金融"],
            ].map(([key, label]) => (
              <button
                key={key}
                aria-pressed={!daily && channel === key}
                onClick={() => {
                  showDaily(false);
                  setChannel(key);
                }}
              >
                {label}
              </button>
            ))}
            {data.daily && (
              <button
                aria-pressed={daily}
                onClick={() => {
                  showDaily(true);
                  setChannel("");
                }}
              >
                早报
              </button>
            )}
          </div>
          {daily && data.daily && (
            <Reading news={news} lens={data.daily.lens} open={open} morning />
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
