import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const README_PATH = path.join(ROOT_DIR, 'README.md');

const CONFIG = {
  githubUsername: 'Tederby',
  youtubeChannelId: 'UC6UgSX6LSp3GJPQ-7Vhkf4A',
  youtubeHandle: '@TederbyKazuhiko',
  youtubeMaxItems: 4,
  timezoneOffsetHours: 7, // Asia/Jakarta (UTC+7 / WIB)
  accentColor: '#0047AB', // Swiss Cobalt Blue
  endpoints: [
    {
      index: '03.01',
      fileKey: 'endpoint-01',
      channel: 'LYRIC ARCHIVE',
      displayUrl: 'github.com/Tederby/Record-of-Echoes',
      url: 'https://github.com/Tederby/Record-of-Echoes',
      alt: '03.01 — Lyric Archive: Record-of-Echoes',
    },
    {
      index: '03.02',
      fileKey: 'endpoint-02',
      channel: 'TRANSLATIONS',
      displayUrl: 'youtube.com/@TederbyKazuhiko',
      url: 'https://www.youtube.com/@TederbyKazuhiko',
      alt: '03.02 — Translations: YouTube @TederbyKazuhiko',
    },
    {
      index: '03.03',
      fileKey: 'endpoint-03',
      channel: 'X / TWITTER',
      displayUrl: 'x.com/tederby18',
      url: 'https://x.com/tederby18',
      alt: '03.03 — X / Twitter: @tederby18',
    },
  ],
};

const THEMES = {
  light: {
    bg: '#FAFAFA',
    ink: '#141413',
    secondary: '#3F3F46',
    muted: '#71717A',
    grid: '#D4D4D8',
    track: '#E4E4E7',
    accent: CONFIG.accentColor,
    accentText: '#FAFAFA',
    bars: [CONFIG.accentColor, '#27272A', '#71717A', '#A1A1AA'],
  },
  dark: {
    bg: '#111111',
    ink: '#FAFAFA',
    secondary: '#D4D4D8',
    muted: '#8E8E93',
    grid: '#27272A',
    track: '#222225',
    accent: CONFIG.accentColor,
    accentText: '#FAFAFA',
    bars: [CONFIG.accentColor, '#E4E4E7', '#71717A', '#52525B'],
  },
};

const FONT_SANS = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtmlAttr(value) {
  return escapeXml(value);
}

function decodeXmlEntities(value) {
  return String(value)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function charVisualWeight(ch) {
  const code = ch.codePointAt(0) || 0;
  // Wide CJK, full-width punctuation, and brackets
  if (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6)
  ) {
    return 1.8;
  }
  return 1.0;
}

function truncateVisual(value, maxUnits = 70) {
  const clean = String(value).replace(/\s+/g, ' ').trim();
  let weight = 0;
  let result = '';
  for (const ch of clean) {
    const w = charVisualWeight(ch);
    if (weight + w > maxUnits) {
      return `${result.trimEnd()}…`;
    }
    weight += w;
    result += ch;
  }
  return clean;
}

function formatWibTimestamp(date = new Date()) {
  const wib = new Date(date.getTime() + CONFIG.timezoneOffsetHours * 60 * 60 * 1000);
  const yyyy = wib.getUTCFullYear();
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const min = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min} WIB`;
}

function githubHeaders(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Tederby-Profile-Updater/1.0',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return response.json();
}

async function fetchGitHubTelemetry() {
  const token = process.env.GITHUB_TOKEN || '';
  const headers = githubHeaders(token);
  const username = CONFIG.githubUsername;

  const repos = await fetchJson(
    `https://api.github.com/users/${username}/repos?per_page=100&type=owner&sort=updated`,
    { headers },
  );

  const sourceRepos = repos.filter((repo) => !repo.fork);
  const forkCount = repos.length - sourceRepos.length;
  const totalStars = sourceRepos.reduce((sum, repo) => sum + (repo.stargazers_count || 0), 0);

  const oneYearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;
  const activeRepos1Y = sourceRepos.filter(
    (repo) => new Date(repo.pushed_at || repo.updated_at).getTime() >= oneYearAgo,
  ).length;

  // Aggregate exact language bytes across owned non-fork repositories
  const languageBytes = new Map();
  let byteFetchFailed = false;

  const batchSize = 6;
  for (let i = 0; i < sourceRepos.length; i += batchSize) {
    const batch = sourceRepos.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (repo) => {
        try {
          return await fetchJson(repo.languages_url, { headers });
        } catch {
          byteFetchFailed = true;
          return null;
        }
      }),
    );

    for (const langMap of results) {
      if (!langMap) continue;
      for (const [lang, bytes] of Object.entries(langMap)) {
        languageBytes.set(lang, (languageBytes.get(lang) || 0) + Number(bytes || 0));
      }
    }
  }

  // Fallback to primary repo language count if /languages endpoint was rate-limited
  let languageUnit = 'BYTES';
  if (languageBytes.size === 0 || byteFetchFailed) {
    languageBytes.clear();
    languageUnit = 'REPOS';
    for (const repo of sourceRepos) {
      if (!repo.language) continue;
      languageBytes.set(repo.language, (languageBytes.get(repo.language) || 0) + 1);
    }
  }

  const totalLangValue = Array.from(languageBytes.values()).reduce((a, b) => a + b, 0) || 1;
  const topLanguages = Array.from(languageBytes.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, value]) => ({
      name,
      percent: Math.round((value / totalLangValue) * 1000) / 10,
    }));

  // Query GraphQL rolling 12-month contributions when GITHUB_TOKEN is available
  let contributions1Y = null;
  if (token) {
    try {
      const graphqlQuery = {
        query: `
          query($login: String!) {
            user(login: $login) {
              contributionsCollection {
                contributionCalendar {
                  totalContributions
                }
              }
            }
          }
        `,
        variables: { login: username },
      };

      const gqlRes = await fetchJson('https://api.github.com/graphql', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(graphqlQuery),
      });

      const count = gqlRes?.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions;
      if (typeof count === 'number') {
        contributions1Y = count;
      }
    } catch (error) {
      console.warn(`GraphQL contributions fetch skipped: ${error.message}`);
    }
  }

  return {
    sourceRepoCount: sourceRepos.length,
    forkCount,
    totalRepoCount: repos.length,
    totalStars,
    activeRepos1Y,
    contributions1Y,
    topLanguages,
    languageUnit,
  };
}

async function fetchYouTubeReleases() {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${CONFIG.youtubeChannelId}`;
  const response = await fetch(feedUrl, {
    headers: { 'User-Agent': 'Tederby-Profile-Updater/1.0' },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for YouTube RSS feed`);
  }
  const xml = await response.text();
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  const entries = [];
  let match;

  while ((match = entryRegex.exec(xml)) !== null && entries.length < CONFIG.youtubeMaxItems) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link[^>]+href="([^"]+)"/);
    const publishedMatch = block.match(/<published>([\s\S]*?)<\/published>/);

    if (!titleMatch || !linkMatch) continue;

    const title = decodeXmlEntities(titleMatch[1]).trim();
    const url = decodeXmlEntities(linkMatch[1]).trim();
    const date = publishedMatch ? publishedMatch[1].slice(0, 10) : '—';
    entries.push({ title, url, date });
  }

  return entries;
}

function renderHeaderSvg(themeName, syncTimestamp) {
  const t = THEMES[themeName];
  const safeSync = escapeXml(syncTimestamp);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="276" viewBox="0 0 840 276" role="img" aria-label="Tederby — Network and Computer Engineering Profile Header">
  <title>Tederby — Network &amp; Computer Engineering</title>
  <style>
    .draw-x {
      transform-origin: 0px center;
      animation: drawX 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .draw-rule {
      transform-origin: 24px center;
      animation: drawX 480ms cubic-bezier(0.16, 1, 0.3, 1) 80ms both;
    }
    .draw-x-delay {
      transform-origin: 560px center;
      animation: drawX 480ms cubic-bezier(0.16, 1, 0.3, 1) 120ms both;
    }
    @keyframes drawX {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
  </style>

  <!-- Primary Canvas -->
  <rect x="0.5" y="0.5" width="839" height="275" rx="0" ry="0" fill="${t.bg}" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Top Hairline Strip -->
  <line class="draw-x" x1="0" y1="36.5" x2="840" y2="36.5" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Index Tag [00] -->
  <rect x="24" y="10" width="28" height="16" rx="0" ry="0" fill="${t.accent}" />
  <text x="38" y="21.5" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${t.accentText}">00</text>
  <text x="64" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="1.2" fill="${t.muted}">ID // UTC+7 // PROFILE DOSSIER</text>

  <!-- Sync Indicator (Aligned to Right Column Grid Axis x=580) -->
  <rect x="580" y="15" width="6" height="6" rx="0" ry="0" fill="${t.accent}" />
  <text x="594" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="0.6" fill="${t.muted}">SYNC ${safeSync}</text>

  <!-- Vertical Structural Divider (66.7% / 33.3%) -->
  <line x1="560.5" y1="36" x2="560.5" y2="276" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Left Column: Extreme Display Contrast -->
  <text x="24" y="114" text-anchor="start" class="sans" font-size="66" font-weight="700" letter-spacing="-2.8" fill="${t.ink}">TEDERBY</text>

  <!-- Cobalt Blue Architectural Rule -->
  <rect class="draw-rule" x="24" y="132" width="56" height="4" rx="0" ry="0" fill="${t.accent}" />

  <!-- Role & Compact Measure Copy -->
  <text x="24" y="162" text-anchor="start" class="sans" font-size="12" font-weight="700" letter-spacing="1.8" fill="${t.ink}">NETWORK &amp; COMPUTER ENGINEERING</text>
  <text x="24" y="192" text-anchor="start" class="sans" font-size="13" fill="${t.secondary}">Building low-level Windows utilities, automation frameworks,</text>
  <text x="24" y="212" text-anchor="start" class="sans" font-size="13" fill="${t.secondary}">and structured Japanese-to-Indonesian lyric archives.</text>
  <text x="24" y="248" text-anchor="start" class="mono" font-size="10" letter-spacing="1.2" fill="${t.muted}">SYSTEMS / AUTOMATION / LINGUISTIC ARCHIVE</text>

  <!-- Right Column Upper Cell: Deliberate Negative Space -->
  <text x="580" y="58" text-anchor="start" class="mono" font-size="10" letter-spacing="1.2" fill="${t.muted}">00.A</text>
  <line class="draw-x-delay" x1="560" y1="132.5" x2="840" y2="132.5" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Right Column Lower Cell: Disciplines -->
  <text x="580" y="156" text-anchor="start" class="mono" font-size="10" letter-spacing="1.4" fill="${t.muted}">00.B  DISCIPLINES</text>

  <rect x="580" y="175" width="20" height="15" rx="0" ry="0" fill="${t.accent}" />
  <text x="590" y="186" text-anchor="middle" class="mono" font-size="9.5" font-weight="700" fill="${t.accentText}">01</text>
  <text x="610" y="187" text-anchor="start" class="sans" font-size="12.5" font-weight="600" fill="${t.ink}">Windows &amp; C++ Tooling</text>

  <rect x="580" y="203" width="20" height="15" rx="0" ry="0" fill="${t.track}" />
  <text x="590" y="214" text-anchor="middle" class="mono" font-size="9.5" font-weight="700" fill="${t.ink}">02</text>
  <text x="610" y="215" text-anchor="start" class="sans" font-size="12.5" font-weight="600" fill="${t.ink}">Bot &amp; Automation Engines</text>

  <rect x="580" y="231" width="20" height="15" rx="0" ry="0" fill="${t.track}" />
  <text x="590" y="242" text-anchor="middle" class="mono" font-size="9.5" font-weight="700" fill="${t.ink}">03</text>
  <text x="610" y="243" text-anchor="start" class="sans" font-size="12.5" font-weight="600" fill="${t.ink}">JP → ID / EN Translation</text>
</svg>
`;
}

function renderTelemetrySvg(themeName, telemetry) {
  const t = THEMES[themeName];
  const hasContributions = typeof telemetry.contributions1Y === 'number';
  const col2Title = hasContributions ? '01.B  CONTRIBUTIONS' : '01.B  ACTIVE REPOS';
  const col2Value = hasContributions ? String(telemetry.contributions1Y) : String(telemetry.activeRepos1Y);
  const col2Sub1 = hasContributions ? 'ROLLING 12 MONTHS' : 'UPDATED IN LAST 12M';
  const col2Sub2 = hasContributions
    ? `ACTIVE REPOS (1Y): ${telemetry.activeRepos1Y}`
    : `TOTAL PUBLIC: ${telemetry.totalRepoCount}`;

  const barMaxWidth = 372;
  const languageRows = telemetry.topLanguages
    .map((lang, idx) => {
      const yBase = 88 + idx * 30;
      const barWidth = Math.max(4, Math.round((lang.percent / 100) * barMaxWidth));
      const barFill = t.bars[idx] || t.bars[t.bars.length - 1];
      const safeName = escapeXml(lang.name);
      const pctLabel = `${lang.percent.toFixed(1)}%`;

      return `  <text x="444" y="${yBase}" text-anchor="start" class="sans" font-size="11.5" font-weight="600" fill="${t.ink}">${safeName}</text>
  <text x="816" y="${yBase}" text-anchor="end" class="mono" font-size="10.5" fill="${t.muted}">${pctLabel}</text>
  <rect x="444" y="${yBase + 6}" width="${barMaxWidth}" height="6" rx="0" ry="0" fill="${t.track}" />
  <rect class="draw-bar" x="444" y="${yBase + 6}" width="${barWidth}" height="6" rx="0" ry="0" fill="${barFill}" />`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="216" viewBox="0 0 840 216" role="img" aria-label="Tederby — Engineering Telemetry and Language Proportion">
  <title>Tederby — Engineering Telemetry</title>
  <style>
    .draw-x {
      transform-origin: 0px center;
      animation: drawX 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .draw-bar {
      transform-origin: 444px center;
      animation: drawX 520ms cubic-bezier(0.16, 1, 0.3, 1) 120ms both;
    }
    @keyframes drawX {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
  </style>

  <!-- Primary Canvas -->
  <rect x="0.5" y="0.5" width="839" height="215" rx="0" ry="0" fill="${t.bg}" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Top Hairline Strip -->
  <line class="draw-x" x1="0" y1="36.5" x2="840" y2="36.5" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <rect x="24" y="10" width="28" height="16" rx="0" ry="0" fill="${t.accent}" />
  <text x="38" y="21.5" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${t.accentText}">01</text>
  <text x="64" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="1.2" fill="${t.muted}">ENGINEERING TELEMETRY</text>
  <text x="444" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="0.8" fill="${t.muted}">GITHUB API // NON-FORK SOURCE</text>

  <!-- 1 : 1 : 2 Mathematical Column Dividers -->
  <line x1="210.5" y1="36" x2="210.5" y2="216" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <line x1="420.5" y1="36" x2="420.5" y2="216" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Column 01.A: Source Repositories -->
  <text x="24" y="60" text-anchor="start" class="mono" font-size="10" letter-spacing="1.2" fill="${t.muted}">01.A  SOURCE REPOS</text>
  <text x="24" y="136" text-anchor="start" class="sans" font-size="56" font-weight="700" letter-spacing="-2" fill="${t.ink}">${escapeXml(telemetry.sourceRepoCount)}</text>
  <text x="24" y="170" text-anchor="start" class="mono" font-size="10" letter-spacing="0.8" fill="${t.muted}">+${escapeXml(telemetry.forkCount)} FORK // ${escapeXml(telemetry.totalRepoCount)} PUBLIC</text>
  <text x="24" y="188" text-anchor="start" class="mono" font-size="10" letter-spacing="0.8" fill="${t.muted}">STARS EARNED: ${escapeXml(telemetry.totalStars)}</text>

  <!-- Column 01.B: Activity / Contributions -->
  <text x="234" y="60" text-anchor="start" class="mono" font-size="10" letter-spacing="1.2" fill="${t.muted}">${escapeXml(col2Title)}</text>
  <text x="234" y="136" text-anchor="start" class="sans" font-size="56" font-weight="700" letter-spacing="-2" fill="${t.ink}">${escapeXml(col2Value)}</text>
  <text x="234" y="170" text-anchor="start" class="mono" font-size="10" letter-spacing="0.8" fill="${t.muted}">${escapeXml(col2Sub1)}</text>
  <text x="234" y="188" text-anchor="start" class="mono" font-size="10" letter-spacing="0.8" fill="${t.muted}">${escapeXml(col2Sub2)}</text>

  <!-- Column 01.C: Language Proportion -->
  <text x="444" y="60" text-anchor="start" class="mono" font-size="10" letter-spacing="1.2" fill="${t.muted}">01.C  LANGUAGE PROPORTION</text>
  <text x="816" y="60" text-anchor="end" class="mono" font-size="10" letter-spacing="1.0" fill="${t.muted}">BY ${escapeXml(telemetry.languageUnit)}</text>
${languageRows}
</svg>
`;
}

function renderLinguisticHeaderSvg(themeName) {
  const t = THEMES[themeName];

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="84" viewBox="0 0 840 84" role="img" aria-label="02 — Linguistic Output Header">
  <title>02 — Linguistic Output</title>
  <style>
    .draw-x {
      transform-origin: 0px center;
      animation: drawX 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    @keyframes drawX {
      from { transform: scaleX(0); }
      to { transform: scaleX(1); }
    }
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
  </style>

  <rect x="0.5" y="0.5" width="839" height="83" rx="0" ry="0" fill="${t.bg}" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <line class="draw-x" x1="0" y1="36.5" x2="840" y2="36.5" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <rect x="24" y="10" width="28" height="16" rx="0" ry="0" fill="${t.accent}" />
  <text x="38" y="21.5" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${t.accentText}">02</text>
  <text x="64" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="1.2" fill="${t.muted}">LINGUISTIC OUTPUT</text>
  <text x="580" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="0.8" fill="${t.muted}">YOUTUBE RSS // @TEDERBYKAZUHIKO</text>

  <text x="24" y="64" text-anchor="start" class="sans" font-size="12.5" fill="${t.secondary}">Self-taught in Japanese since 2018. Translating, timing, and archiving Vocaloid, SynthV &amp; J-Pop lyrics (JP → ID/EN).</text>
</svg>
`;
}

function renderYouTubeRowSvg(themeName, item, idx) {
  const t = THEMES[themeName];
  const code = `02.${String(idx + 1).padStart(2, '0')}`;
  const isLatest = idx === 0;
  const safeTitle = escapeXml(truncateVisual(item.title, 70));
  const safeDate = escapeXml(item.date);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="44" viewBox="0 0 840 44" role="img" aria-label="${escapeXml(code)} — ${safeTitle}">
  <title>${escapeXml(code)} — ${safeTitle}</title>
  <style>
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
  </style>

  <rect x="0.5" y="0.5" width="839" height="43" rx="0" ry="0" fill="${t.bg}" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  ${isLatest ? `<rect x="0.5" y="0.5" width="3" height="43" rx="0" ry="0" fill="${t.accent}" shape-rendering="crispEdges" />` : ''}

  <!-- Exposed Hairline Column Dividers -->
  <line x1="90.5" y1="0" x2="90.5" y2="44" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <line x1="636.5" y1="0" x2="636.5" y2="44" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <line x1="744.5" y1="0" x2="744.5" y2="44" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Cell 1: Index -->
  <text x="24" y="26" text-anchor="start" class="mono" font-size="11" font-weight="700" letter-spacing="0.6" fill="${isLatest ? t.ink : t.muted}">${escapeXml(code)}</text>

  <!-- Cell 2: Release Title -->
  <text x="108" y="26" text-anchor="start" class="sans" font-size="12.5" font-weight="600" fill="${t.ink}">${safeTitle}</text>

  <!-- Cell 3: Release Date -->
  <text x="654" y="26" text-anchor="start" class="mono" font-size="11" fill="${t.muted}">${safeDate}</text>

  <!-- Cell 4: Action -->
  <text x="762" y="26" text-anchor="start" class="mono" font-size="10.5" font-weight="700" letter-spacing="0.8" fill="${t.ink}">WATCH →</text>
</svg>
`;
}

function renderEndpointsHeaderSvg(themeName) {
  const t = THEMES[themeName];

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="36" viewBox="0 0 840 36" role="img" aria-label="03 — Endpoints Header">
  <title>03 — Endpoints</title>
  <style>
    .mono { font-family: ${FONT_MONO}; }
  </style>

  <rect x="0.5" y="0.5" width="839" height="35" rx="0" ry="0" fill="${t.bg}" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <rect x="24" y="10" width="28" height="16" rx="0" ry="0" fill="${t.accent}" />
  <text x="38" y="21.5" text-anchor="middle" class="mono" font-size="10" font-weight="700" fill="${t.accentText}">03</text>
  <text x="64" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="1.2" fill="${t.muted}">ENDPOINTS</text>
  <text x="580" y="22" text-anchor="start" class="mono" font-size="10.5" letter-spacing="0.8" fill="${t.muted}">ARCHIVE / VIDEO / SOCIAL</text>
</svg>
`;
}

function renderEndpointRowSvg(themeName, endpoint, idx) {
  const t = THEMES[themeName];
  const isPrimary = idx === 0;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="44" viewBox="0 0 840 44" role="img" aria-label="${escapeXml(endpoint.alt)}">
  <title>${escapeXml(endpoint.alt)}</title>
  <style>
    .sans { font-family: ${FONT_SANS}; }
    .mono { font-family: ${FONT_MONO}; }
  </style>

  <rect x="0.5" y="0.5" width="839" height="43" rx="0" ry="0" fill="${t.bg}" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  ${isPrimary ? `<rect x="0.5" y="0.5" width="3" height="43" rx="0" ry="0" fill="${t.accent}" shape-rendering="crispEdges" />` : ''}

  <!-- Exposed Hairline Column Dividers (Aligned with Module 02 at x=90.5 and x=744.5) -->
  <line x1="90.5" y1="0" x2="90.5" y2="44" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <line x1="270.5" y1="0" x2="270.5" y2="44" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />
  <line x1="744.5" y1="0" x2="744.5" y2="44" stroke="${t.grid}" stroke-width="1" shape-rendering="crispEdges" />

  <!-- Cell 1: Index -->
  <text x="24" y="26" text-anchor="start" class="mono" font-size="11" font-weight="700" letter-spacing="0.6" fill="${isPrimary ? t.ink : t.muted}">${escapeXml(endpoint.index)}</text>

  <!-- Cell 2: Channel -->
  <text x="108" y="26" text-anchor="start" class="sans" font-size="11.5" font-weight="700" letter-spacing="1.0" fill="${t.ink}">${escapeXml(endpoint.channel)}</text>

  <!-- Cell 3: Destination -->
  <text x="288" y="26" text-anchor="start" class="mono" font-size="11.5" fill="${t.secondary}">${escapeXml(endpoint.displayUrl)}</text>

  <!-- Cell 4: Action -->
  <text x="762" y="26" text-anchor="start" class="mono" font-size="10.5" font-weight="700" letter-spacing="0.8" fill="${t.ink}">OPEN →</text>
</svg>
`;
}

function buildLinkedPictureHtml({ href, fileKey, alt }) {
  return [
    `<a href="${escapeHtmlAttr(href)}">`,
    '  <picture>',
    `    <source media="(prefers-color-scheme: dark)" srcset="./assets/${fileKey}-dark.svg">`,
    `    <source media="(prefers-color-scheme: light)" srcset="./assets/${fileKey}-light.svg">`,
    `    <img alt="${escapeHtmlAttr(alt)}" src="./assets/${fileKey}-light.svg" width="100%">`,
    '  </picture>',
    '</a>',
  ].join('\n');
}

function buildYouTubeHtmlBlock(releases) {
  const headerBlock = [
    '<picture>',
    '  <source media="(prefers-color-scheme: dark)" srcset="./assets/linguistic-header-dark.svg">',
    '  <source media="(prefers-color-scheme: light)" srcset="./assets/linguistic-header-light.svg">',
    '  <img alt="02 — Linguistic Output" src="./assets/linguistic-header-light.svg" width="100%">',
    '</picture>',
  ].join('\n');

  const items =
    releases && releases.length > 0
      ? releases
      : [
          {
            title: 'Feed unavailable during last sync — Open @TederbyKazuhiko',
            date: '—',
            url: `https://www.youtube.com/${CONFIG.youtubeHandle}`,
          },
        ];

  const rows = items.map((item, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return buildLinkedPictureHtml({
      href: item.url,
      fileKey: `youtube-${num}`,
      alt: `02.${num} — ${item.title} (${item.date})`,
    });
  });

  return [headerBlock, ...rows].join('\n');
}

function buildEndpointsHtmlBlock() {
  const headerBlock = [
    '<picture>',
    '  <source media="(prefers-color-scheme: dark)" srcset="./assets/endpoints-header-dark.svg">',
    '  <source media="(prefers-color-scheme: light)" srcset="./assets/endpoints-header-light.svg">',
    '  <img alt="03 — Endpoints" src="./assets/endpoints-header-light.svg" width="100%">',
    '</picture>',
  ].join('\n');

  const rows = CONFIG.endpoints.map((ep) =>
    buildLinkedPictureHtml({
      href: ep.url,
      fileKey: ep.fileKey,
      alt: ep.alt,
    }),
  );

  return [headerBlock, ...rows].join('\n');
}

function replaceMarkerSection(content, markerName, newBlock) {
  const startTag = `<!-- ${markerName}:START -->`;
  const endTag = `<!-- ${markerName}:END -->`;
  const startIdx = content.indexOf(startTag);
  const endIdx = content.indexOf(endTag);

  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Missing or malformed markers for ${markerName} in README.md`);
  }

  const before = content.slice(0, startIdx + startTag.length);
  const after = content.slice(endIdx);
  return `${before}\n${newBlock}\n${after}`;
}

async function main() {
  const isDryRun = process.env.DRY_RUN === '1';
  const syncTimestamp = formatWibTimestamp(new Date());

  let telemetry;
  let releases;

  if (isDryRun) {
    telemetry = {
      sourceRepoCount: 18,
      forkCount: 1,
      totalRepoCount: 19,
      totalStars: 7,
      activeRepos1Y: 18,
      contributions1Y: null,
      topLanguages: [
        { name: 'JavaScript', percent: 72.4 },
        { name: 'C++', percent: 9.9 },
        { name: 'TypeScript', percent: 4.7 },
        { name: 'PHP', percent: 4.2 },
      ],
      languageUnit: 'BYTES',
    };
    releases = [
      {
        title: 'Dry-run sample release | Subtitle Indonesia',
        date: '2026-08-10',
        url: `https://www.youtube.com/${CONFIG.youtubeHandle}`,
      },
    ];
  } else {
    telemetry = await fetchGitHubTelemetry();
    try {
      releases = await fetchYouTubeReleases();
    } catch (error) {
      console.warn(`YouTube RSS fetch failed: ${error.message}`);
      releases = null;
    }
  }

  await fs.mkdir(ASSETS_DIR, { recursive: true });

  const writes = [
    fs.writeFile(path.join(ASSETS_DIR, 'header-light.svg'), renderHeaderSvg('light', syncTimestamp), 'utf8'),
    fs.writeFile(path.join(ASSETS_DIR, 'header-dark.svg'), renderHeaderSvg('dark', syncTimestamp), 'utf8'),
    fs.writeFile(path.join(ASSETS_DIR, 'telemetry-light.svg'), renderTelemetrySvg('light', telemetry), 'utf8'),
    fs.writeFile(path.join(ASSETS_DIR, 'telemetry-dark.svg'), renderTelemetrySvg('dark', telemetry), 'utf8'),
    fs.writeFile(path.join(ASSETS_DIR, 'linguistic-header-light.svg'), renderLinguisticHeaderSvg('light'), 'utf8'),
    fs.writeFile(path.join(ASSETS_DIR, 'linguistic-header-dark.svg'), renderLinguisticHeaderSvg('dark'), 'utf8'),
    fs.writeFile(path.join(ASSETS_DIR, 'endpoints-header-light.svg'), renderEndpointsHeaderSvg('light'), 'utf8'),
    fs.writeFile(path.join(ASSETS_DIR, 'endpoints-header-dark.svg'), renderEndpointsHeaderSvg('dark'), 'utf8'),
  ];

  for (let i = 0; i < CONFIG.endpoints.length; i += 1) {
    const ep = CONFIG.endpoints[i];
    writes.push(
      fs.writeFile(path.join(ASSETS_DIR, `${ep.fileKey}-light.svg`), renderEndpointRowSvg('light', ep, i), 'utf8'),
      fs.writeFile(path.join(ASSETS_DIR, `${ep.fileKey}-dark.svg`), renderEndpointRowSvg('dark', ep, i), 'utf8'),
    );
  }

  if (releases !== null) {
    const items =
      releases.length > 0
        ? releases
        : [
            {
              title: 'Feed unavailable during last sync — Open @TederbyKazuhiko',
              date: '—',
              url: `https://www.youtube.com/${CONFIG.youtubeHandle}`,
            },
          ];

    for (let i = 0; i < items.length; i += 1) {
      const num = String(i + 1).padStart(2, '0');
      writes.push(
        fs.writeFile(path.join(ASSETS_DIR, `youtube-${num}-light.svg`), renderYouTubeRowSvg('light', items[i], i), 'utf8'),
        fs.writeFile(path.join(ASSETS_DIR, `youtube-${num}-dark.svg`), renderYouTubeRowSvg('dark', items[i], i), 'utf8'),
      );
    }
  }

  await Promise.all(writes);

  let readme = await fs.readFile(README_PATH, 'utf8');
  if (releases !== null) {
    readme = replaceMarkerSection(readme, 'YOUTUBE', buildYouTubeHtmlBlock(releases));
  }
  readme = replaceMarkerSection(readme, 'ENDPOINTS', buildEndpointsHtmlBlock());
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(
    `Updated profile assets (${syncTimestamp}) — repos: ${telemetry.sourceRepoCount} source / ${telemetry.totalRepoCount} total, languages: ${telemetry.topLanguages.map((l) => `${l.name} ${l.percent}%`).join(', ')}, youtube entries: ${releases ? releases.length : 'preserved'}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
