import { containsInappropriateLanguage } from './moderation';

export interface SafeLinkPreview {
  url: string;
  domain: string;
  title: string;
}

const KNOWN_SITE_NAMES: Record<string, string> = {
  'youtube.com': 'YouTube Video',
  'youtu.be': 'YouTube Video',
  'open.spotify.com': 'Spotify Music / Playlist',
  'spotify.com': 'Spotify',
  'x.com': 'Post on X',
  'twitter.com': 'Post on X',
  'github.com': 'GitHub Repository',
  'en.wikipedia.org': 'Wikipedia Article',
  'wikipedia.org': 'Wikipedia',
  'docs.google.com': 'Google Document',
  'drive.google.com': 'Google Drive Item',
  'notion.so': 'Notion Page',
  'sunbeam-joy.netlify.app': 'Sunbeam Cozy Space',
  'figma.com': 'Figma Design',
  'bandcamp.com': 'Bandcamp Release',
  'letterboxd.com': 'Letterboxd Film Note',
  'goodreads.com': 'Goodreads Book',
};

function isBlockedPrivateOrIpHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (!lower || lower === 'localhost' || lower.endsWith('.local') || lower.endsWith('.internal')) {
    return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(lower) || lower.includes(':')) {
    return true;
  }
  return false;
}

function buildFriendlyTitle(parsed: URL, cleanDomain: string): string {
  const currentHostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname.toLowerCase().replace(/^www\./, '')
      : '';
  const known =
    KNOWN_SITE_NAMES[cleanDomain] ??
    (currentHostname && cleanDomain === currentHostname ? 'Sunbeam Cozy Space' : undefined);
  const segments = parsed.pathname
    .split('/')
    .map((s) => {
      try {
        return decodeURIComponent(s).replace(/[-_]+/g, ' ').trim();
      } catch {
        return s.replace(/[-_]+/g, ' ').trim();
      }
    })
    .filter((s) => s.length >= 2 && s.length <= 60 && !/^(watch|shorts|status|p|reel|dp)$/i.test(s));

  if (known && segments.length > 0) {
    const tail = segments[segments.length - 1];
    if (tail && !/^[A-Za-z0-9]{11,}$/.test(tail)) {
      return `${known} · ${tail}`.slice(0, 110);
    }
    return known;
  }
  if (known) return known;

  if (segments.length > 0) {
    const joined = segments.slice(0, 2).join(' / ');
    return `${cleanDomain} · ${joined}`.slice(0, 110);
  }
  return cleanDomain.slice(0, 100);
}

export function extractFirstHttpsUrlFromText(text: string): string | null {
  const match = text.match(/https:\/\/[^\s<>"'`]+/i);
  return match ? match[0].replace(/[),.!?;:]+$/, '') : null;
}

export function validateSafeHttpsLink(rawUrl: string): SafeLinkPreview {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Enter an https:// link or clear the link field.');
  }
  if (trimmed.length > 260) {
    throw new Error('Links inside 1-on-1 rooms must be 260 characters or shorter.');
  }
  if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) {
    throw new Error('Unsafe link scheme blocked.');
  }

  const normalizedInput = /^https:\/\//i.test(trimmed)
    ? trimmed
    : /^http:\/\//i.test(trimmed)
      ? (() => {
          throw new Error('Only secure https:// web links are allowed in preview cards.');
        })()
      : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalizedInput);
  } catch {
    throw new Error('Please enter a valid web address (e.g., https://example.com).');
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new Error('Only clean https:// web links without embedded credentials are allowed.');
  }

  const cleanDomain = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (!cleanDomain.includes('.') || isBlockedPrivateOrIpHost(cleanDomain)) {
    throw new Error('Local or numeric IP links are not allowed.');
  }

  if (containsInappropriateLanguage(parsed.href)) {
    throw new Error('Please keep shared web links warm and family-friendly.');
  }

  const finalUrl = parsed.href;
  if (finalUrl.length > 260) {
    throw new Error('Links inside 1-on-1 rooms must be 260 characters or shorter.');
  }

  return {
    url: finalUrl,
    domain: cleanDomain.slice(0, 100),
    title: buildFriendlyTitle(parsed, cleanDomain),
  };
}
