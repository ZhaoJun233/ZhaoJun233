#!/usr/bin/env node
/**
 * Minimalist Editorial GitHub Profile Telemetry SVG Generator
 * Shared desktop and mobile layouts (Dark & Light)
 *
 * Motion choreography ported from Motion Prompt (MIT License (c) 2026 Shohei Ohtaki):
 *   - Motion Prompt #004 (Line draw) · https://showheyohtaki.github.io/motion-prompt/#004
 *   - Motion Prompt #005 (Mask reveal) · https://showheyohtaki.github.io/motion-prompt/#005
 *   - Motion Prompt #230 (Combo chart bar/stagger timing) · https://showheyohtaki.github.io/motion-prompt/#230
 *   - Motion Prompt #232 (100% stacked bar) · https://showheyohtaki.github.io/motion-prompt/#232
 */

import fs from "node:fs/promises";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "ZhaoJun233";
const DISPLAY_ALIAS = process.env.PROFILE_ALIAS || "233昭";
const TAGLINE = process.env.PROFILE_TAGLINE || "在代码与海风之间记录生活";
const SITE_LABEL = process.env.PROFILE_SITE || "zhao233.xyz";
const UTC_OFFSET = Number(process.env.UTC_OFFSET ?? "8");
const TOKEN = process.env.ACCESS_TOKEN || process.env.GITHUB_TOKEN || "";
const OUT_DIR = path.resolve(process.env.OUT_DIR || "assets/profile");

if (!TOKEN) {
  console.error("Missing GITHUB_TOKEN or ACCESS_TOKEN environment variable.");
  process.exit(1);
}

const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
const FONT_MONO =
  "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

/**
 * Disciplined Monochrome + Single Sea-Blue Accent palette
 * (Inspired by Motion Prompt diagram kit tonal restraint: neutral steps + single signature blue)
 */
const THEMES = {
  dark: {
    name: "dark",
    bgStart: "#0D1117",
    bgEnd: "#0F141B",
    sheen: "#58B4FF",
    sheenOpacity: 0.06,
    border: "rgba(240, 246, 252, 0.11)",
    topHighlight: "rgba(248, 250, 252, 0.08)",
    divider: "rgba(240, 246, 252, 0.08)",
    grid: "rgba(240, 246, 252, 0.055)",
    baseline: "rgba(240, 246, 252, 0.16)",
    textPrimary: "#F3F6FA",
    textSecondary: "#9CA7B8",
    textMuted: "#96A8BD",
    accent: "#58B4FF",
    areaTopOpacity: 0.14,
    dotInner: "#0D1117",
    track: "rgba(240, 246, 252, 0.07)",
    barLow: "rgba(148, 163, 184, 0.20)",
    barActive: "rgba(226, 232, 240, 0.56)",
    barPeak: "#58B4FF",
    langTones: ["#58B4FF", "#93C5FD", "#CBD5E1", "#94A3B8", "#6E7E94", "#4D5B6E"],
  },
  light: {
    name: "light",
    bgStart: "#FFFFFF",
    bgEnd: "#FAFBFD",
    sheen: "#0F6CBD",
    sheenOpacity: 0.045,
    border: "rgba(15, 23, 42, 0.10)",
    topHighlight: "rgba(255, 255, 255, 0.92)",
    divider: "rgba(15, 23, 42, 0.08)",
    grid: "rgba(15, 23, 42, 0.055)",
    baseline: "rgba(15, 23, 42, 0.18)",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    textMuted: "#546B82",
    accent: "#0F6CBD",
    areaTopOpacity: 0.10,
    dotInner: "#FFFFFF",
    track: "rgba(15, 23, 42, 0.07)",
    barLow: "rgba(15, 23, 42, 0.12)",
    barActive: "rgba(15, 23, 42, 0.40)",
    barPeak: "#0F6CBD",
    langTones: ["#0F6CBD", "#5B9BF0", "#334155", "#64748B", "#94A3B8", "#CBD5E1"],
  },
};

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function round(n, digits = 2) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

async function fetchTelemetry(login) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        login
        createdAt
        followers { totalCount }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalRepositoryContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: PUSHED_AT, direction: DESC}) {
          totalCount
          nodes {
            name
            stargazerCount
            languages(first: 8, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node { name color }
              }
            }
            defaultBranchRef {
              target {
                ... on Commit {
                  history(first: 60) {
                    nodes {
                      committedDate
                      author {
                        user { login }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "ZhaoJun233-Profile-SVG-Generator",
    },
    body: JSON.stringify({ query, variables: { login } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${await res.text()}`);
  }
  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  // 1. Monthly contributions over the last 12 months
  const days = user.contributionsCollection.contributionCalendar.weeks.flatMap(
    (w) => w.contributionDays
  );
  const monthMap = new Map();
  for (const d of days) {
    const key = d.date.slice(0, 7);
    monthMap.set(key, (monthMap.get(key) || 0) + d.contributionCount);
  }
  const sortedMonths = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12);

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthly = sortedMonths.map(([ym, count]) => {
    const [year, m] = ym.split("-");
    return {
      ym,
      year,
      label: monthNames[Number(m) - 1],
      count,
    };
  });

  // 2. Language byte totals & UTC+8 hourly commit buckets across non-fork owned repos
  const langBytes = new Map();
  let totalStars = 0;
  const hourBuckets = new Array(24).fill(0);
  const seenCommits = new Set();

  for (const repo of user.repositories.nodes || []) {
    totalStars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name || !edge.size) continue;
      langBytes.set(name, (langBytes.get(name) || 0) + edge.size);
    }
    const commits = repo.defaultBranchRef?.target?.history?.nodes || [];
    for (const c of commits) {
      if (!c?.committedDate) continue;
      if (c.author?.user?.login && c.author.user.login.toLowerCase() !== login.toLowerCase()) {
        continue;
      }
      const dedupKey = `${repo.name}:${c.committedDate}`;
      if (seenCommits.has(dedupKey)) continue;
      seenCommits.add(dedupKey);
      const dt = new Date(c.committedDate);
      if (Number.isNaN(dt.getTime())) continue;
      const localHour = (dt.getUTCHours() + UTC_OFFSET + 24) % 24;
      hourBuckets[localHour] += 1;
    }
  }

  const totalBytes = [...langBytes.values()].reduce((a, b) => a + b, 0) || 1;
  const sortedLangs = [...langBytes.entries()].sort((a, b) => b[1] - a[1]);
  const topLangs = sortedLangs.slice(0, 5).map(([name, bytes]) => ({
    name,
    bytes,
    pct: (bytes / totalBytes) * 100,
  }));
  const otherBytes = sortedLangs.slice(5).reduce((sum, [, b]) => sum + b, 0);
  if (otherBytes > 0 && (otherBytes / totalBytes) * 100 >= 0.4) {
    topLangs.push({
      name: "Other",
      bytes: otherBytes,
      pct: (otherBytes / totalBytes) * 100,
    });
  }
  const pctSum = topLangs.reduce((s, item) => s + item.pct, 0) || 100;
  for (const item of topLangs) {
    item.normPct = (item.pct / pctSum) * 100;
  }

  // 3. Active days & longest streak in the last 365 days
  let activeDays = 0;
  let longestStreak = 0;
  let curStreak = 0;
  for (const d of days) {
    if (d.contributionCount > 0) {
      activeDays += 1;
      curStreak += 1;
      if (curStreak > longestStreak) longestStreak = curStreak;
    } else {
      curStreak = 0;
    }
  }

  return {
    login: user.login,
    sinceYear: new Date(user.createdAt).getUTCFullYear(),
    followers: user.followers.totalCount,
    totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
    commits: user.contributionsCollection.totalCommitContributions,
    prs: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    repos: user.repositories.totalCount,
    stars: totalStars,
    activeDays,
    longestStreak,
    monthly,
    languages: topLangs,
    hourBuckets,
    sampledCommits: hourBuckets.reduce((a, b) => a + b, 0),
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

/**
 * Smooth Catmull-Rom to Cubic Bezier SVG path + approximate arc length for exact stroke-dasharray
 */
function buildSmoothCurve(points, minY, maxY) {
  if (points.length === 0) return { d: "", length: 0 };
  if (points.length === 1) return { d: `M ${round(points[0][0])} ${round(points[0][1])}`, length: 1 };

  const clampY = (y) => Math.max(minY, Math.min(maxY, y));
  const segs = [];
  let d = `M ${round(points[0][0])} ${round(points[0][1])}`;
  let length = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = clampY(p1[1] + (p2[1] - p0[1]) / 6);
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = clampY(p2[1] - (p3[1] - p1[1]) / 6);

    d += ` C ${round(cp1x)} ${round(cp1y)}, ${round(cp2x)} ${round(cp2y)}, ${round(p2[0])} ${round(p2[1])}`;
    segs.push([p1, [cp1x, cp1y], [cp2x, cp2y], p2]);
  }

  for (const [p0, p1, p2, p3] of segs) {
    let prev = p0;
    for (let s = 1; s <= 16; s++) {
      const t = s / 16;
      const mt = 1 - t;
      const x = mt ** 3 * p0[0] + 3 * mt ** 2 * t * p1[0] + 3 * mt * t ** 2 * p2[0] + t ** 3 * p3[0];
      const y = mt ** 3 * p0[1] + 3 * mt ** 2 * t * p1[1] + 3 * mt * t ** 2 * p2[1] + t ** 3 * p3[1];
      length += Math.hypot(x - prev[0], y - prev[1]);
      prev = [x, y];
    }
  }

  return { d, length: Math.ceil(length) };
}

// GitHub rewrites color-scheme sources, so the narrow SVG handles its own colors.
function mobileTheme() {
  const theme = { name: "mobile" };
  const overrides = [];
  function variable(key, light, dark) {
    overrides.push(`--${key}: ${dark};`);
    return `var(--${key}, ${light})`;
  }

  for (const [key, light] of Object.entries(THEMES.light)) {
    if (key === "name") continue;
    const dark = THEMES.dark[key];
    theme[key] = Array.isArray(light)
      ? light.map((value, i) => variable(key + i, value, dark[i]))
      : variable(key, light, dark);
  }
  theme.css = `@media (prefers-color-scheme: dark) {
      :root { ${overrides.join(" ")} }
    }`;
  return theme;
}

function renderTelemetrySheet(data, t) {
  const mobile = t.name === "mobile";
  const W = mobile ? 432 : 888;
  const H = mobile ? 680 : 516;
  const M = mobile ? 24 : 48;
  const RIGHT = W - M;
  const COL_RIGHT_X = mobile ? M : 456;
  const LEFT_END = mobile ? RIGHT : 416;
  const labelSize = mobile ? 14 : 12;
  const dividers = mobile ? [206, 364, 517] : [236, 338];

  // Monthly contributions (#004)
  const chartX0 = COL_RIGHT_X;
  const chartX1 = RIGHT;
  const chartW = chartX1 - chartX0; // 384
  const chartTop = mobile ? 66 : 88;
  const chartBottom = chartTop + 98;
  const chartH = chartBottom - chartTop; // 98

  const months = data.monthly;
  const maxMonthVal = Math.max(...months.map((m) => m.count), 10);
  const niceMax = Math.ceil(maxMonthVal / 50) * 50 || maxMonthVal;

  let peakIdx = 0;
  months.forEach((m, i) => {
    if (m.count >= months[peakIdx].count) peakIdx = i;
  });

  const pts = months.map((m, i) => {
    const x = chartX0 + (chartW * i) / Math.max(months.length - 1, 1);
    const y = chartBottom - (m.count / niceMax) * chartH;
    return [x, y];
  });

  const { d: curvePath, length: curveLen } = buildSmoothCurve(pts, chartTop - 1, chartBottom);
  const areaPath = `${curvePath} L ${round(pts[pts.length - 1][0])} ${chartBottom} L ${round(pts[0][0])} ${chartBottom} Z`;
  const peak = pts[peakIdx];
  const peakMonth = months[peakIdx];
  const ringR = 8.5;
  const ringLen = Math.ceil(2 * Math.PI * ringR);

  // Clean unboxed typographic callout beside peak point
  const peakPlaceLeft = peak[0] > chartX0 + chartW * 0.55;
  const peakLabelX = peakPlaceLeft ? peak[0] - 16 : peak[0] + 16;
  const peakLabelAnchor = peakPlaceLeft ? "end" : "start";
  const peakLabelY = Math.max(chartTop - 6, Math.min(peak[1] + 3.5, chartBottom - 20));

  const gridLines = [0.5, 1]
    .map((f) => {
      const y = round(chartBottom - chartH * f);
      return `<line x1="${chartX0}" y1="${y}" x2="${chartX1}" y2="${y}" stroke="${t.grid}" stroke-width="1" />`;
    })
    .join("\n    ");

  const monthLabels = months
    .map((m, i) => {
      if (i % 2 !== 0) return "";
      const x = round(pts[i][0]);
      const isPeak = i === peakIdx;
      const anchor = i === 0 ? "start" : "middle";
      return `<text x="${x}" y="${chartBottom + 20}" text-anchor="${anchor}" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="${isPeak ? "600" : "400"}" fill="${isPeak ? t.accent : t.textMuted}">${esc(m.label)}</text>`;
    })
    .filter(Boolean)
    .join("\n    ");

  // Activity metrics
  const kpis = [
    { label: "COMMITS", value: fmtNum(data.commits) },
    { label: "PULL REQUESTS", value: fmtNum(data.prs) },
    { label: "ISSUES", value: fmtNum(data.issues) },
    { label: "STARS", value: fmtNum(data.stars) },
    { label: "REPOS", value: fmtNum(data.repos) },
    { label: "STREAK", value: `${data.longestStreak}d` },
  ];

  const kpiSvg = kpis
    .map((item, idx) => {
      const x = M + 136 * (mobile ? idx % 3 : idx);
      const y = mobile ? 236 + Math.floor(idx / 3) * 72 : 274;
      const delay = round(0.55 + idx * 0.06, 2);
      return `
    <g class="kpi-item" style="animation-delay: ${delay}s;">
      <text x="${x}" y="${y}" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="500" letter-spacing="0.5" fill="${t.textMuted}">${item.label}</text>
      <text x="${x}" y="${y + 35}" font-family="${FONT_SANS}" font-size="28" font-weight="600" letter-spacing="-0.8" fill="${t.textPrimary}">${esc(item.value)}</text>
    </g>`;
    })
    .join("");

  // Language distribution (#232)
  const langBarX = M;
  const langBarW = LEFT_END - M;
  const langBarY = mobile ? 416 : 390;
  const langBarH = 7;
  const langs = data.languages.slice(0, 6);
  const segGap = 2;
  const usableLangW = langBarW - Math.max(langs.length - 1, 0) * segGap;
  const minSegW = 6;
  const rawWidths = langs.map((l) => Math.max(minSegW, (usableLangW * l.normPct) / 100));
  const excessW = rawWidths.reduce((a, b) => a + b, 0) - usableLangW;
  if (excessW > 0 && rawWidths.length > 0) {
    // Absorb small-segment floor padding proportionally from segments well above minSegW
    const flexTotal = rawWidths.reduce((s, w) => s + Math.max(0, w - minSegW), 0) || 1;
    for (let i = 0; i < rawWidths.length; i++) {
      const flex = Math.max(0, rawWidths[i] - minSegW);
      rawWidths[i] -= (flex / flexTotal) * excessW;
    }
  }

  let curLangX = langBarX;
  const stackedSegments = langs
    .map((lang, idx) => {
      const isLast = idx === langs.length - 1;
      const segW = isLast ? Math.max(minSegW, langBarX + langBarW - curLangX) : rawWidths[idx];
      const col = t.langTones[idx % t.langTones.length];
      const el = `<rect x="${round(curLangX)}" y="${langBarY}" width="${round(segW)}" height="${langBarH}" rx="1.5" fill="${col}" />`;
      curLangX += segW + segGap;
      return el;
    })
    .join("\n      ");

  const legendCols = [
    { x: M, endX: M + 170 },
    { x: M + 198, endX: LEFT_END },
  ];

  const legendSvg = langs
    .map((lang, idx) => {
      const colIdx = idx % 2;
      const rowIdx = Math.floor(idx / 2);
      const { x, endX } = legendCols[colIdx];
      const y = langBarY + 31 + rowIdx * 23;
      const col = t.langTones[idx % t.langTones.length];
      const delay = round(1.30 + idx * 0.04, 2);
      return `
    <g class="legend-fade" style="animation-delay: ${delay}s;">
      <circle cx="${x + 3.5}" cy="${y - 3.5}" r="3" fill="${col}" />
      <text x="${x + 14}" y="${y}" font-family="${FONT_SANS}" font-size="${labelSize + 1}" font-weight="500" fill="${idx === 0 ? t.textPrimary : t.textSecondary}">${esc(lang.name)}</text>
      <text x="${endX}" y="${y}" text-anchor="end" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="500" fill="${t.textMuted}">${lang.pct.toFixed(1)}%</text>
    </g>`;
    })
    .join("");

  // Hourly commit activity (#230)
  const buckets = data.hourBuckets;
  const maxHourVal = Math.max(...buckets, 1);
  let peakHour = 0;
  buckets.forEach((v, h) => {
    if (v > buckets[peakHour]) peakHour = h;
  });

  const rhyX0 = COL_RIGHT_X;
  const rhyX1 = RIGHT;
  const rhyW = rhyX1 - rhyX0; // 384 = 24 * 16 exact
  const rhySlot = rhyW / 24; // 16
  const rhyBw = 8;
  const rhyTop = mobile ? 571 : 392;
  const rhyFloor = rhyTop + 58;
  const rhyH = rhyFloor - rhyTop; // 58

  const barsSvg = buckets
    .map((v, h) => {
      const cx = rhyX0 + rhySlot * (h + 0.5);
      const bx = round(cx - rhyBw / 2);
      const bh = v === 0 ? 2 : Math.max(4, round((v / maxHourVal) * (rhyH - 4)));
      const by = round(rhyFloor - bh);
      const isPeak = h === peakHour;
      const fill = isPeak ? t.barPeak : v >= maxHourVal * 0.5 ? t.barActive : t.barLow;
      const delay = round(0.95 + h * 0.025, 3);
      const peakDot = isPeak
        ? `
      <circle class="peak-dot-fade" cx="${round(cx)}" cy="${round(by - 6)}" r="2" fill="${t.accent}" />`
        : "";
      return `
      <rect class="rhy-bar" x="${bx}" y="${by}" width="${rhyBw}" height="${bh}" rx="2" fill="${fill}" style="animation-delay: ${delay}s;" />${peakDot}`;
    })
    .join("");

  const tickHours = [0, 6, 12, 18, 23];
  const hourTicksSvg = tickHours
    .map((h) => {
      const cx = round(rhyX0 + rhySlot * (h + 0.5));
      const anchor = h === 0 ? "start" : h === 23 ? "end" : "middle";
      const tx = h === 0 ? rhyX0 : h === 23 ? rhyX1 : cx;
      return `<text x="${tx}" y="${rhyFloor + 20}" text-anchor="${anchor}" font-family="${FONT_MONO}" font-size="${labelSize}" fill="${t.textMuted}">${String(h).padStart(2, "0")}</text>`;
    })
    .join("\n    ");

  return `<!-- Motion Prompt #004 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#004 -->
<!-- Motion Prompt #005 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#005 -->
<!-- Motion Prompt #230 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#230 -->
<!-- Motion Prompt #232 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#232 -->
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-label="${esc(data.login)} GitHub telemetry overview, updated ${data.updatedAt}">
  <defs>
    <linearGradient id="sheetBg" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgStart}" />
      <stop offset="100%" stop-color="${t.bgEnd}" />
    </linearGradient>
    <radialGradient id="topSheen" cx="76%" cy="8%" r="58%">
      <stop offset="0%" stop-color="${t.sheen}" stop-opacity="${t.sheenOpacity}" />
      <stop offset="100%" stop-color="${t.sheen}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="ruleGrad" x1="${M}" y1="0" x2="${M + 264}" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.accent}" />
      <stop offset="62%" stop-color="${t.accent}" stop-opacity="0.35" />
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="areaGrad" x1="0" y1="${chartTop}" x2="0" y2="${chartBottom}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="${t.areaTopOpacity}" />
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0" />
    </linearGradient>
    <clipPath id="sheetClip">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" />
    </clipPath>
    <!-- #005 Mask reveal clip regions above & below divider (y = 128) -->
    <clipPath id="clipTitleUp">
      <rect x="${M - 4}" y="70" width="350" height="56" />
    </clipPath>
    <clipPath id="clipSubDown">
      <rect x="${M - 4}" y="131" width="350" height="32" />
    </clipPath>
    <!-- #004 Synced left-to-right sweep clip for curve area -->
    <clipPath id="clipAreaSweep">
      <rect class="area-sweep" x="${chartX0}" y="${chartTop - 4}" width="${chartW + 2}" height="${chartH + 6}" />
    </clipPath>
    <!-- #232 100% stacked bar reveal clip -->
    <clipPath id="clipLangStack">
      <rect class="lang-reveal" x="${langBarX}" y="${langBarY - 1}" width="${langBarW}" height="${langBarH + 2}" rx="3.5" />
    </clipPath>
  </defs>

  <style><![CDATA[${t.css ? `\n    ${t.css}` : ""}
    /* #005 Mask reveal (play once and stay: rule 0.08-0.48s eIO, title 0.22-0.87s eOut5, sub 0.38-0.98s eOut5) */
    @keyframes ruleExpand {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    @keyframes maskSlideUp {
      from { transform: translateY(52px); }
      to { transform: translateY(0); }
    }
    @keyframes maskSlideDown {
      from { transform: translateY(-28px); }
      to { transform: translateY(0); }
    }
    .mask-rule {
      transform-box: fill-box;
      transform-origin: left center;
      animation: ruleExpand 0.40s cubic-bezier(0.65, 0, 0.35, 1) 0.08s both;
    }
    .mask-title {
      animation: maskSlideUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.22s both;
    }
    .mask-sub {
      animation: maskSlideDown 0.60s cubic-bezier(0.22, 1, 0.36, 1) 0.38s both;
    }

    /* #004 Line draw (play once and stay: curve 0.35-1.70s eIO, peak ring 1.72-2.22s eIO) */
    @keyframes drawCurve {
      from { stroke-dashoffset: ${curveLen}; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes sweepX {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    @keyframes drawRing {
      from { stroke-dashoffset: ${ringLen}; opacity: 0; }
      12% { opacity: 1; }
      to { stroke-dashoffset: 0; opacity: 1; }
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .curve-draw {
      stroke-dasharray: ${curveLen};
      animation: drawCurve 1.35s cubic-bezier(0.65, 0, 0.35, 1) 0.35s both;
    }
    .area-sweep {
      transform-box: fill-box;
      transform-origin: left center;
      animation: sweepX 1.35s cubic-bezier(0.65, 0, 0.35, 1) 0.35s both;
    }
    .area-fade {
      animation: fadeIn 0.70s cubic-bezier(0.33, 1, 0.68, 1) 0.45s both;
    }
    .peak-ring {
      stroke-dasharray: ${ringLen};
      animation: drawRing 0.50s cubic-bezier(0.65, 0, 0.35, 1) 1.72s both;
    }
    .peak-label {
      animation: fadeIn 0.35s cubic-bezier(0.33, 1, 0.68, 1) 1.85s both;
    }

    /* #230 Staggered ease-out (0.36s cubic-bezier(0.33, 1, 0.68, 1)) */
    @keyframes kpiSettle {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes barRise {
      from { transform: scaleY(0); opacity: 0.25; }
      to { transform: scaleY(1); opacity: 1; }
    }
    .kpi-item {
      animation: kpiSettle 0.36s cubic-bezier(0.33, 1, 0.68, 1) both;
    }
    .rhy-bar {
      transform-box: fill-box;
      transform-origin: center bottom;
      animation: barRise 0.36s cubic-bezier(0.33, 1, 0.68, 1) both;
    }
    .peak-dot-fade {
      animation: fadeIn 0.30s ease-out 1.85s both;
    }

    /* #232 100% stacked bar (0.70s eIO left-to-right fill, 0.25s legend fade) */
    .lang-reveal {
      transform-box: fill-box;
      transform-origin: left center;
      animation: sweepX 0.70s cubic-bezier(0.65, 0, 0.35, 1) 0.90s both;
    }
    .legend-fade {
      animation: fadeIn 0.25s ease-out both;
    }
    .meta-fade {
      animation: fadeIn 0.45s cubic-bezier(0.33, 1, 0.68, 1) 0.72s both;
    }

    @media (prefers-reduced-motion: reduce) {
      .mask-rule, .mask-title, .mask-sub, .curve-draw, .area-sweep, .area-fade,
      .peak-ring, .peak-label, .kpi-item, .rhy-bar, .peak-dot-fade,
      .lang-reveal, .legend-fade, .meta-fade {
        animation: none !important;
        stroke-dashoffset: 0 !important;
        transform: none !important;
        opacity: 1 !important;
      }
    }
  ]]></style>

  <!-- Architectural frame -->
  <g clip-path="url(#sheetClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#sheetBg)" />
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#topSheen)" />
    <line x1="20" y1="1.2" x2="${W - 20}" y2="1.2" stroke="${t.topHighlight}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" stroke="${t.border}" stroke-width="1" />

  ${dividers.map(y => `<line x1="${M}" y1="${y}" x2="${RIGHT}" y2="${y}" stroke="${t.divider}" />`).join("\n  ")}

${mobile ? "" : `  <g>
    <text x="${M}" y="58" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="500" letter-spacing="1" fill="${t.textMuted}">PROFILE · SINCE ${data.sinceYear} · UTC+${UTC_OFFSET}</text>

    <g clip-path="url(#clipTitleUp)">
      <text class="mask-title" x="${M}" y="114" font-family="${FONT_SANS}" font-size="38" font-weight="700" letter-spacing="-1.2" fill="${t.textPrimary}">${esc(data.login)}</text>
    </g>

    <rect class="mask-rule" x="${M}" y="128" width="264" height="1.5" rx="0.75" fill="url(#ruleGrad)" />

    <g clip-path="url(#clipSubDown)">
      <text class="mask-sub" x="${M}" y="153" font-family="${FONT_SANS}" font-size="13.5" font-weight="400" fill="${t.textSecondary}">${esc(TAGLINE)}</text>
    </g>

    <g class="meta-fade">
      <text x="${M}" y="206" font-family="${FONT_MONO}" font-size="11" fill="${t.textMuted}"><tspan font-family="${FONT_SANS}" font-size="11.5" font-weight="500">${esc(DISPLAY_ALIAS)}</tspan><tspan dx="10">·</tspan><tspan dx="10" font-weight="500" fill="${t.accent}">${esc(SITE_LABEL)}</tspan><tspan dx="10">·</tspan><tspan dx="10" font-size="10.5">${data.followers} followers</tspan></text>
    </g>
  </g>`}
  <g>
    <text x="${chartX0}" y="${chartTop - 30}" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="500" letter-spacing="0.5" fill="${t.textMuted}">12-MONTH ACTIVITY</text>
    <text x="${chartX1}" y="${chartTop - 30}" text-anchor="end" font-family="${FONT_MONO}" font-size="${labelSize}" fill="${t.textMuted}"><tspan font-weight="700" fill="${t.textPrimary}">${fmtNum(data.totalContributions)}</tspan> contributions · ${data.activeDays}d</text>

    ${gridLines}
    <line x1="${chartX0}" y1="${chartBottom}" x2="${chartX1}" y2="${chartBottom}" stroke="${t.baseline}" stroke-width="1" />

    <g clip-path="url(#clipAreaSweep)">
      <path class="area-fade" d="${areaPath}" fill="url(#areaGrad)" />
    </g>

    <path class="curve-draw" d="${curvePath}" stroke="${t.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Minimal peak emphasis (#004) -->
    <circle class="peak-label" cx="${round(peak[0])}" cy="${round(peak[1])}" r="3.4" fill="${t.accent}" stroke="${t.dotInner}" stroke-width="1.6" />
    <circle class="peak-ring" cx="${round(peak[0])}" cy="${round(peak[1])}" r="${ringR}" stroke="${t.accent}" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round" transform="rotate(-90 ${round(peak[0])} ${round(peak[1])})" />
    <text class="peak-label" x="${round(peakLabelX)}" y="${round(peakLabelY)}" text-anchor="${peakLabelAnchor}" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="600" fill="${t.textPrimary}">${esc(peakMonth.label)} · ${fmtNum(peakMonth.count)}</text>

    ${monthLabels}
  </g>

  <g>${kpiSvg}
  </g>

  <g>
    <text x="${M}" y="${langBarY - 20}" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="500" letter-spacing="0.5" fill="${t.textMuted}">LANGUAGES</text>
    <text x="${LEFT_END}" y="${langBarY - 20}" text-anchor="end" font-family="${FONT_MONO}" font-size="${labelSize}" fill="${t.textMuted}">OWNED REPOS</text>

    <rect x="${langBarX}" y="${langBarY}" width="${langBarW}" height="${langBarH}" rx="3.5" fill="${t.track}" />
    <g clip-path="url(#clipLangStack)">
      ${stackedSegments}
    </g>${legendSvg}

    <text x="${rhyX0}" y="${rhyTop - 22}" font-family="${FONT_MONO}" font-size="${labelSize}" font-weight="500" letter-spacing="0.5" fill="${t.textMuted}">CODING RHYTHM · UTC+${UTC_OFFSET}</text>
    <text x="${rhyX1}" y="${rhyTop - 22}" text-anchor="end" font-family="${FONT_MONO}" font-size="${labelSize}" fill="${t.textMuted}">PEAK <tspan font-weight="700" fill="${t.accent}">${String(peakHour).padStart(2, "0")}:00</tspan></text>

    <line x1="${rhyX0}" y1="${rhyFloor}" x2="${rhyX1}" y2="${rhyFloor}" stroke="${t.baseline}" stroke-width="1" />
    <g>${barsSvg}
    </g>
    ${hourTicksSvg}
  </g>
</svg>`;
}

async function main() {
  const data = await fetchTelemetry(USERNAME);
  await fs.mkdir(OUT_DIR, { recursive: true });

  const themes = [THEMES.dark, THEMES.light, mobileTheme()];
  for (const theme of themes) {
    const target = path.join(OUT_DIR, `telemetry-${theme.name}.svg`);
    await fs.writeFile(target, renderTelemetrySheet(data, theme), "utf8");
  }

  console.log(
    `Generated ${themes.length} SVGs for ${data.login} (${data.totalContributions} contributions, ${data.sampledCommits} sampled commits).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
