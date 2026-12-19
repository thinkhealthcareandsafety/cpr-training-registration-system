// Where the photo and name go on the supplied certificate (2160 x 2700), shared by the PDF and the preview.
export const SHEET = { w: 2160, h: 2700 };
export const PHOTO = { w: 1484, h: 1430 };
const TILT = { rot: -2.5, cx: 1070.6, cy: 1226.1 };
// Great Vibes has no Hindi letters, so Hindi names use a Hindi handwriting face.
export const fontFor = (f, t) => (/\p{Script=Devanagari}/u.test(t) ? 'hand' : f);

/** A name typed all in capitals or all in small letters is unreadable in cursive. */
export function niceName(n) {
  if (n !== n.toUpperCase() && n !== n.toLowerCase()) return n;
  return n.toLowerCase().replace(/(^|[\s.'’(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}

// Line icons on a 24-unit grid, drawn in the pills.
export const ICONS = {
  calendar: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M3 10h18'],
  pin: ['M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0', 'M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0z'],
};
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** 2026-11-26 -> 26 NOV 2026 */
export const pillDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${Number(m[3])} ${MON[m[2] - 1]} ${m[1]}` : ''; };
// The date and venue pills under the name, tilted with the card. They grow with the text and shrink it to fit before the CPR heart.
const ROW = { rot: -2.5, cx: 849.5, cy: 2354, h: 96, x: 600, gap: 34, right: 1652, size: 48, min: 36 };
const PILLS = [
  { fill: '#034D70', ink: '#FFFFFF', icon: 'calendar', iw: 44, scale: 2.2, padL: 37, gapI: 26, padR: 50 },
  { fill: '#FFC20F', ink: '#06344B', icon: 'pin', iw: 34, scale: 1.95, padL: 42, gapI: 30, padR: 50 },
];
function pills(d, measure) {
  const texts = [pillDate(d.date), String(d.venue || '').trim().toUpperCase()];
  // Size and letter spacing (in ems) per pill.
  const shown = PILLS.map((p, i) => ({ ...p, text: texts[i], size: ROW.size, track: 0.09 })).filter((p) => p.text);
  // The Hindi face has no Latin letters or punctuation, so a mixed venue is drawn in runs: Hindi letters (and the spaces between them) in Mukta, the rest in Figtree.
  const runs = (t) => (t.match(/[\p{Script=Devanagari}\u200C\u200D]+(?:\s+[\p{Script=Devanagari}\u200C\u200D]+)*|[^\p{Script=Devanagari}\u200C\u200D]+/gu) || [])
    .map((r) => ({ text: r, font: /\p{Script=Devanagari}/u.test(r) ? 'pillHi' : 'pill' }));
  const runW = (r, p) => measure(r.text, r.font, p.size) + p.size * p.track * [...r.text].length;
  const textW = (p) => runs(p.text).reduce((s, r) => s + runW(r, p), 0) - p.size * p.track;
  const pillW = (p) => p.padL + p.iw + p.gapI + textW(p) + p.padR;
  const over = () => shown.reduce((s, p) => s + pillW(p), 0) + ROW.gap * (shown.length - 1) > ROW.right - ROW.x;
  const last = shown[shown.length - 1];
  // A long venue first closes up its letters; then both pills get smaller together, so they still match; the venue is shortened only as a last resort.
  while (last && over() && last.track > 0.03) last.track = Math.round((last.track - 0.01) * 100) / 100;
  while (over() && shown[0].size > ROW.min) for (const p of shown) p.size -= 1;
  while (last && last.text.length > 4 && over()) last.text = last.text.slice(0, -2).replace(/[\s,.;:–-]+$/u, '') + '…';
  const out = [], turn = { rot: ROW.rot, cx: ROW.cx, cy: ROW.cy };
  let x = ROW.x;
  for (const p of shown) {
    const w = pillW(p), parts = runs(p.text);
    out.push({ type: 'rect', x, y: ROW.cy - ROW.h / 2, w, h: ROW.h, r: ROW.h / 2, color: p.fill, ...turn });
    out.push({ type: 'icon', paths: ICONS[p.icon], x: x + p.padL + p.iw / 2 - 12 * p.scale, y: ROW.cy - 12 * p.scale, scale: p.scale, color: p.ink, ...turn });
    // Capitals are 0.7 of the size high in Figtree, so this centres them in the pill; Hindi sits a little higher for its top line.
    const y = ROW.cy + p.size * (parts.some((r) => r.font === 'pillHi') ? 0.3 : 0.35);
    let tx = x + p.padL + p.iw + p.gapI;
    for (const r of parts) {
      out.push({ type: 'text', text: r.text, font: r.font, size: p.size, ls: p.size * p.track, x: tx, y, color: p.ink, opacity: 1, ...turn });
      tx += runW(r, p);
    }
    x += w + ROW.gap;
  }
  return out;
}

const WM = { w: 330, h: Math.round(330 * 0.815000) };
/** d: {name, photo: bool, watermark: 'white' | 'red' | 'none', date: 'YYYY-MM-DD', venue}; measure(text, font, size) -> width */
export function layout(d, measure) {
  const out = pills(d, measure);
  if (d.photo) {
    out.push({ type: 'image', key: 'photo', x: TILT.cx - PHOTO.w / 2, y: TILT.cy - PHOTO.h / 2, ...PHOTO, cover: true, ...TILT });
    // The CPR heart sits in the lower right corner of the photo, turned with it.
    if (d.watermark === 'white' || d.watermark === 'red') out.push({ type: 'image', key: 'watermark-' + d.watermark, x: TILT.cx + PHOTO.w / 2 - WM.w - 46, y: TILT.cy + PHOTO.h / 2 - WM.h - 46, ...WM, ...TILT });
  }
  const text = d.name ? niceName(d.name) : 'Your name';
  const font = fontFor('script', text);
  let size = font === 'hand' ? 92 : 132;
  while (size > 36 && measure(text, font, size) > 1000) size -= 2;
  // Sits on the "I, ____" line, which slopes with the photo.
  out.push({ type: 'text', text, font, size, x: 1160 - measure(text, font, size) / 2, y: 2156, color: '#034E70', opacity: d.name ? 1 : 0.35, rot: -2.5, cx: 1160, cy: 2156 });
  return out;
}
