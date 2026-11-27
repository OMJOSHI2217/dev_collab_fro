/**
 * DevCollab Avatar Utilities
 * Generates deterministic SVG initials avatars for developers based on their name.
 */

const PALETTES: [string, string][] = [
  ['#0d9488', '#0284c7'], // Teal to Sky
  ['#4f46e5', '#7c3aed'], // Indigo to Violet
  ['#059669', '#10b981'], // Emerald
  ['#2563eb', '#38bdf8'], // Blue to Light Blue
  ['#0891b2', '#06b6d4'], // Cyan
  ['#9333ea', '#c084fc'], // Purple
  ['#d97706', '#f59e0b'], // Amber
  ['#e11d48', '#f43f5e']  // Rose
];

export function getInitialsAvatar(name: string, bgGradient?: [string, string]): string {
  const cleanName = (name || 'Dev').trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const initials = parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : cleanName.slice(0, 2).toUpperCase() || 'DC';

  let hash = 0;
  for (let i = 0; i < cleanName.length; i++) {
    hash = cleanName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const colorIndex = Math.abs(hash) % PALETTES.length;
  const [c1, c2] = bgGradient || PALETTES[colorIndex];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}" />
        <stop offset="100%" stop-color="${c2}" />
      </linearGradient>
    </defs>
    <rect width="128" height="128" rx="28" fill="url(#grad)" />
    <text x="50%" y="54%" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="50" font-weight="700" fill="#ffffff" text-anchor="middle" dominant-baseline="middle" letter-spacing="1">
      ${initials}
    </text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
