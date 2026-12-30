import { useId } from "react";
import { Art } from "./Art";
import type { Project, Briefing } from "@/lib/types";

const kinds = [
  "shield",
  "desktop",
  "network",
  "design",
  "orbit",
  "code",
  "radar",
  "chip",
  "sound",
  "motion",
  "finance",
  "wave",
] as const;
type Kind = (typeof kinds)[number];
export function theme(x: Project | Briefing): Kind {
  const s = "name" in x ? x.name + " " + x.description : x.title;
  const patterns: [Kind, RegExp][] = [
    ["shield", /安全|渗透|sandbox|security|隐私/i],
    ["desktop", /桌面|noca|系统|桌面|window|电脑|linux/i],
    ["network", /社交平台|agent-reach|网络|互联|协议/i],
    ["design", /ui-ux|界面|排版|design system/i],
    ["finance", /金融|融资|市场|股|银行|投资|收入|基金|财报/],
    ["orbit", /航天|火箭|太空|卫星|space|NASA|月球/i],
    ["radar", /Horizon|搜索|监控|安全|新闻|媒体|雷达|搜索|渗透|reach/i],
    ["motion", /视频|电影|游戏|视觉|film|video|sprite/i],
    ["sound", /语音|音频|音乐|声音|audio|voice|通话|echo/i],
    ["code", /api|代码|开发|编译|程序|终端|命令行|browser|code|linux/i],
    ["chip", /模型|芯片|手机|硬件|机器人|显卡|gpu|处理器|设备|计算机/i],
  ];
  return patterns.find(([, r]) => r.test(s))?.[0] ?? "wave";
}
export function sequence(items: (Project | Briefing)[]) {
  const used = new Set<Kind>();
  return items.map((x) => {
    const k = theme(x);
    const options: Kind[] = [k, "wave", "network", "chip", "code", "radar"];
    const next = options.find((v) => !used.has(v)) ?? k;
    used.add(next);
    return next;
  });
}
const colors: Record<Kind, string> = {
  shield: "#7c4aff",
  desktop: "#307dfa",
  network: "#1a997e",
  design: "#7142ff",
  orbit: "#1760df",
  code: "#ff6329",
  radar: "#00b5a5",
  chip: "#3858f4",
  motion: "#e7366f",
  finance: "#139c70",
  sound: "#dc5b10",
  wave: "#7343bf",
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export function Cover({ kind }: { kind: Kind }) {
  const id = useId().replace(/:/g, "");
  const paint = (n: string) => "url(#" + id + n + ")";
  const c = colors[kind];
  return (
    <div
      aria-hidden="true"
      className={"cover " + kind}
      style={{
        background:
          "radial-gradient(ellipse closest-side," + c + "aa, transparent 100%)",
      }}
    >
      {kind === "wave" ? (
        <Art variant={2} priority />
      ) : (
        <svg viewBox="0 0 800 600" fill="none" focusable="false">
          <defs>
            <linearGradient id={id + "glass"} x2=".94" y2=".8">
              <stop stopColor="white" />
              <stop offset=".19" stopColor={c} />
              <stop offset=".56" stopColor="#0f1026" />
              <stop offset=".92" stopColor={c} />
              <stop offset="1" stopColor="white" />
            </linearGradient>
            <linearGradient id={id + "ink"} x2=".25" y2="1">
              <stop stopColor={c} />
              <stop offset="1" stopColor="#080910" />
            </linearGradient>
            <linearGradient id={id + "foil"} x2="1" y2=".6">
              <stop stopColor="#fafafa" />
              <stop offset=".2" stopColor="#7b8294" />
              <stop offset=".49" stopColor="#ecfaff" />
              <stop offset=".7" stopColor="#343646" />
              <stop offset="1" stopColor="#dfe6fa" />
            </linearGradient>
            <radialGradient id={id + "planet"} cx=".32" cy=".17" r=".82">
              <stop stopColor="#669ff9" />
              <stop offset=".3" stopColor="#17326b" />
              <stop offset=".72" stopColor="#06091b" />
              <stop offset="1" stopColor="#010204" />
            </radialGradient>
            <filter id={id + "blur"} x="-.8" y="-.8" width="2.6" height="2.6">
              <feGaussianBlur stdDeviation="14" />
            </filter>
          </defs>
          {kind === "shield" && (
            <g transform="rotate(12 400 300)">
              {range(10).map((i) => (
                <path
                  key={i}
                  transform={"translate(" + i * 4 + " -" + i * 2 + ")"}
                  d="M360 100L550 170V306Q550 448 360 542Q170 448 170 306V170Z"
                  fill={i === 9 ? paint("glass") : "#170645"}
                  stroke={paint("foil")}
                  strokeWidth="3"
                />
              ))}
              <path
                d="M327 292v-32a70 70 0 0 1 140 0v32"
                stroke={paint("foil")}
                strokeWidth="21"
              />
              <rect
                x="305"
                y="270"
                width="184"
                height="130"
                rx="25"
                fill={paint("foil")}
              />
              <circle cx="397" cy="325" r="18" fill="#200852" />
              <path d="M397 323v44" stroke="#200852" strokeWidth="14" />
            </g>
          )}
          {kind === "desktop" && (
            <g transform="translate(400 295) rotate(-9)">
              {range(3).map((i) => (
                <g
                  key={i}
                  transform={
                    "translate(" + (i - 1) * 48 + " " + (i - 1) * 48 + ")"
                  }
                >
                  <rect
                    x="-218"
                    y="-152"
                    width="436"
                    height="304"
                    rx="22"
                    fill={paint(i === 2 ? "ink" : "glass")}
                    stroke="white"
                    strokeWidth="3"
                  />
                  <path d="M-217 -98H217" stroke="white" />
                  {range(3).map((j) => (
                    <circle
                      key={j}
                      cx={-188 + j * 18}
                      cy="-124"
                      r="5"
                      fill="white"
                    />
                  ))}
                </g>
              ))}
              <path
                d="M337 158L168 83L220 256L249 189L309 263L345 233L281 166Z"
                fill="white"
                stroke="#090e20"
                strokeWidth="6"
              />
            </g>
          )}
          {kind === "network" && (
            <g transform="translate(400 300) rotate(31)">
              {range(6).map((i) => (
                <g key={i} transform={"rotate(" + 60 * i + ")"}>
                  <path
                    d="M0 0V-196L170 -98L0 0"
                    stroke="#80ffdc"
                    strokeWidth="4"
                  />
                  <circle
                    cy="-196"
                    r="46"
                    fill={paint("glass")}
                    stroke="#defff8"
                    strokeWidth="2"
                  />
                </g>
              ))}
              <circle
                r="93"
                fill={paint("glass")}
                stroke="white"
                strokeWidth="3"
              />
            </g>
          )}
          {kind === "design" && (
            <g transform="translate(409 305) rotate(-12)">
              {["#ff672f", "#fcabbe", "#bd9dff"].map((v, i) => (
                <g key={i} transform={"rotate(" + (i - 2) * 18 + " -140 165)"}>
                  <rect
                    x="-140"
                    y="-185"
                    rx="28"
                    width="300"
                    height="380"
                    fill="#0006"
                    filter={paint("blur")}
                  />
                  <rect
                    x="-150"
                    y="-200"
                    rx="26"
                    width="300"
                    height="390"
                    stroke="#fff9"
                    strokeWidth="2"
                    fill={v}
                  />
                  <path d="M-149 -119H149 M-149 110H149" stroke="#180a3999" />
                  <circle cx="-103" cy="-157" r="13" fill="black" />
                  <circle cx="-78" cy="-157" r="13" stroke="black" />
                </g>
              ))}
              <text
                x="-127"
                y="59"
                fill="#100721"
                fontFamily="Georgia,serif"
                fontSize="176"
                letterSpacing="-13"
              >
                Aa
              </text>
              {["#181325", "#6230fc", "#fcfbfd", "#f7e121"].map((v, i) => (
                <circle key={i} cx={-98 + i * 35} cy="150" r="22" fill={v} />
              ))}
            </g>
          )}
          {kind === "design" && (
            <g transform="translate(500 354) rotate(-10)">
              <path
                d="M0 0L166 77L96 98L61 169Z"
                fill="black"
                stroke="#fff"
                strokeWidth="10"
                strokeLinejoin="round"
              />
            </g>
          )}
          {kind === "orbit" && (
            <g transform="rotate(-21 400 300)">
              {range(125).map((i) => (
                <circle
                  key={i}
                  cx={(i * 71) % 800}
                  cy={(i * i * 47) % 600}
                  r={(i % 4) * 0.56}
                  fill="#ffffff99"
                />
              ))}
              <circle
                cx="400"
                cy="300"
                r="193"
                stroke="#38bdff"
                filter={paint("blur")}
                strokeWidth="12"
              />
              <circle
                cx="400"
                cy="300"
                r="192"
                fill={paint("planet")}
                stroke={paint("foil")}
                strokeWidth="3"
              />
              {range(20).map((i) => (
                <path
                  key={i}
                  d={
                    "M205 234 A" +
                    (330 + i * 2) +
                    " " +
                    (80 + i) +
                    " 0 1 0 595 234"
                  }
                  stroke={i % 4 ? "#84ccff80" : "white"}
                  strokeWidth={i % 4 ? 1 : 2}
                />
              ))}
              <circle cx="652" cy="182" r="35" fill={paint("planet")} />
            </g>
          )}
          {kind === "radar" && (
            <g transform="translate(400 300)">
              {range(10).map((i) => (
                <circle
                  key={i}
                  r={26 + i * 23}
                  stroke={i % 3 ? "#90ffe749" : "#78ffdfaa"}
                />
              ))}
              {range(120).map((i) => (
                <path
                  key={i}
                  transform={"rotate(" + i * 3 + ")"}
                  d={"M0 -248v" + (i % 5 ? 6 : 17)}
                  stroke="#afffef"
                />
              ))}
              {range(70).map((i) => (
                <path
                  key={i}
                  transform={"rotate(" + (i - 25) + ")"}
                  d="M0 0L0 -230L-5 -230Z"
                  opacity={i / 100}
                  fill="#57ffd5"
                />
              ))}
              <path d="M0 0L165 -165" stroke="white" strokeWidth="3" />
              {[
                [92, -99],
                [-25, 80],
                [121, 70],
                [-150, -20],
              ].map(([x, y]) => (
                <g key={x}>
                  <circle cx={x} cy={y} r="15" stroke="#aaffef" />
                  <circle cx={x} cy={y} r="7" fill="white" />
                </g>
              ))}
            </g>
          )}
          {kind === "chip" && (
            <g transform="translate(400 315) scale(1 .72) rotate(-38)">
              {range(4).map((j) => (
                <g key={j} transform={"rotate(" + 90 * j + ")"}>
                  {range(24).map((i) => (
                    <path
                      key={i}
                      transform={"translate(" + (i - 11.5) * 13 + ")"}
                      d="M0 -140v-75l28 -30v-94"
                      stroke={paint("foil")}
                      strokeWidth="3"
                      opacity=".58"
                    />
                  ))}
                </g>
              ))}
              {range(12).map((i) => (
                <rect
                  key={i}
                  x={-186 + i * 3}
                  y={-168 - i * 4}
                  width="356"
                  height="356"
                  rx="32"
                  fill={i === 11 ? paint("ink") : "#121426"}
                  stroke={paint("foil")}
                  strokeWidth="3"
                />
              ))}
              <rect
                x="-135"
                y="-188"
                width="310"
                height="310"
                rx="23"
                stroke="#aacdff"
                strokeWidth="3"
              />
              {range(12).map((i) => (
                <rect
                  key={i}
                  x={-95 + i * 15}
                  y={-136 + (i % 3) * 15}
                  width="82"
                  height="130"
                  rx="15"
                  fill={paint("glass")}
                  stroke="#ddf"
                  opacity=".83"
                />
              ))}
            </g>
          )}
          {kind === "code" && (
            <g transform="translate(407 307) skewY(-9)">
              {range(3).map((i) => (
                <rect
                  key={i}
                  x={-260 + i * 32}
                  y={-225 + i * 32}
                  width="451"
                  height="339"
                  rx="29"
                  fill={i === 2 ? "#15100f" : paint("ink")}
                  stroke="#ffd4aa"
                  strokeWidth="2"
                />
              ))}
              {range(3).map((i) => (
                <circle
                  key={i}
                  cx={-159 + i * 22}
                  cy="-123"
                  r="6"
                  fill="#ffa76b"
                />
              ))}
              <path d="M-195 -87H255" stroke="#ffffff42" />
              <path
                d="M-77 -30L-139 35L-77 100M128 -30L190 35L128 100M64 -44L-11 114"
                stroke={paint("foil")}
                strokeWidth="25"
                strokeLinejoin="round"
              />
            </g>
          )}
          {kind === "motion" &&
            range(22).map((i) => (
              <path
                key={i}
                transform={
                  "translate(" +
                  (i * 10 - 104) +
                  " 0) rotate(" +
                  (i - 21) * 1.3 +
                  " 400 300)"
                }
                d="M276 118Q276 77 312 98L613 272Q657 300 613 328L312 502Q276 523 276 482Z"
                fill={i === 21 ? paint("glass") : "#32051d"}
                stroke={i % 2 ? "#ffbfd6" : "#f42368"}
                strokeWidth="3"
              />
            ))}
          {kind === "sound" &&
            range(39).map((i) => {
              const h =
                16 +
                Math.pow(Math.sin(i * 0.29), 2) * 312 +
                53 * Math.cos(i * 0.6);
              return (
                <rect
                  key={i}
                  x={115 + 15 * i}
                  y={300 - h / 2}
                  height={h}
                  width="11"
                  fill={paint("glass")}
                  rx="6"
                />
              );
            })}
          {kind === "finance" && (
            <g transform="translate(144 454) skewY(-8)">
              {[100, 165, 136, 214, 296, 256, 354].map((h, i) => (
                <g key={i} transform={"translate(" + i * 72 + ")"}>
                  <rect
                    y={-h}
                    width="54"
                    height={h}
                    fill={paint("ink")}
                    stroke="#98ffda"
                  />
                  <path d={"M0 " + -h + "l19 -15h54l-19 15Z"} fill="#c1ffe5" />
                  <path d={"M54 0l19 -15v-" + h + "l-19 15Z"} fill="#19f7b1" />
                </g>
              ))}
            </g>
          )}
        </svg>
      )}
    </div>
  );
}
