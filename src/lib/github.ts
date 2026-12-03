import fs from 'node:fs/promises';
import path from 'node:path';

export interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
  download_count: number;
}

export interface GitHubRelease {
  tag_name: string;
  name: string;
  body: string;
  published_at: string;
  html_url: string;
  prerelease: boolean;
  assets: ReleaseAsset[];
}

export interface NormalizedRelease {
  version: string;
  name: string;
  body: string;
  technicalBody?: string;
  publishedAt: string;
  formattedDate: string;
  htmlUrl: string;
  apkUrl: string;
  apkName: string;
  apkSizeBytes: number;
  apkSizeFormatted: string;
  hasDirectApk: boolean;
}

const REPO = 'GachaPoint/GachaPoint';
const RELEASES_API_URL = `https://api.github.com/repos/${REPO}/releases?per_page=30`;
const CHANGELOG_RAW_URL = `https://raw.githubusercontent.com/${REPO}/master/CHANGELOG.ru.md`;
const RELEASE_NOTES_RAW_URL = `https://raw.githubusercontent.com/${REPO}/master/RELEASE_NOTES.ru.md`;

export function buildApkName(tag: string): string {
  return `GachaPoint.${tag.replace(/^v/, '')}.apk`;
}

export function buildDirectApkUrl(tag: string): string {
  return `https://github.com/${REPO}/releases/download/${tag}/${buildApkName(tag)}`;
}

// Single source of truth for offline/rate-limited fallback
export const FALLBACK_RELEASE_INFO = {
  version: 'v0.3.2',
  apkName: buildApkName('v0.3.2'),
  apkSizeBytes: 14260634, // 13,6 МБ
  htmlUrl: `https://github.com/${REPO}/releases/tag/v0.3.2`,
  apkUrl: buildDirectApkUrl('v0.3.2'),
} as const;

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1).replace('.', ',')} МБ`;
}

export function formatRuDate(isoDate: string): string {
  if (!isoDate) return '';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(isoDate));
  } catch {
    return isoDate.slice(0, 10);
  }
}

function getGitHubHeaders(accept = 'application/vnd.github+json'): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: accept,
    'User-Agent': 'gachapoint-website',
  };
  const token = process.env.GITHUB_TOKEN || import.meta.env.GITHUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

let cachedApiReleases: GitHubRelease[] | null = null;

async function fetchGitHubReleases(): Promise<GitHubRelease[]> {
  if (cachedApiReleases) return cachedApiReleases;

  try {
    const res = await fetch(RELEASES_API_URL, {
      headers: getGitHubHeaders(),
    });
    if (!res.ok) {
      throw new Error(`GitHub API ${res.status}`);
    }
    const data = (await res.json()) as GitHubRelease[];
    if (!Array.isArray(data)) return [];
    cachedApiReleases = data;
    return data;
  } catch {
    return [];
  }
}

async function fetchMarkdownFromRepo(rawUrl: string, fileName: string): Promise<string | null> {
  try {
    const res = await fetch(rawUrl, {
      headers: {
        'User-Agent': 'gachapoint-website',
        Accept: 'text/plain; charset=utf-8',
      },
    });
    if (res.ok) {
      return await res.text();
    }
  } catch {
    // Try local workspace fallback
  }

  const localCandidates = [
    path.resolve(process.cwd(), `../GachaPoint/${fileName}`),
    path.resolve(process.cwd(), `GachaPoint/${fileName}`),
  ];

  for (const candidate of localCandidates) {
    try {
      const content = await fs.readFile(candidate, 'utf-8');
      if (content.trim()) return content;
    } catch {
      // Continue to next candidate
    }
  }

  return null;
}

interface ParsedChangelogEntry {
  version: string;
  body: string;
}

function compareVersionsDesc(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((part) => Number.parseInt(part, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return b.localeCompare(a, 'en', { numeric: true });
}

function parseChangelogMarkdown(markdown: string): ParsedChangelogEntry[] {
  const normalized = markdown.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const entries: ParsedChangelogEntry[] = [];

  let currentVersion = '';
  let currentLines: string[] = [];

  for (const line of lines) {
    const match = line.match(/^#\s+(v[\d.]+[^\s]*)\s*$/);
    if (match) {
      if (currentVersion) {
        entries.push({
          version: currentVersion,
          body: currentLines.join('\n').trim(),
        });
      }
      currentVersion = match[1].trim();
      currentLines = [];
    } else if (currentVersion) {
      currentLines.push(line);
    }
  }

  if (currentVersion) {
    entries.push({
      version: currentVersion,
      body: currentLines.join('\n').trim(),
    });
  }

  // Sort newest version first
  return entries.sort((a, b) => compareVersionsDesc(a.version, b.version));
}

export async function getReleases(): Promise<{
  releases: NormalizedRelease[];
  isFallback: boolean;
}> {
  const [releaseNotesMd, changelogMd, apiReleases] = await Promise.all([
    fetchMarkdownFromRepo(RELEASE_NOTES_RAW_URL, 'RELEASE_NOTES.ru.md'),
    fetchMarkdownFromRepo(CHANGELOG_RAW_URL, 'CHANGELOG.ru.md'),
    fetchGitHubReleases(),
  ]);

  const releaseByTag = new Map<string, GitHubRelease>();
  for (const rel of apiReleases) {
    releaseByTag.set(rel.tag_name, rel);
  }

  const releaseNotesMap = new Map<string, string>();
  if (releaseNotesMd) {
    for (const entry of parseChangelogMarkdown(releaseNotesMd)) {
      releaseNotesMap.set(entry.version, entry.body);
    }
  }

  const changelogMap = new Map<string, string>();
  if (changelogMd) {
    for (const entry of parseChangelogMarkdown(changelogMd)) {
      changelogMap.set(entry.version, entry.body);
    }
  }

  const allVersions = Array.from(
    new Set([...releaseNotesMap.keys(), ...changelogMap.keys()])
  )
    .filter((version) => apiReleases.length === 0 || releaseByTag.has(version))
    .sort(compareVersionsDesc);

  if (allVersions.length > 0) {
    const releases: NormalizedRelease[] = allVersions.map((version) => {
      const gh = releaseByTag.get(version);
      const apkAsset =
        gh?.assets?.find((a) => a.name.toLowerCase().endsWith('.apk')) ??
        gh?.assets?.[0];
      const tagUrl = `https://github.com/${REPO}/releases/tag/${version}`;
      const friendlyBody = releaseNotesMap.get(version);
      const techBody = changelogMap.get(version);

      return {
        version,
        name: gh?.name || `GachaPoint ${version}`,
        body: friendlyBody || techBody || 'Описание изменений отсутствует.',
        technicalBody:
          friendlyBody && techBody && friendlyBody !== techBody
            ? techBody
            : undefined,
        publishedAt: gh?.published_at || '',
        formattedDate: formatRuDate(gh?.published_at || ''),
        htmlUrl: gh?.html_url || tagUrl,
        apkUrl: apkAsset?.browser_download_url || buildDirectApkUrl(version),
        apkName: apkAsset?.name || buildApkName(version),
        apkSizeBytes: apkAsset?.size || 0,
        apkSizeFormatted: formatBytes(apkAsset?.size || 0),
        hasDirectApk: Boolean(apkAsset?.browser_download_url),
      };
    });

    return {
      releases,
      isFallback: apiReleases.length === 0,
    };
  }

  // Fallback if CHANGELOG.ru.md is unavailable but GitHub API responded
  if (apiReleases.length > 0) {
    const releases = apiReleases
      .filter((r) => !r.prerelease)
      .map((gh) => {
        const apkAsset =
          gh.assets?.find((a) => a.name.toLowerCase().endsWith('.apk')) ??
          gh.assets?.[0];
        return {
          version: gh.tag_name,
          name: gh.name || gh.tag_name,
          body: gh.body || 'Описание релиза отсутствует.',
          publishedAt: gh.published_at,
          formattedDate: formatRuDate(gh.published_at),
          htmlUrl: gh.html_url,
          apkUrl: apkAsset?.browser_download_url || buildDirectApkUrl(gh.tag_name),
          apkName: apkAsset?.name || buildApkName(gh.tag_name),
          apkSizeBytes: apkAsset?.size || 0,
          apkSizeFormatted: formatBytes(apkAsset?.size || 0),
          hasDirectApk: Boolean(apkAsset?.browser_download_url),
        };
      });
    return { releases, isFallback: false };
  }

  return {
    releases: [
      {
        version: FALLBACK_RELEASE_INFO.version,
        name: `GachaPoint ${FALLBACK_RELEASE_INFO.version}`,
        body: '- Офлайн-учёт круток, подписок, копилки и промокодов.',
        publishedAt: '',
        formattedDate: '',
        htmlUrl: FALLBACK_RELEASE_INFO.htmlUrl,
        apkUrl: FALLBACK_RELEASE_INFO.apkUrl,
        apkName: FALLBACK_RELEASE_INFO.apkName,
        apkSizeBytes: FALLBACK_RELEASE_INFO.apkSizeBytes,
        apkSizeFormatted: formatBytes(FALLBACK_RELEASE_INFO.apkSizeBytes),
        hasDirectApk: false,
      },
    ],
    isFallback: true,
  };
}

export async function getLatestRelease(): Promise<{
  release: NormalizedRelease;
  isFallback: boolean;
}> {
  const { releases, isFallback } = await getReleases();
  const latestWithApi = releases.find((r) => r.hasDirectApk) ?? releases[0];
  return {
    release: {
      ...latestWithApi,
      apkSizeFormatted:
        latestWithApi.apkSizeFormatted ||
        formatBytes(FALLBACK_RELEASE_INFO.apkSizeBytes),
    },
    isFallback,
  };
}
