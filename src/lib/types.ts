export type Photo = { key: string; label: string; link: string };
export type Lens = {
  question: string;
  answer: string;
  counter: string;
  watch: string;
  links: { id: string; quote: string }[];
};
export type Project = {
  trial?: string;
  tasks?: string[];
  usedReadme?: boolean;
  photo?: Photo;
  id: string;
  name: string;
  owner: string;
  description: string;
  audience?: string;
  example?: string;
  caution?: string;
  purpose?: string;
  history?: number[];
  language: string;
  domain: string;
  totalStars: number;
  weeklyStars: number;
  url: string;
  topics: string[];
  week: string;
};

export type Briefing = {
  change?: string;
  previous?: {
    title: string;
    publishedAt: string;
    source: string;
    sourceUrl: string;
  };
  photo?: Photo;
  region?: "cn" | "world";
  why?: string;
  effect?: string;
  watch?: string;
  related?: { source: string; sourceUrl: string }[];
  conflict?: boolean;
  originalTitle?: string;
  id: string;
  title: string;
  summary: string;
  topic: string;
  source: string;
  sourceUrl: string;
  channel?: "tech" | "china" | "finance" | "global";
  imageUrl?: string | null;
  publishedAt: string | null;
  week: string;
};

export type WeeklyData = {
  week: string;
  projects: Project[];
  briefings: Briefing[];
  languages: string[];
  updatedAt: string;
  demo: boolean;
};

export const TOPICS = [
  { id: "ai", label: "人工智能" },
  { id: "robotics", label: "机器人" },
  { id: "embodied-ai", label: "具身智能" },
  { id: "semiconductors", label: "半导体" },
  { id: "consumer-electronics", label: "消费电子" },
  { id: "materials", label: "材料" },
] as const;

export const DOMAINS = [
  { id: "ai", label: "AI" },
  { id: "robotics", label: "机器人" },
  { id: "embodied-ai", label: "具身智能" },
  { id: "semiconductors", label: "半导体" },
  { id: "consumer-electronics", label: "消费电子" },
  { id: "materials", label: "材料" },
  { id: "developer-tools", label: "开发工具" },
  { id: "finance", label: "金融" },
  { id: "data", label: "数据" },
  { id: "other", label: "其他" },
] as const;

export function labelForDomain(id: string) {
  return DOMAINS.find((domain) => domain.id === id)?.label ?? "其他";
}

export function formatCompact(value: number) {
  return new Intl.NumberFormat("zh-CN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}
