// Small line drawings, and the side view of a carriage for the train.

const svg = (body: string, box = '0 0 24 24'): string =>
  `<svg viewBox="${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** By carriage id: trunk, leaf, moon, armchair, cup. */
export const PLACE_ICONS: readonly string[] = [
  svg('<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3M7 8v12M17 8v12"/>'),
  svg('<path d="M5 19C4 9 11 4 20 4c0 10-5 16-14 15z"/><path d="M5 19c3-5 6-8 10-10"/>'),
  svg('<path d="M19 15.5A8 8 0 1 1 9 4a7 7 0 0 0 10 11.500z" fill="currentColor"/>'),
  svg('<path d="M6 11V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4"/><path d="M4 11a2 2 0 0 1 2 2v1h12v-1a2 2 0 1 1 3 2v4H3v-4a2 2 0 0 1 1-4zM6 19v2M18 19v2"/>'),
  svg('<path d="M5 8h11v5a5.500 5.500 0 0 1-11 0zM16 9h2a2.500 2.500 0 0 1 0 5h-2M4 21h14M8 2v3M12 2v3"/>'),
];

export const ICONS = {
  pause: svg('<path d="M9 6v12M15 6v12" stroke-width="3"/>'),
  book: svg('<path d="M5 4h13a1 1 0 0 1 1 1v15H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6M9 11h6"/>'),
  // A railway signal set to stop.
  signal: svg('<path d="M7 21V3M4 21h6"/><path d="M7 4.500h13v6H7z" fill="currentColor"/><path d="M16.500 4.500v6" stroke="#7d1f2e"/><circle cx="7" cy="15" r="2"/>'),
  lens: svg('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18" stroke-width="2.200"/>'),
  clash: svg('<path d="M12 3l2 6 6-2-4 5 5 4-7 0 0 6-4-5-5 4 2-7-5-3 7-1z"/>'),
};

const BODY = ['#8a5a34', '#4f6a5c', '#38547a', '#7d1f2e', '#a9372f'];

/** A carriage from the side, with a head in a window for every passenger inside. */
export function carriageArt(id: number, heads: number): string {
  const windows = id === 0
    ? '<rect x="14" y="13" width="14" height="12" rx="1" fill="#f4d58e"/><path d="M40 9v30M54 9v30" stroke="#22202b" stroke-width="2"/>'
    : [0, 1, 2, 3].map((i) => {
      const x = 7 + i * 17;
      const head = i < heads ? `<circle cx="${x + 6.5}" cy="20" r="3.6" fill="#22202b"/><path d="M${x + 1.5} 29c0-7 10-7 10 0z" fill="#22202b"/>` : '';
      return `<rect x="${x}" y="13" width="13" height="16" rx="3" fill="#f4d58e"/>${head}`;
    }).join('');
  const extra = id === 0 && heads ? `<circle cx="21" cy="19" r="3.4" fill="#22202b"/>${heads > 1 ? `<text x="68" y="30" font-size="13" fill="#f3e6cc">+${heads - 1}</text>` : ''}` : '';
  return `<svg viewBox="0 0 80 48" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
<path d="M3 11Q40 1 77 11V38H3z" fill="${BODY[id]}"/><path d="M3 11Q40 1 77 11" fill="none" stroke="#c9973f" stroke-width="2.5"/>
${windows}${extra}<path d="M3 33h74" stroke="#c9973f" stroke-width="1.5"/><path d="M0 38h80v3H0z" fill="#22202b"/>
<g fill="#22202b" stroke="#c9973f" stroke-width="1.5"><circle cx="13" cy="42" r="4.5"/><circle cx="25" cy="42" r="4.5"/><circle cx="55" cy="42" r="4.5"/><circle cx="67" cy="42" r="4.5"/></g></svg>`;
}

export const ENGINE_ART = `<svg viewBox="0 0 48 48" aria-hidden="true">
<path d="M2 14h14v24H2z" fill="#122038"/><rect x="5" y="18" width="8" height="9" rx="1" fill="#f4d58e"/>
<path d="M16 20h20a9 9 0 0 1 9 9v9H16z" fill="#1c2f4a"/><path d="M30 20h3v18h-3zM39 22h3v16h-3z" fill="#c9973f"/>
<path d="M33 20v-7h8v7" fill="#22202b"/><path d="M31 10h12v4H31z" fill="#c9973f"/><path d="M41 36l7 8H36z" fill="#22202b"/>
<g fill="#7d1f2e" stroke="#c9973f" stroke-width="1.5"><circle cx="9" cy="42" r="4.500"/><circle cx="22" cy="41" r="6"/><circle cx="35" cy="41" r="6"/></g></svg>`;

/** A railway clock face showing `minutes` after 23.00. */
export function clockArt(minutes: number): string {
  const total = 23 * 60 + minutes;
  const hour = (total % 720) / 2, minute = (total % 60) * 6;
  const ticks = Array.from({ length: 12 }, (_, i) => `<path d="M24 7v${i % 3 ? 3 : 6}" transform="rotate(${i * 30} 24 24)"/>`).join('');
  return `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="#22202b" stroke-linecap="round">
<circle cx="24" cy="24" r="22" fill="#f3e6cc" stroke="#c9973f" stroke-width="3.500"/><g stroke-width="1.800">${ticks}</g>
<path d="M24 24V13" stroke-width="3.600" transform="rotate(${hour} 24 24)"/><path d="M24 24V8" stroke-width="2.200" stroke="#7d1f2e" transform="rotate(${minute} 24 24)"/>
<circle cx="24" cy="24" r="2.400" fill="#7d1f2e" stroke="none"/></svg>`;
}
