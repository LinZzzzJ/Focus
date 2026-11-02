"use client";

import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, ExternalLink, Github, Search, Star, X } from "lucide-react";
import { DOMAINS, TOPICS, formatCompact, labelForDomain, type Briefing, type Project } from "@/lib/types";

type WeeklyResponse = {
  week: string;
  projects: Project[];
  briefings: Briefing[];
  languages: string[];
  weeks: string[];
  demo: boolean;
};

const initial: WeeklyResponse = { week: "", projects: [], briefings: [], languages: [], weeks: [], demo: true };

function dateLabel(value: string) {
  if (!value) return "本周";
  const date = new Date(`${value}T12:00:00+08:00`);
  const end = new Date(date);
  end.setDate(end.getDate() + 6);
  const fmt = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日`;
  return `${fmt(date)} — ${fmt(end)}`;
}

function projectPreview(project: Project) {
  return `https://opengraph.githubassets.com/1/${encodeURIComponent(project.owner)}/${encodeURIComponent(project.name)}`;
}

function ProjectImage({ project, eager = false }: { project: Project; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <div className="project-image-fallback"><Github size={32} strokeWidth={1.2} /><span>{project.owner} / {project.name}</span></div>;
  }
  return <img
    className="project-image"
    src={projectPreview(project)}
    alt={`${project.owner}/${project.name} GitHub 預覽`}
    loading={eager ? "eager" : "lazy"}
    fetchPriority={eager ? "high" : "auto"}
    onError={() => setFailed(true)}
  />;
}

function ProjectFeature({ project, index }: { project: Project; index: number }) {
  return (
    <article className={`project-feature project-feature-${index + 1}`}>
      <a className="project-media" href={project.url} target="_blank" rel="noreferrer">
        <ProjectImage project={project} eager={index === 0} />
        <span className="media-open"><ArrowUpRight size={18} /></span>
      </a>
      <div className="project-feature-copy">
        <div className="card-overline"><span>{String(index + 1).padStart(2, "0")}</span><span>{project.language}</span><span>{labelForDomain(project.domain)}</span></div>
        <h2><a href={project.url} target="_blank" rel="noreferrer">{project.name}<span className="owner-name">{project.owner}</span></a></h2>
        <p>{project.description}</p>
        <div className="card-stats"><span><ArrowDownRight size={14} />{formatCompact(project.weeklyStars)} 本周</span><span><Star size={13} />{formatCompact(project.totalStars)}</span></div>
      </div>
    </article>
  );
}

function RankRow({ project, index }: { project: Project; index: number }) {
  return (
    <a className="rank-row" href={project.url} target="_blank" rel="noreferrer">
      <span className="rank-index">{String(index + 1).padStart(2, "0")}</span>
      <span className="rank-project"><strong>{project.owner}<span>/</span>{project.name}</strong><small>{project.description}</small></span>
      <span className="rank-language">{project.language}<i />{labelForDomain(project.domain)}</span>
      <span className="rank-weekly"><ArrowDownRight size={14} />{formatCompact(project.weeklyStars)}</span>
      <ExternalLink className="rank-external" size={14} />
    </a>
  );
}

function BriefingFeature({ briefing }: { briefing: Briefing }) {
  const [failed, setFailed] = useState(false);
  const topic = TOPICS.find((item) => item.id === briefing.topic)?.label ?? labelForDomain(briefing.topic);
  return (
    <article className="briefing-feature">
      {briefing.imageUrl && !failed && <a className="briefing-media" href={briefing.sourceUrl} target="_blank" rel="noreferrer">
        <img src={briefing.imageUrl} alt={briefing.title} loading="lazy" onError={() => setFailed(true)} />
        <span className="media-open"><ArrowUpRight size={18} /></span>
      </a>}
      <div className="briefing-copy">
        <div className="briefing-overline"><span>{topic}</span>{briefing.publishedAt && <time dateTime={briefing.publishedAt}>{new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "Asia/Shanghai" }).format(new Date(briefing.publishedAt))}</time>}</div>
        <h2><a href={briefing.sourceUrl} target="_blank" rel="noreferrer">{briefing.title}<ArrowUpRight size={16} /></a></h2>
        <p>{briefing.summary}</p>
        <a className="briefing-source" href={briefing.sourceUrl} target="_blank" rel="noreferrer">{briefing.source}<ExternalLink size={12} /></a>
      </div>
    </article>
  );
}

export default function HomePage() {
  const [data, setData] = useState<WeeklyResponse>(initial);
  const [tab, setTab] = useState<"projects" | "briefings">("projects");
  const [language, setLanguage] = useState("");
  const [domain, setDomain] = useState("");
  const [minStars, setMinStars] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (data.week) params.set("week", data.week);
      if (language) params.set("language", language);
      if (domain) params.set("domain", domain);
      if (minStars) params.set("minStars", minStars);
      if (query.trim()) params.set("q", query.trim());
      try {
        const response = await fetch(`/api/weekly?${params}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("暂时无法读取数据");
        setData(await response.json() as WeeklyResponse);
        setError("");
      } catch (fetchError) {
        if (fetchError instanceof DOMException && fetchError.name === "AbortError") return;
        setError(fetchError instanceof Error ? fetchError.message : "读取失败");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 140);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [language, domain, minStars, query, data.week]);

  const visibleProjects = data.projects.slice(0, 3);
  const rankedProjects = data.projects.slice(3);

  function selectWeek(direction: -1 | 1) {
    const index = data.weeks.indexOf(data.week);
    const next = data.weeks[index + direction];
    if (next) setData((current) => ({ ...current, week: next }));
  }

  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Signal Weekly">
          <span className="brand-mark"><span /><span /><span /></span>
          <span>Signal Weekly</span>
        </a>
        <nav className="main-nav" aria-label="主导航">
          <button className={tab === "projects" ? "active" : ""} onClick={() => setTab("projects")}>项目</button>
          <button className={tab === "briefings" ? "active" : ""} onClick={() => setTab("briefings")}>简报</button>
        </nav>
        <div className="top-actions"><span className="edition-dot" title="每周更新" /><a href="https://github.com/trending?since=weekly" target="_blank" rel="noreferrer" aria-label="GitHub Trending"><Github size={19} /></a></div>
      </header>

      <div className="page-wrap">
        <section className="page-heading">
          <div>
            <span className="overline">SIGNAL WEEKLY{data.demo && <i>演示</i>}</span>
            <h1>{tab === "projects" ? "GitHub 周榜" : "科技简报"}</h1>
          </div>
          <div className="week-control">
            <button onClick={() => selectWeek(-1)} disabled={!data.weeks[data.weeks.indexOf(data.week) + 1]} aria-label="上一周"><ChevronLeft size={18} /></button>
            <span><CalendarDays size={15} />{dateLabel(data.week)}</span>
            <button onClick={() => selectWeek(1)} disabled={!data.weeks[data.weeks.indexOf(data.week) - 1]} aria-label="下一周"><ChevronRight size={18} /></button>
          </div>
        </section>

        <section className="toolbar" aria-label="筛选">
          <label className="search-control"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索" aria-label="搜索" />{query && <button onClick={() => setQuery("")} aria-label="清除搜索"><X size={14} /></button>}</label>
          {tab === "projects" && <label className="filter-control"><select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="语言"><option value="">所有语言</option>{data.languages.map((item) => <option key={item} value={item}>{item}</option>)}</select><ChevronDownIcon /></label>}
          <label className="filter-control"><select value={domain} onChange={(event) => setDomain(event.target.value)} aria-label="领域"><option value="">所有领域</option>{DOMAINS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select><ChevronDownIcon /></label>
          {tab === "projects" && <label className="star-filter"><Star size={14} /><input inputMode="numeric" value={minStars} onChange={(event) => setMinStars(event.target.value.replace(/\D/g, ""))} placeholder="最低总 Stars" aria-label="最低总 Stars" /></label>}
        </section>

        {error && <p className="error-message">{error}</p>}
        <div className={`content-area ${loading ? "is-loading" : ""}`}>
          {tab === "projects" ? <>
            <section className="feature-section">
              <div className="section-title"><h2>本周上升</h2><span>{data.projects.length.toString().padStart(2, "0")}</span></div>
              {visibleProjects.length ? <div className="project-grid">{visibleProjects.map((project, index) => <ProjectFeature key={project.id} project={project} index={index} />)}</div> : <div className="empty-state">暂无项目</div>}
            </section>
            {rankedProjects.length > 0 && <section className="rank-section">
              <div className="section-title"><h2>完整榜单</h2><span>本周新增 Stars</span></div>
              <div className="rank-list">{rankedProjects.map((project, index) => <RankRow key={project.id} project={project} index={index + 3} />)}</div>
            </section>}
          </> : <section className="briefing-section">
            <div className="section-title"><h2>本周要闻</h2><span>{data.briefings.length.toString().padStart(2, "0")}</span></div>
            {data.briefings.length ? <div className="briefing-grid">{data.briefings.map((briefing) => <BriefingFeature key={briefing.id} briefing={briefing} />)}</div> : <div className="empty-state">暂无简报</div>}
          </section>}
        </div>

        <footer className="page-footer"><span>© 2026 Signal Weekly</span><span>周一 09:00 SGT</span></footer>
      </div>
    </main>
  );
}

function ChevronDownIcon() {
  return <svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.5 3.5 3 3.5-3" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
