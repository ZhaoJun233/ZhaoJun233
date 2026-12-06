#!/usr/bin/env node
/**
 * Custom GitHub Profile Animated Telemetry SVG Generator
 * Motion choreography ported from Motion Prompt (MIT License (c) 2026 Shohei Ohtaki):
 *   - Motion Prompt #004 (Line draw) · https://showheyohtaki.github.io/motion-prompt/#004
 *   - Motion Prompt #005 (Mask reveal) · https://showheyohtaki.github.io/motion-prompt/#005
 *   - Motion Prompt #095 (Animated gradient) · https://showheyohtaki.github.io/motion-prompt/#095
 *   - Motion Prompt #230 (Combo chart) · https://showheyohtaki.github.io/motion-prompt/#230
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

const THEMES = {
  dark: {
    name: "dark",
    bgStart: "#0D1117",
    bgEnd: "#111827",
    surface: "rgba(30, 41, 59, 0.42)",
    border: "rgba(148, 163, 184, 0.18)",
    topHighlight: "rgba(248, 250, 252, 0.08)",
    divider: "rgba(148, 163, 184, 0.12)",
    grid: "rgba(148, 163, 184, 0.11)",
    axis: "rgba(148, 163, 184, 0.34)",
    textPrimary: "#F1F5F9",
    textSecondary: "#94A3B8",
    textMuted: "#64748B",
    accent: "#38BDF8",
    accentSoft: "rgba(56, 189, 248, 0.24)",
    accentBar: "#38BDF8",
    accentBarMuted: "rgba(56, 189, 248, 0.28)",
    coral: "#FB7185",
    indigo: "#818CF8",
    mint: "#34D399",
    amber: "#FBBF24",
    track: "rgba(148, 163, 184, 0.14)",
    pillBg: "rgba(56, 189, 248, 0.10)",
    pillBorder: "rgba(56, 189, 248, 0.24)",
    dotInner: "#0D1117",
    blob1: "#38BDF8",
    blob2: "#FB7185",
    blob3: "#6366F1",
    blob4: "#2DD4BF",
    blobOpacity: 0.20,
    langPalette: ["#38BDF8", "#818CF8", "#34D399", "#FBBF24", "#FB7185", "#64748B"],
  },
  light: {
    name: "light",
    bgStart: "#FFFFFF",
    bgEnd: "#F8FAFC",
    surface: "rgba(241, 245, 249, 0.72)",
    border: "rgba(15, 23, 42, 0.11)",
    topHighlight: "rgba(255, 255, 255, 0.90)",
    divider: "rgba(15, 23, 42, 0.08)",
    grid: "rgba(15, 23, 42, 0.07)",
    axis: "rgba(15, 23, 42, 0.28)",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    textMuted: "#64748B",
    accent: "#0284C7",
    accentSoft: "rgba(2, 132, 199, 0.18)",
    accentBar: "#0284C7",
    accentBarMuted: "rgba(2, 132, 199, 0.24)",
    coral: "#E11D48",
    indigo: "#4F46E5",
    mint: "#059669",
    amber: "#D97706",
    track: "rgba(15, 23, 42, 0.08)",
    pillBg: "rgba(2, 132, 199, 0.08)",
    pillBorder: "rgba(2, 132, 199, 0.22)",
    dotInner: "#FFFFFF",
    blob1: "#38BDF8",
    blob2: "#FB923C",
    blob3: "#818CF8",
    blob4: "#2DD4BF",
    blobOpacity: 0.18,
    langPalette: ["#0284C7", "#4F46E5", "#059669", "#D97706", "#E11D48", "#64748B"],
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
    const key = d.date.slice(0, 7); // YYYY-MM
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

  // 2. Language byte totals across non-fork owned repositories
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
  // Normalize percentages so stacked bar fills 100% cleanly
  const pctSum = topLangs.reduce((s, item) => s + item.pct, 0) || 100;
  for (const item of topLangs) {
    item.normPct = (item.pct / pctSum) * 100;
  }

  // Active days & longest streak in the last 365 days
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

  // Numerical arc length via 16 subdivisions per cubic segment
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

/**
 * Generates CSS elliptical orbit keyframes faithfully ported from Motion Prompt #095
 * Cycle: 4.8s, ellipse radii (ax, ay), phase ph (radians)
 */
function orbitKeyframes(name, ax, ay, ph) {
  const steps = 12;
  const lines = [];
  for (let i = 0; i <= steps; i++) {
    const pct = round((i / steps) * 100, 2);
    const a = (i / steps) * Math.PI * 2 + ph;
    const dx = round(ax * Math.cos(a), 1);
    const dy = round(ay * Math.sin(a), 1);
    lines.push(`  ${pct}% { transform: translate(${dx}px, ${dy}px); }`);
  }
  return `@keyframes ${name} {\n${lines.join("\n")}\n}`;
}

/**
 * Card 1 (840 x 220): Hero Identity + 12-Month Contribution Curve
 * Ports: #095 Animated gradient + #005 Mask reveal + #004 Line draw
 */
function renderHeroActivity(data, t) {
  const W = 840;
  const H = 220;

  // Chart geometry on the right half
  const chartX0 = 368;
  const chartX1 = 804;
  const chartTop = 66;
  const chartBottom = 176;
  const chartW = chartX1 - chartX0;
  const chartH = chartBottom - chartTop;

  const months = data.monthly;
  const maxVal = Math.max(...months.map((m) => m.count), 10);
  const niceMax = Math.ceil(maxVal / 50) * 50 || maxVal;

  let peakIdx = 0;
  months.forEach((m, i) => {
    if (m.count >= months[peakIdx].count) peakIdx = i;
  });

  const pts = months.map((m, i) => {
    const x = chartX0 + (chartW * i) / Math.max(months.length - 1, 1);
    const y = chartBottom - (m.count / niceMax) * chartH;
    return [x, y];
  });

  const { d: curvePath, length: curveLen } = buildSmoothCurve(pts, chartTop - 2, chartBottom);
  const areaPath = `${curvePath} L ${round(pts[pts.length - 1][0])} ${chartBottom} L ${round(pts[0][0])} ${chartBottom} Z`;
  const axisLen = Math.ceil(chartH + chartW);
  const peak = pts[peakIdx];
  const peakMonth = months[peakIdx];
  const ringR = 11;
  const ringLen = Math.ceil(2 * Math.PI * ringR);

  // Peak badge placement: sit neatly beside or cleanly below top header (>= y=44)
  const badgeW = 128;
  const placeLeft = peak[0] > chartX0 + chartW * 0.52;
  const badgeX = placeLeft
    ? Math.max(chartX0 + 8, peak[0] - badgeW - 18)
    : Math.min(chartX1 - badgeW, peak[0] + 18);
  const badgeY = Math.max(46, Math.min(peak[1] - 11, chartBottom - 36));

  // Y grid lines (3 subtle bands)
  const gridLines = [0.33, 0.66, 1].map((f) => {
    const y = round(chartBottom - chartH * f);
    const val = Math.round(niceMax * f);
    return `
      <line x1="${chartX0}" y1="${y}" x2="${chartX1}" y2="${y}" stroke="${t.grid}" stroke-width="1" stroke-dasharray="3 4" />
      <text x="${chartX0 - 10}" y="${y + 3}" text-anchor="end" font-family="${FONT_MONO}" font-size="9.5" fill="${t.textMuted}">${val}</text>
    `;
  }).join("");

  // X axis labels (every 2 months + last month)
  const xLabels = months
    .map((m, i) => {
      if (i % 2 !== 0 && i !== months.length - 1) return "";
      const x = round(pts[i][0]);
      const isPeak = i === peakIdx;
      return `<text x="${x}" y="${chartBottom + 18}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10" font-weight="${isPeak ? "600" : "400"}" fill="${isPeak ? t.accent : t.textMuted}">${esc(m.label)}</text>`;
    })
    .join("");

  return `<!-- Motion Prompt #095 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#095 -->
<!-- Motion Prompt #005 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#005 -->
<!-- Motion Prompt #004 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#004 -->
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-label="${esc(data.login)} contribution activity">
  <defs>
    <linearGradient id="cardBg" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgStart}" />
      <stop offset="100%" stop-color="${t.bgEnd}" />
    </linearGradient>
    <linearGradient id="ruleGrad" x1="34" y1="0" x2="278" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.accent}" />
      <stop offset="68%" stop-color="${t.indigo}" />
      <stop offset="100%" stop-color="${t.coral}" stop-opacity="0.2" />
    </linearGradient>
    <linearGradient id="lineGrad" x1="${chartX0}" y1="0" x2="${chartX1}" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.indigo}" />
      <stop offset="52%" stop-color="${t.accent}" />
      <stop offset="100%" stop-color="${t.mint}" />
    </linearGradient>
    <linearGradient id="areaGrad" x1="0" y1="${chartTop}" x2="0" y2="${chartBottom}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="${t.name === "dark" ? "0.26" : "0.18"}" />
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0.00" />
    </linearGradient>
    <radialGradient id="b1" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${t.blob1}" stop-opacity="${t.blobOpacity}" />
      <stop offset="100%" stop-color="${t.blob1}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="b2" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${t.blob2}" stop-opacity="${round(t.blobOpacity * 0.78, 3)}" />
      <stop offset="100%" stop-color="${t.blob2}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="b3" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${t.blob3}" stop-opacity="${round(t.blobOpacity * 0.85, 3)}" />
      <stop offset="100%" stop-color="${t.blob3}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="b4" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${t.blob4}" stop-opacity="${round(t.blobOpacity * 0.72, 3)}" />
      <stop offset="100%" stop-color="${t.blob4}" stop-opacity="0" />
    </radialGradient>
    <clipPath id="cardClip">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" />
    </clipPath>
    <!-- #005 Mask reveal clip regions above & below the divider line (y = 109) -->
    <clipPath id="clipTitleUp">
      <rect x="30" y="54" width="290" height="52" />
    </clipPath>
    <clipPath id="clipSubDown">
      <rect x="30" y="112" width="290" height="32" />
    </clipPath>
    <!-- Synced left-to-right clip so gradient area never races ahead of the #004 curve tip -->
    <clipPath id="clipAreaSweep">
      <rect class="area-sweep" x="${chartX0}" y="${chartTop - 6}" width="${chartW + 2}" height="${chartH + 8}" />
    </clipPath>
  </defs>

  <style><![CDATA[
    /* #095 Animated gradient (4.8s seamless elliptical orbits, start phases 0, 2.1, 4.2, 1.0 rad) */
    ${orbitKeyframes("drift1", 56, 24, 0)}
    ${orbitKeyframes("drift2", 48, 30, 2.1)}
    ${orbitKeyframes("drift3", 62, 24, 4.2)}
    ${orbitKeyframes("drift4", 40, 28, 1.0)}
    .blob-1 { animation: drift1 9.6s linear infinite; }
    .blob-2 { animation: drift2 9.6s linear infinite; }
    .blob-3 { animation: drift3 9.6s linear infinite; }
    .blob-4 { animation: drift4 9.6s linear infinite; }

    /* #005 Mask reveal (play once and stay: divider 0.1-0.5s eIO, title 0.35-1.0s eOut5, sub 0.55-1.15s eOut5) */
    @keyframes ruleExpand {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    @keyframes maskSlideUp {
      from { transform: translateY(48px); }
      to { transform: translateY(0); }
    }
    @keyframes maskSlideDown {
      from { transform: translateY(-28px); }
      to { transform: translateY(0); }
    }
    .mask-rule {
      transform-box: fill-box;
      transform-origin: left center;
      animation: ruleExpand 0.40s cubic-bezier(0.65, 0, 0.35, 1) 0.10s both;
    }
    .mask-title {
      animation: maskSlideUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.35s both;
    }
    .mask-sub {
      animation: maskSlideDown 0.60s cubic-bezier(0.22, 1, 0.36, 1) 0.55s both;
    }

    /* #004 Line draw (play once and stay: axes 0.08-0.70s, curve 0.40-1.95s eIO, peak ring 2.20-2.80s eIO) */
    @keyframes drawAxis {
      from { stroke-dashoffset: ${axisLen}; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes drawCurve {
      from { stroke-dashoffset: ${curveLen}; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes drawRing {
      from { stroke-dashoffset: ${ringLen}; opacity: 0; }
      10% { opacity: 1; }
      to { stroke-dashoffset: 0; opacity: 1; }
    }
    @keyframes pulseDot {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }
    .axis-draw {
      stroke-dasharray: ${axisLen};
      animation: drawAxis 0.62s cubic-bezier(0.65, 0, 0.35, 1) 0.08s both;
    }
    .curve-draw {
      stroke-dasharray: ${curveLen};
      animation: drawCurve 1.55s cubic-bezier(0.65, 0, 0.35, 1) 0.40s both;
    }
    @keyframes sweepX {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    .area-sweep {
      transform-box: fill-box;
      transform-origin: left center;
      animation: sweepX 1.55s cubic-bezier(0.65, 0, 0.35, 1) 0.40s both;
    }
    .area-fade {
      animation: fadeIn 0.80s cubic-bezier(0.33, 1, 0.68, 1) 0.55s both;
    }
    .peak-ring {
      stroke-dasharray: ${ringLen};
      animation: drawRing 0.60s cubic-bezier(0.65, 0, 0.35, 1) 2.20s both;
    }
    .peak-badge {
      animation: fadeIn 0.40s cubic-bezier(0.33, 1, 0.68, 1) 2.35s both;
    }
    .meta-fade {
      animation: fadeIn 0.50s cubic-bezier(0.33, 1, 0.68, 1) 0.90s both;
    }
    .live-dot {
      animation: pulseDot 3.2s ease-in-out infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      .blob-1, .blob-2, .blob-3, .blob-4, .mask-rule, .mask-title, .mask-sub,
      .axis-draw, .curve-draw, .area-sweep, .area-fade, .peak-ring, .peak-badge, .meta-fade, .live-dot {
        animation: none !important;
        stroke-dashoffset: 0 !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  ]]></style>

  <!-- Card frame & ambient gradient canvas -->
  <g clip-path="url(#cardClip)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#cardBg)" />
    <circle class="blob-1" cx="136" cy="54" r="196" fill="url(#b1)" />
    <circle class="blob-2" cx="290" cy="184" r="170" fill="url(#b2)" />
    <circle class="blob-3" cx="628" cy="48" r="210" fill="url(#b3)" />
    <circle class="blob-4" cx="760" cy="178" r="175" fill="url(#b4)" />
    <line x1="20" y1="1.2" x2="${W - 20}" y2="1.2" stroke="${t.topHighlight}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" stroke="${t.border}" stroke-width="1" />

  <!-- Subtle vertical divider separating identity & trend chart -->
  <line x1="330" y1="28" x2="330" y2="${H - 28}" stroke="${t.divider}" stroke-width="1" />

  <!-- Left panel: Identity + Mask Reveal -->
  <g>
    <rect x="34" y="26" width="174" height="22" rx="11" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1" />
    <circle class="live-dot" cx="47" cy="37" r="3" fill="${t.accent}" />
    <text x="58" y="40.5" font-family="${FONT_MONO}" font-size="9.5" font-weight="500" letter-spacing="0.9" fill="${t.accent}">TELEMETRY · UTC+${UTC_OFFSET}</text>

    <g clip-path="url(#clipTitleUp)">
      <g class="mask-title">
        <text x="34" y="96" font-family="${FONT_SANS}" font-size="29" font-weight="700" letter-spacing="-0.6" fill="${t.textPrimary}">${esc(data.login)}</text>
        <text x="214" y="95" font-family="${FONT_SANS}" font-size="14" font-weight="500" fill="${t.textMuted}">${esc(DISPLAY_ALIAS)}</text>
      </g>
    </g>

    <rect class="mask-rule" x="34" y="108" width="256" height="2" rx="1" fill="url(#ruleGrad)" />

    <g clip-path="url(#clipSubDown)">
      <text class="mask-sub" x="34" y="131" font-family="${FONT_SANS}" font-size="13" font-weight="400" fill="${t.textSecondary}">${esc(TAGLINE)}</text>
    </g>

    <!-- Compact bottom metadata -->
    <g class="meta-fade">
      <text x="34" y="168" font-family="${FONT_MONO}" font-size="10" letter-spacing="0.8" fill="${t.textMuted}">12M CONTRIBUTIONS</text>
      <text x="34" y="191" font-family="${FONT_MONO}" font-size="21" font-weight="700" fill="${t.textPrimary}">${fmtNum(data.totalContributions)}</text>
      <text x="176" y="168" font-family="${FONT_MONO}" font-size="10" letter-spacing="0.8" fill="${t.textMuted}">SITE</text>
      <text x="176" y="190" font-family="${FONT_MONO}" font-size="12.5" font-weight="500" fill="${t.accent}">${esc(SITE_LABEL)}</text>
    </g>
  </g>

  <!-- Right panel: 12-Month Contribution Curve (#004 Line Draw) -->
  <g>
    <text x="${chartX0}" y="34" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.textSecondary}">CONTRIBUTION CADENCE</text>
    <text x="${chartX1}" y="34" text-anchor="end" font-family="${FONT_MONO}" font-size="10" fill="${t.textMuted}">LAST 12 MONTHS · ${data.activeDays} ACTIVE DAYS</text>

    ${gridLines}

    <!-- L-shaped axis -->
    <path class="axis-draw" d="M ${chartX0} ${chartTop - 4} L ${chartX0} ${chartBottom} L ${chartX1} ${chartBottom}" stroke="${t.axis}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Area gradient fill synced with curve sweep -->
    <g clip-path="url(#clipAreaSweep)">
      <path class="area-fade" d="${areaPath}" fill="url(#areaGrad)" />
    </g>

    <!-- Main smooth curve -->
    <path class="curve-draw" d="${curvePath}" stroke="url(#lineGrad)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Peak marker ring (drawn clockwise from top, #004) -->
    <circle class="peak-badge" cx="${round(peak[0])}" cy="${round(peak[1])}" r="4" fill="${t.coral}" stroke="${t.dotInner}" stroke-width="1.8" />
    <circle class="peak-ring" cx="${round(peak[0])}" cy="${round(peak[1])}" r="${ringR}" stroke="${t.coral}" stroke-width="1.8" stroke-linecap="round" transform="rotate(-90 ${round(peak[0])} ${round(peak[1])})" />

    <!-- Peak callout pill -->
    <g class="peak-badge">
      <rect x="${round(badgeX)}" y="${round(badgeY)}" width="${badgeW}" height="22" rx="11" fill="${t.surface}" stroke="${t.border}" stroke-width="1" />
      <text x="${round(badgeX + badgeW / 2)}" y="${round(badgeY + 14.5)}" text-anchor="middle" font-family="${FONT_MONO}" font-size="10" font-weight="600" fill="${t.textPrimary}">PEAK ${esc(peakMonth.label)} · ${fmtNum(peakMonth.count)}</text>
    </g>

    ${xLabels}
  </g>
</svg>`;
}

/**
 * Card 2 (412 x 238): Core Activity Telemetry Ledger (2x3 crisp numeric grid)
 */
function renderTelemetryOverview(data, t) {
  const W = 412;
  const H = 238;

  const items = [
    { label: "COMMITS", value: fmtNum(data.commits), sub: "Past 12 months", color: t.accent, icon: "M5 12h14M12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" },
    { label: "PULL REQUESTS", value: fmtNum(data.prs), sub: "Opened & merged", color: t.indigo, icon: "M6 5v14M18 9v10M6 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM14 6h2a2 2 0 0 1 2 2v1" },
    { label: "ISSUES", value: fmtNum(data.issues), sub: "Tracked & filed", color: t.coral, icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5v5m0 3.5h.01" },
    { label: "STARS EARNED", value: fmtNum(data.stars), sub: "Across owned repos", color: t.amber, icon: "M12 3l2.6 5.4 6 .9-4.3 4.2 1 6-5.3-2.8L6.7 19.5l1-6-4.3-4.2 6-.9L12 3z" },
    { label: "ORIGINAL REPOS", value: fmtNum(data.repos), sub: "Non-fork sources", color: t.mint, icon: "M4 6.5A2.5 2.5 0 0 1 6.5 4H20v16H6.5A2.5 2.5 0 0 1 4 17.5v-11zM4 17.5A2.5 2.5 0 0 1 6.5 15H20" },
    { label: "LONGEST STREAK", value: `${data.longestStreak}d`, sub: `${data.activeDays} active days`, color: t.accent, icon: "M13 3L4 14h7l-1 7 9-11h-7l1-7z" },
  ];

  const colX = [26, 214];
  const rowY = [64, 122, 180];

  const cells = items
    .map((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = colX[col];
      const y = rowY[row];
      const delay = round(0.32 + idx * 0.09, 2);
      return `
        <g class="metric-item" style="animation-delay: ${delay}s;">
          <rect x="${x}" y="${y}" width="172" height="48" rx="10" fill="${t.surface}" stroke="${t.divider}" stroke-width="1" />
          <rect x="${x}" y="${y + 11}" width="2.5" height="26" rx="1.25" fill="${item.color}" />
          <g transform="translate(${x + 12}, ${y + 9}) scale(0.58)">
            <path d="${item.icon}" stroke="${item.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          </g>
          <text x="${x + 30}" y="${y + 18}" font-family="${FONT_MONO}" font-size="9.2" font-weight="600" letter-spacing="0.7" fill="${t.textSecondary}">${item.label}</text>
          <text x="${x + 14}" y="${y + 40}" font-family="${FONT_MONO}" font-size="18.5" font-weight="700" fill="${t.textPrimary}">${esc(item.value)}</text>
          <text x="${x + 162}" y="${y + 39}" text-anchor="end" font-family="${FONT_SANS}" font-size="9.5" fill="${t.textMuted}">${esc(item.sub)}</text>
        </g>
      `;
    })
    .join("");

  return `<!-- Motion Prompt #230 stagger timing · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#230 -->
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-label="${esc(data.login)} activity telemetry overview">
  <defs>
    <linearGradient id="bgOv" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgStart}" />
      <stop offset="100%" stop-color="${t.bgEnd}" />
    </linearGradient>
    <clipPath id="clipOv">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" />
    </clipPath>
  </defs>

  <style><![CDATA[
    @keyframes metricIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .metric-item {
      animation: metricIn 0.36s cubic-bezier(0.33, 1, 0.68, 1) both;
    }
    @media (prefers-reduced-motion: reduce) {
      .metric-item { animation: none !important; opacity: 1 !important; transform: none !important; }
    }
  ]]></style>

  <g clip-path="url(#clipOv)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#bgOv)" />
    <line x1="20" y1="1.2" x2="${W - 20}" y2="1.2" stroke="${t.topHighlight}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" stroke="${t.border}" stroke-width="1" />

  <text x="26" y="34" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.textSecondary}">ACTIVITY LEDGER</text>
  <text x="${W - 26}" y="34" text-anchor="end" font-family="${FONT_MONO}" font-size="10" fill="${t.textMuted}">SINCE ${data.sinceYear} · ${data.followers} FOLLOWERS</text>
  <line x1="26" y1="48" x2="${W - 26}" y2="48" stroke="${t.divider}" stroke-width="1" />

  ${cells}
</svg>`;
}

/**
 * Card 3 (412 x 238): Language Spectrum
 * Ported from Motion Prompt #232 (100% stacked bar chart):
 *   - 2px segment gaps, 0.16s stagger, 0.70s cubic-bezier(0.65, 0, 0.35, 1) left-to-right fill,
 *     0.25s percent label fade-in at t0 + 0.75s
 */
function renderLanguageSpectrum(data, t) {
  const W = 412;
  const H = 238;
  const barX = 26;
  const barW = W - 52; // 360px
  const stackY = 62;
  const stackH = 12;

  const langs = data.languages.slice(0, 6);
  const gap = 2;
  const totalGaps = Math.max(langs.length - 1, 0) * gap;
  const usableW = barW - totalGaps;

  let curX = barX;
  const stackedSegments = langs
    .map((lang, idx) => {
      const segW = Math.max(4, (usableW * lang.normPct) / 100);
      const col = t.langPalette[idx % t.langPalette.length];
      const rx = idx === 0 || idx === langs.length - 1 ? 3 : 1.5;
      const el = `<rect x="${round(curX)}" y="${stackY}" width="${round(segW)}" height="${stackH}" rx="${rx}" fill="${col}" />`;
      curX += segW + gap;
      return el;
    })
    .join("");

  // Per-language horizontal progress rows below the 100% spectrum bar
  const rowStartY = 92;
  const rowGap = 23.5;
  const trackX = 128;
  const trackW = 204;

  const langRows = langs
    .map((lang, idx) => {
      const y = round(rowStartY + idx * rowGap);
      const col = t.langPalette[idx % t.langPalette.length];
      const fillW = Math.max(8, round((trackW * lang.pct) / 100));
      const t0 = round(0.40 + idx * 0.16, 2);
      const tPct = round(t0 + 0.65, 2);
      return `
        <g>
          <circle cx="${barX + 5}" cy="${y + 6}" r="3.5" fill="${col}" />
          <text x="${barX + 16}" y="${y + 9.5}" font-family="${FONT_SANS}" font-size="11.5" font-weight="500" fill="${t.textPrimary}">${esc(lang.name)}</text>
          <rect x="${trackX}" y="${y + 2}" width="${trackW}" height="8" rx="4" fill="${t.track}" />
          <rect class="lang-fill" x="${trackX}" y="${y + 2}" width="${fillW}" height="8" rx="4" fill="${col}" style="animation-delay: ${t0}s;" />
          <text class="pct-fade" x="${W - 26}" y="${y + 9.5}" text-anchor="end" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" fill="${t.textSecondary}" style="animation-delay: ${tPct}s;">${lang.pct.toFixed(1)}%</text>
        </g>
      `;
    })
    .join("");

  return `<!-- Motion Prompt #232 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#232 -->
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-label="${esc(data.login)} language spectrum">
  <defs>
    <linearGradient id="bgLang" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgStart}" />
      <stop offset="100%" stop-color="${t.bgEnd}" />
    </linearGradient>
    <clipPath id="clipLangCard">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" />
    </clipPath>
    <clipPath id="stackRevealClip">
      <rect class="stack-clip" x="${barX}" y="${stackY - 2}" width="${barW}" height="${stackH + 4}" rx="6" />
    </clipPath>
  </defs>

  <style><![CDATA[
    @keyframes barGrowX {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    @keyframes pctIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .stack-clip {
      transform-box: fill-box;
      transform-origin: left center;
      animation: barGrowX 0.70s cubic-bezier(0.65, 0, 0.35, 1) 0.24s both;
    }
    .lang-fill {
      transform-box: fill-box;
      transform-origin: left center;
      animation: barGrowX 0.70s cubic-bezier(0.65, 0, 0.35, 1) both;
    }
    .pct-fade {
      animation: pctIn 0.25s ease-out both;
    }
    @media (prefers-reduced-motion: reduce) {
      .stack-clip, .lang-fill, .pct-fade {
        animation: none !important;
        transform: none !important;
        opacity: 1 !important;
      }
    }
  ]]></style>

  <g clip-path="url(#clipLangCard)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#bgLang)" />
    <line x1="20" y1="1.2" x2="${W - 20}" y2="1.2" stroke="${t.topHighlight}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" stroke="${t.border}" stroke-width="1" />

  <text x="26" y="34" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.textSecondary}">LANGUAGE SPECTRUM</text>
  <text x="${W - 26}" y="34" text-anchor="end" font-family="${FONT_MONO}" font-size="10" fill="${t.textMuted}">OWNED REPOS · BYTES</text>
  <line x1="26" y1="48" x2="${W - 26}" y2="48" stroke="${t.divider}" stroke-width="1" />

  <!-- 100% stacked bar -->
  <rect x="${barX}" y="${stackY}" width="${barW}" height="${stackH}" rx="6" fill="${t.track}" />
  <g clip-path="url(#stackRevealClip)">
    ${stackedSegments}
  </g>

  <!-- Detailed rows -->
  ${langRows}
</svg>`;
}

/**
 * Card 4 (840 x 214): UTC+8 24-Hour Coding Rhythm (Combo Bar + Smoothed Trend Line)
 * Ported from Motion Prompt #230 (Combo chart):
 *   - Axes & 3 light grid lines stay; bars grow up over 0.36s ease-out cubic-bezier(0.33, 1, 0.68, 1);
 *   - Trend line draws left to right from 1.30s to 2.20s;
 *   - Ring markers pop in with easeOutBack cubic-bezier(0.34, 1.56, 0.64, 1)
 */
function renderCodingRhythm(data, t) {
  const W = 840;
  const H = 214;
  const buckets = data.hourBuckets;
  const total = data.sampledCommits || 1;
  const maxHourVal = Math.max(...buckets, 1);

  // Period breakdown (UTC+8) with Largest Remainder Method so percentages sum to 100%
  const rawPeriods = [
    { name: "深夜 00–05", hours: [0, 1, 2, 3, 4, 5] },
    { name: "上午 06–11", hours: [6, 7, 8, 9, 10, 11] },
    { name: "下午 12–17", hours: [12, 13, 14, 15, 16, 17] },
    { name: "夜晚 18–23", hours: [18, 19, 20, 21, 22, 23] },
  ].map((p) => {
    const count = p.hours.reduce((s, h) => s + buckets[h], 0);
    const exact = (count / total) * 100;
    return { ...p, count, floorPct: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let remSum = 100 - rawPeriods.reduce((s, p) => s + p.floorPct, 0);
  const byRem = [...rawPeriods].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < remSum && i < byRem.length; i++) {
    byRem[i].floorPct += 1;
  }
  const periods = rawPeriods.map((p) => ({ name: p.name, hours: p.hours, count: p.count, pct: p.floorPct }));

  let peakHour = 0;
  buckets.forEach((v, h) => {
    if (v > buckets[peakHour]) peakHour = h;
  });
  const topPeriod = [...periods].sort((a, b) => b.count - a.count)[0];

  // Chart coordinates
  const x0 = 42;
  const x1 = 804;
  const floor = 160;
  const top = 68;
  const chartW = x1 - x0;
  const chartH = floor - top;
  const slot = chartW / 24;
  const bw = 18;

  // 3-hour circular moving average for the smoothed overlay line
  const smoothed = buckets.map((_, i) => {
    const a = buckets[(i + 23) % 24];
    const b = buckets[i];
    const c = buckets[(i + 1) % 24];
    return a * 0.25 + b * 0.5 + c * 0.25;
  });
  const lineMax = Math.max(...smoothed, maxHourVal * 0.75, 1);

  const linePts = smoothed.map((v, i) => [
    x0 + slot * (i + 0.5),
    floor - (v / lineMax) * (chartH * 0.88),
  ]);
  const { d: trendD, length: trendLen } = buildSmoothCurve(linePts, top + 2, floor - 2);

  // Highlighted anchor markers every 6 hours + peak hour
  const anchorHours = [...new Set([3, 9, 15, 21, peakHour])].sort((a, b) => a - b);

  // Horizontal grid lines
  const gridSvg = [0.33, 0.66, 1].map((f) => {
    const y = round(floor - chartH * f);
    return `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${t.grid}" stroke-width="1" />`;
  }).join("");

  // 24 Bars (capped at 86% of chart height for clean top breathing room under trend markers)
  const barsSvg = buckets
    .map((v, h) => {
      const cx = x0 + slot * (h + 0.5);
      const bx = round(cx - bw / 2);
      const bh = v === 0 ? 3 : Math.max(5, round((v / maxHourVal) * chartH * 0.86));
      const by = round(floor - bh);
      const isPeak = h === peakHour;
      const fill = isPeak ? t.coral : v >= maxHourVal * 0.55 ? t.accent : t.accentBarMuted;
      const delay = round(0.32 + h * 0.038, 3);
      const showLabel = h % 4 === 0 || h === 23;
      const label = showLabel
        ? `<text x="${round(cx)}" y="${floor + 16}" text-anchor="middle" font-family="${FONT_MONO}" font-size="9.5" font-weight="${isPeak ? "700" : "400"}" fill="${isPeak ? t.coral : t.textMuted}">${String(h).padStart(2, "0")}</text>`
        : "";
      return `
        <rect class="rhythm-bar" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="3.5" fill="${fill}" style="animation-delay: ${delay}s;" />
        ${label}
      `;
    })
    .join("");

  // Ring markers on trend line (popping in with easeOutBack, #230) with outer halo for contrast
  const markersSvg = anchorHours
    .map((h, idx) => {
      const [mx, my] = linePts[h];
      const isPeak = h === peakHour;
      const delay = round(1.30 + idx * 0.16, 2);
      const color = isPeak ? t.coral : t.accent;
      return `
        <g class="ring-pop" style="transform-origin: ${round(mx)}px ${round(my)}px; animation-delay: ${delay}s;">
          <circle cx="${round(mx)}" cy="${round(my)}" r="${isPeak ? 6.8 : 5.4}" fill="${t.dotInner}" />
          <circle cx="${round(mx)}" cy="${round(my)}" r="${isPeak ? 5.2 : 4.2}" fill="${color}" />
          <circle cx="${round(mx)}" cy="${round(my)}" r="${isPeak ? 2.1 : 1.7}" fill="${t.dotInner}" />
        </g>
      `;
    })
    .join("");

  // Period summary strip at top-right
  const summaryText = periods.map((p) => `${p.name.slice(0, 2)} ${p.pct}%`).join("   ·   ");

  return `<!-- Motion Prompt #230 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#230 -->
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" role="img" aria-label="${esc(data.login)} 24-hour coding rhythm">
  <defs>
    <linearGradient id="bgRhy" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgStart}" />
      <stop offset="100%" stop-color="${t.bgEnd}" />
    </linearGradient>
    <linearGradient id="trendGrad" x1="${x0}" y1="0" x2="${x1}" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.indigo}" />
      <stop offset="55%" stop-color="${t.accent}" />
      <stop offset="100%" stop-color="${t.coral}" />
    </linearGradient>
    <clipPath id="clipRhy">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" />
    </clipPath>
  </defs>

  <style><![CDATA[
    /* #230 Combo chart: bars 0.36s ease-out, line 1.30-2.20s linear/smooth, rings 0.24s easeOutBack */
    @keyframes barRise {
      from { transform: scaleY(0); opacity: 0.2; }
      to { transform: scaleY(1); opacity: 1; }
    }
    @keyframes trendDraw {
      from { stroke-dashoffset: ${trendLen}; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes ringPop {
      from { transform: scale(0); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .rhythm-bar {
      transform-box: fill-box;
      transform-origin: center bottom;
      animation: barRise 0.36s cubic-bezier(0.33, 1, 0.68, 1) both;
    }
    .trend-line {
      stroke-dasharray: ${trendLen};
      animation: trendDraw 0.90s linear 1.30s both;
    }
    .ring-pop {
      animation: ringPop 0.24s cubic-bezier(0.34, 1.56, 0.64, 1) both;
    }
    @media (prefers-reduced-motion: reduce) {
      .rhythm-bar, .trend-line, .ring-pop {
        animation: none !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
        opacity: 1 !important;
      }
    }
  ]]></style>

  <g clip-path="url(#clipRhy)">
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#bgRhy)" />
    <line x1="20" y1="1.2" x2="${W - 20}" y2="1.2" stroke="${t.topHighlight}" stroke-width="1" />
  </g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" stroke="${t.border}" stroke-width="1" />

  <!-- Header row -->
  <text x="34" y="34" font-family="${FONT_MONO}" font-size="10.5" font-weight="600" letter-spacing="1.1" fill="${t.textSecondary}">CODING RHYTHM · UTC+${UTC_OFFSET}</text>
  <rect x="218" y="21" width="160" height="20" rx="10" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1" />
  <text x="298" y="34" text-anchor="middle" font-family="${FONT_SANS}" font-size="10" font-weight="600" fill="${t.accent}">主力时段 ${esc(topPeriod.name.slice(0, 2))} · 峰值 ${String(peakHour).padStart(2, "0")}:00</text>
  <text x="${W - 34}" y="34" text-anchor="end" font-family="${FONT_SANS}" font-size="10.5" fill="${t.textMuted}">${esc(summaryText)}</text>

  <line x1="34" y1="50" x2="${W - 34}" y2="50" stroke="${t.divider}" stroke-width="1" />

  <!-- Subtle left & right dual axes (#230) -->
  ${gridSvg}
  <line x1="${x0}" y1="${top}" x2="${x0}" y2="${floor}" stroke="${t.axis}" stroke-width="1.1" />
  <line x1="${x1}" y1="${top}" x2="${x1}" y2="${floor}" stroke="${t.accent}" stroke-opacity="0.45" stroke-width="1.1" />
  <line x1="${x0}" y1="${floor}" x2="${x1}" y2="${floor}" stroke="${t.axis}" stroke-width="1.1" />

  <!-- 24 hourly bars -->
  ${barsSvg}

  <!-- Smoothed overlay curve -->
  <path class="trend-line" d="${trendD}" stroke="url(#trendGrad)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />

  <!-- Key period ring markers -->
  ${markersSvg}

  <!-- Footer caption -->
  <text x="42" y="${H - 12}" font-family="${FONT_MONO}" font-size="9" fill="${t.textMuted}">HOURLY COMMITS · SMOOTHED 3H TREND</text>
  <text x="${W - 36}" y="${H - 12}" text-anchor="end" font-family="${FONT_MONO}" font-size="9" fill="${t.textMuted}">SAMPLED ${data.sampledCommits} COMMITS · UPDATED ${data.updatedAt}</text>
</svg>`;
}

async function main() {
  const data = await fetchTelemetry(USERNAME);
  await fs.mkdir(OUT_DIR, { recursive: true });

  const outputs = [];
  for (const theme of Object.values(THEMES)) {
    const files = [
      [`hero-activity-${theme.name}.svg`, renderHeroActivity(data, theme)],
      [`telemetry-overview-${theme.name}.svg`, renderTelemetryOverview(data, theme)],
      [`language-spectrum-${theme.name}.svg`, renderLanguageSpectrum(data, theme)],
      [`coding-rhythm-${theme.name}.svg`, renderCodingRhythm(data, theme)],
    ];
    for (const [name, svg] of files) {
      const target = path.join(OUT_DIR, name);
      await fs.writeFile(target, svg, "utf8");
      outputs.push(target);
    }
  }

  console.log(
    `Generated ${outputs.length} SVGs for ${data.login} (${data.totalContributions} contributions, ${data.sampledCommits} sampled commits).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
