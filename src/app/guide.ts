import type { Project } from "@/lib/types";
const guides: Record<string, string> = {
  "nextlevelbuilder/ui-ux-pro-max-skill": "让 AI 搭配界面字体与配色",
  "kalil0321/reverse-api-engineer": "把网页操作转成 API 客户端",
  "Thysrael/Horizon": "从海量资讯里筛出值得读的新闻",
  "BitterSecurity/Decepticon": "自动化安全团队的渗透测试流程",
  "NVIDIA/NOCA": "用自然语言操作桌面和浏览器",
  "Panniantong/Agent-Reach": "让 AI 跨平台查找公开内容",
  "Leonxlnx/cinetic": "用代码制作产品发布短片",
  "0x0funky/agent-sprite-forge": "从文字生成游戏角色与动作",
  "google/GNM": "用参数调整三维人体模型",
  "opendatalab/MinerU": "把复杂 PDF 转成可编辑的文档",
  "hacksider/Deep-Live-Cam": "实时替换视频中的人脸",
  "HKUDS/Vibe-Trading": "用智能体辅助交易研究",
  "sergebulaev/linkedin-skills": "辅助撰写 LinkedIn 帖子",
  "fastrepl/anarlog": "在本地整理会议笔记",
  "google/or-tools": "优化路线规划与任务排班",
  "Gamer92000/echo-dot-assist": "把 Echo 音箱接入 Home Assistant",
  "mlflow/mlflow": "记录和管理机器学习实验",
  "anthropics/sandbox-runtime": "隔离运行本地程序",
  "fursonek/smooth": "自定义 Windows 开始菜单和窗口切换",
  "yetone/alma": "在桌面管理 AI 智能体",
  "anomalyco/bloodshot": "用代码编排电影画面",
  "context-dot-dev/blood-browser": "在后台解析和浏览网页",
  "everettjf/PocketNT": "在安卓设备上运行 Windows 程序",
  "zhinea/tinydroid": "用轻量模拟器运行安卓应用",
  "rysana-os/ftlc": "编译 C 和 C++ 程序",
};
export const purpose = (p: Project) =>
  guides[p.id] || p.purpose || p.description || p.name;
const categories: [string, RegExp, string][] = [
  [
    "设计创作",
    /设计|视频|电影|排版|游戏|人脸|三维|design|video|film|sprite|image/i,
    "设计师和创作者",
  ],
  [
    "阅读研究",
    /新闻|搜索|查找|资讯|论文|文档|研究|PDF|search|news|research/i,
    "经常阅读、查资料的人",
  ],
  [
    "日常效率",
    /会议|笔记|桌面|窗口|音箱|日程|安卓|办公|meeting|note|desktop|windows/i,
    "需要简化日常操作的人",
  ],
  [
    "开发工具",
    /代码|API|编译|程序|开发|测试|模型|机器学习|终端|runtime|browser|github|cli\b|agent/i,
    "开发者和技术团队",
  ],
];
export const filters = categories.map((c) => c[0]);
export function group(p: Project) {
  return categories.find(([, r]) => r.test(purpose(p) + " " + p.description));
}
