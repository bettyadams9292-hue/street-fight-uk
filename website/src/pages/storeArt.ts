/**
 * The Store's bundle icons: neon line drawings, one per pack, lit by CSS (.bundle-art). Each grows with the pack:
 * a note, a stack, a bag, a case of cash; one heart, three, a crowned heart.
 */
const POUND = (x: number, y: number, size: number) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="'Big Shoulders Display', sans-serif" font-weight="900" font-size="${size}" fill="currentColor" stroke="none">\u00a3</text>`;

const HEART = 'M0 9C-6 4.5-11 0-11-5.5a5.5 5.5 0 0 1 11-1.6 5.5 5.5 0 0 1 11 1.6C11 0 6 4.5 0 9z';
const heart = (x: number, y: number, s: number) => `<path vector-effect="non-scaling-stroke" transform="translate(${x} ${y}) scale(${s})" d="${HEART}"/>`;

const ART: Record<string, string> = {
  'game-licence': `<rect x="12" y="22" width="72" height="52" rx="5"/><path d="M12 36h72"/><circle cx="32" cy="57" r="8"/><path d="M40 57h30M62 57v7M70 57v5"/>`,
  'cash-10k': `<rect x="14" y="30" width="68" height="38" rx="4"/><circle cx="48" cy="49" r="11"/>${POUND(48, 57, 22)}<path d="M22 38h6M68 60h6"/>`,
  'cash-50k': `<path d="M26 28h58v34M18 36h58v34"/><rect x="10" y="44" width="58" height="34" rx="3"/><circle cx="39" cy="61" r="9"/>${POUND(39, 68, 18)}`,
  'cash-150k': `<path d="M38 20h20l-5 11H43z"/><path d="M40 31h16"/><path d="M42 33c-15 7-23 20-21 33 1 9 8 13 27 13s26-4 27-13c2-13-6-26-21-33"/>${POUND(48, 72, 28)}`,
  'cash-500k': `<path d="M22 34l5-9h42l5 9"/><path d="M30 25v-6h36v6"/><rect x="10" y="34" width="76" height="44" rx="5"/><path d="M10 52h76"/><rect x="41" y="47" width="14" height="10"/><circle cx="74" cy="22" r="11"/>${POUND(74, 29, 18)}`,
  'lives-1': heart(48, 52, 3),
  'lives-5': `${heart(27, 54, 1.45)}${heart(69, 54, 1.45)}${heart(48, 46, 2.3)}`,
  'lives-12': `<path d="M33 24l3-14 12 8 12-8 3 14z"/><path d="M33 24h30"/>${heart(48, 60, 2.2)}`,
};

export function bundleArt(id: string): HTMLElement {
  const wrap = document.createElement('span');
  wrap.className = 'bundle-art';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ART[id] ?? ''}</svg>`;
  return wrap;
}
