// Funniest Screenshot On Your Phone — make.fun entry
// Draws, in pure code, a square crop of an Android notification shade at
// 2:47 AM: three notifications that tell one story — 47 tabs open, 1%
// battery, an alarm snoozed 12 times. No images, no network, no clock,
// no randomness: two runs produce byte-identical PNG output.
//
// Run: node main.ts        (Node 22; writes /output/entry.png, 1024x1024)

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 4);

// ---------------------------------------------------------------- pixels
function setPx(x: number, y: number, r: number, g: number, b: number, a = 255): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 4;
  if (a >= 255) {
    buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
  } else {
    const inv = 255 - a;
    buf[i] = (r * a + buf[i] * inv) >> 8;
    buf[i + 1] = (g * a + buf[i + 1] * inv) >> 8;
    buf[i + 2] = (b * a + buf[i + 2] * inv) >> 8;
    buf[i + 3] = 255;
  }
}

function fillRect(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setPx(x, y, c[0], c[1], c[2], c[3] ?? 255);
}

function fillCircle(cx: number, cy: number, r: number, c: number[]): void {
  for (let y = cy - r; y <= cy + r; y++) {
    const dy = y - cy;
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) setPx(x, y, c[0], c[1], c[2], c[3] ?? 255);
  }
}

function ring(cx: number, cy: number, r: number, t: number, c: number[]): void {
  for (let y = cy - r - t; y <= cy + r + t; y++) {
    for (let x = cx - r - t; x <= cx + r + t; x++) {
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (d >= r - t / 2 && d <= r + t / 2) setPx(x, y, c[0], c[1], c[2], c[3] ?? 255);
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, t: number, c: number[]): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    fillCircle(x, y, Math.floor(t / 2), c);
  }
}

function roundRect(x0: number, y0: number, x1: number, y1: number, r: number, c: number[]): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let inside = true;
      const corners: [number, number][] = [[x0 + r, y0 + r], [x1 - r, y0 + r], [x0 + r, y1 - r], [x1 - r, y1 - r]];
      if (x < x0 + r && y < y0 + r) inside = (x - corners[0][0]) ** 2 + (y - corners[0][1]) ** 2 <= r * r;
      else if (x > x1 - r && y < y0 + r) inside = (x - corners[1][0]) ** 2 + (y - corners[1][1]) ** 2 <= r * r;
      else if (x < x0 + r && y > y1 - r) inside = (x - corners[2][0]) ** 2 + (y - corners[2][1]) ** 2 <= r * r;
      else if (x > x1 - r && y > y1 - r) inside = (x - corners[3][0]) ** 2 + (y - corners[3][1]) ** 2 <= r * r;
      if (inside) setPx(x, y, c[0], c[1], c[2], c[3] ?? 255);
    }
  }
}

function roundRectStroke(x0: number, y0: number, x1: number, y1: number, r: number, t: number, c: number[]): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const onBorder =
        (y <= y0 + t || y >= y1 - t || x <= x0 + t || x >= x1 - t) &&
        (() => {
          let inside = true;
          const corners: [number, number][] = [[x0 + r, y0 + r], [x1 - r, y0 + r], [x0 + r, y1 - r], [x1 - r, y1 - r]];
          if (x < x0 + r && y < y0 + r) inside = (x - corners[0][0]) ** 2 + (y - corners[0][1]) ** 2 <= r * r;
          else if (x > x1 - r && y < y0 + r) inside = (x - corners[1][0]) ** 2 + (y - corners[1][1]) ** 2 <= r * r;
          else if (x < x0 + r && y > y1 - r) inside = (x - corners[2][0]) ** 2 + (y - corners[2][1]) ** 2 <= r * r;
          else if (x > x1 - r && y > y1 - r) inside = (x - corners[3][0]) ** 2 + (y - corners[3][1]) ** 2 <= r * r;
          return inside;
        })();
      if (onBorder) setPx(x, y, c[0], c[1], c[2], c[3] ?? 255);
    }
  }
}

// ------------------------------------------------------------------- font
// 5x7 bitmap font, one row per string, '#' = ink.
const FONT: Record<string, string[]> = {
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  B: ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
  C: [" ####", "#    ", "#    ", "#    ", "#    ", "#    ", " ####"],
  D: ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
  F: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  G: [" ####", "#    ", "#    ", "# ###", "#   #", "#   #", " ### "],
  H: ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  I: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "#####"],
  J: ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
  K: ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
  L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
  N: ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
  O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  Q: [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
  R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
  T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  U: ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  V: ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  W: ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
  X: ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
  Y: ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
  Z: ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
  a: ["     ", "     ", " ### ", "    #", " ####", "#   #", " ####"],
  b: ["#    ", "#    ", "#### ", "#   #", "#   #", "#   #", "#### "],
  c: ["     ", "     ", " ####", "#    ", "#    ", "#    ", " ####"],
  d: ["    #", "    #", " ####", "#   #", "#   #", "#   #", " ####"],
  e: ["     ", "     ", " ### ", "#   #", "#####", "#    ", " ### "],
  f: ["  ## ", " #  #", " #   ", "###  ", " #   ", " #   ", " #   "],
  g: ["     ", " ### ", "    #", " ####", "#   #", " ####", " ##  "],
  h: ["#    ", "#    ", "#### ", "#   #", "#   #", "#   #", "#   #"],
  i: ["  #  ", "     ", " ##  ", "  #  ", "  #  ", "  #  ", " ### "],
  j: ["   # ", "     ", "  ## ", "   # ", "   # ", "   # ", " ##  "],
  k: ["#    ", "#    ", "# #  ", "# #  ", "##   ", "# #  ", "#  # "],
  l: [" ##  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  m: ["     ", "     ", "## # ", "# # #", "# # #", "# # #", "# # #"],
  n: ["     ", "     ", "#### ", "#   #", "#   #", "#   #", "#   #"],
  o: ["     ", "     ", " ### ", "#   #", "#   #", "#   #", " ### "],
  p: ["     ", "     ", "#### ", "#   #", "#   #", "#### ", "#    "],
  q: ["     ", "     ", " ####", "#   #", "#   #", " ####", "    #"],
  r: ["     ", "     ", "# ## ", "##  #", "#    ", "#    ", "#    "],
  s: ["     ", "     ", " ####", "#    ", " ### ", "    #", "#### "],
  t: [" #   ", " #   ", "###  ", " #   ", " #   ", " #   ", "  ## "],
  u: ["     ", "     ", "#   #", "#   #", "#   #", "#   #", " ### "],
  v: ["     ", "     ", "#   #", "#   #", "#   #", " # # ", "  #  "],
  w: ["     ", "     ", "#   #", "# # #", "# # #", "# # #", " # # "],
  x: ["     ", "     ", "#   #", " # # ", "  #  ", " # # ", "#   #"],
  y: ["     ", "     ", "#   #", "#   #", " # # ", "  #  ", " #   "],
  z: ["     ", "     ", "#####", "   # ", "  #  ", " #   ", "#####"],
  "0": [" ### ", "#  ##", "# # #", "##  #", "#   #", "#   #", " ### "],
  "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
  "3": ["#### ", "    #", "    #", " ### ", "    #", "    #", "#### "],
  "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
  "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
  "6": [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "],
  "7": ["#####", "    #", "   # ", "  #  ", "  #  ", "  #  ", "  #  "],
  "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
  "9": [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
  " ": ["     ", "     ", "     ", "     ", "     ", "     ", "     "],
  ".": ["     ", "     ", "     ", "     ", "     ", "     ", " ##  "],
  ",": ["     ", "     ", "     ", "     ", " ##  ", " ##  ", " #   "],
  ":": ["     ", " ##  ", " ##  ", "     ", " ##  ", " ##  ", "     "],
  "!": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "],
  "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
  "'": ["  #  ", "  #  ", " #   ", "     ", "     ", "     ", "     "],
  "-": ["     ", "     ", "     ", " ### ", "     ", "     ", "     "],
  "(": ["   # ", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   # "],
  ")": [" #   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", " #   "],
  "%": ["##  #", "## # ", "  #  ", " #   ", "#  ##", "#  ##", "     "],
  "/": ["    #", "   # ", "   # ", "  #  ", " #   ", " #   ", "#    "],
  "&": [" ### ", "#   #", "# #  ", " #   ", "# # #", "#  # ", " ## #"],
  "+": ["     ", "  #  ", "  #  ", " ### ", "  #  ", "  #  ", "     "],
};

function textWidth(text: string, scale: number): number {
  return text.length * (5 * scale + scale) - scale;
}

function drawChar(x: number, y: number, ch: string, scale: number, c: number[], bold: boolean): void {
  const g = FONT[ch] ?? FONT["?"];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if (g[row][col] === "#") {
        fillRect(x + col * scale, y + row * scale, x + col * scale + scale - 1, y + row * scale + scale - 1, c);
        if (bold) fillRect(x + col * scale + Math.max(1, Math.floor(scale / 3)), y + row * scale, x + col * scale + scale - 1 + Math.max(1, Math.floor(scale / 3)), y + row * scale + scale - 1, c);
      }
    }
  }
}

function drawText(x: number, y: number, text: string, scale: number, c: number[], bold = false): void {
  let cx = x;
  for (const ch of text) {
    drawChar(cx, y, ch, scale, c, bold);
    cx += 5 * scale + scale;
  }
}

// Greedy word wrap; returns lines.
function wrap(text: string, scale: number, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxW) cur = trial;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ------------------------------------------------------------------ icons
function chromeIcon(cx: number, cy: number, r: number): void {
  // Outer ring split into three coloured arcs, blue centre.
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx, dy = y - cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > r || d < r * 0.42) continue;
      let ang = (Math.atan2(dy, dx) * 180) / Math.PI; // -180..180
      if (ang < 0) ang += 360;
      let c: number[];
      if (ang >= 330 || ang < 90) c = [234, 67, 53]; // red, top-right
      else if (ang >= 90 && ang < 210) c = [251, 188, 4]; // yellow, bottom-left
      else c = [52, 168, 83]; // green, top-left
      setPx(x, y, c[0], c[1], c[2]);
    }
  }
  fillCircle(cx, cy, Math.floor(r * 0.42), [66, 133, 244]); // blue centre
  ring(cx, cy, Math.floor(r * 0.42), 3, [255, 255, 255]);
}

function batteryIcon(x: number, y: number, w: number, h: number): void {
  // Red outline, a sliver of charge left, nub on the right.
  roundRectStroke(x, y, x + w, y + h, 8, 5, [220, 60, 50]);
  fillRect(x + 8, y + 8, x + 8 + Math.floor((w - 16) * 0.08), y + h - 8, [220, 60, 50]);
  fillRect(x + w + 2, y + Math.floor(h / 3), x + w + 9, y + Math.floor((2 * h) / 3), [220, 60, 50]);
}

function alarmIcon(cx: number, cy: number, r: number): void {
  const dark = [30, 34, 44];
  // small bells on top, short legs below
  line(cx - r + 12, cy - r + 8, cx - r - 2, cy - r - 8, 7, dark);
  line(cx + r - 12, cy - r + 8, cx + r + 2, cy - r - 8, 7, dark);
  line(cx - r + 14, cy + r - 4, cx - r + 4, cy + r + 10, 7, dark);
  line(cx + r - 14, cy + r - 4, cx + r - 4, cy + r + 10, 7, dark);
  fillCircle(cx, cy, r, [255, 255, 255]);
  ring(cx, cy, r, 5, dark);
  line(cx, cy, cx - 2, cy - Math.floor(r * 0.55), 6, dark); // hour hand
  line(cx, cy, cx + Math.floor(r * 0.5), cy + 2, 6, dark); // minute hand
  fillCircle(cx, cy, 5, dark);
}

// ------------------------------------------------------------------ scene
function wallpaper(): void {
  const top = [13, 20, 38];
  const bot = [32, 48, 84];
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const r = Math.round(top[0] + (bot[0] - top[0]) * t);
    const g = Math.round(top[1] + (bot[1] - top[1]) * t);
    const b = Math.round(top[2] + (bot[2] - top[2]) * t);
    for (let x = 0; x < W; x++) setPx(x, y, r, g, b);
  }
  // Soft blurred blobs (radial falloff, layered alpha).
  const blobs: [number, number, number, number[]][] = [
    [180, 180, 340, [45, 130, 140]], // teal, upper left
    [880, 300, 300, [110, 70, 150]], // purple, upper right
    [760, 880, 380, [150, 90, 50]], // warm amber, lower right
    [150, 850, 300, [40, 80, 130]], // deep blue, lower left
  ];
  for (const [cx, cy, R, c] of blobs) {
    for (let y = cy - R; y <= cy + R; y++) {
      for (let x = cx - R; x <= cx + R; x++) {
        const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / R;
        if (d >= 1) continue;
        const a = Math.round(115 * (1 - d) * (1 - d));
        setPx(x, y, c[0], c[1], c[2], a);
      }
    }
  }
}

function statusBar(): void {
  const white = [255, 255, 255];
  drawText(56, 18, "2:47", 5, white, true);
  // signal bars, right side
  let bx = 716;
  for (let i = 0; i < 4; i++) {
    const h = 8 + i * 6;
    fillRect(bx, 44 - h, bx + 12, 44, white);
    bx += 18;
  }
  // wifi: three upward arcs (angle-limited rings) + dot
  const wx = 812, wy = 52;
  for (const r of [26, 18, 10]) {
    for (let a = -135; a <= -45; a += 2) {
      const rad = (a * Math.PI) / 180;
      const px = Math.round(wx + r * Math.cos(rad));
      const py = Math.round(wy + r * Math.sin(rad));
      fillCircle(px, py, 2, white);
    }
  }
  fillCircle(wx, wy - 2, 4, white);
  // battery: outline + 1% red sliver, "1%" printed after it
  roundRectStroke(852, 18, 900, 42, 6, 3, white);
  fillRect(856, 22, 858, 38, [235, 70, 60]);
  fillRect(902, 26, 908, 34, white);
  drawText(916, 20, "1%", 3, white, true);
}

function card(y: number, h: number, app: string, time: string, title: string, body: string, icon: (cx: number, cy: number) => void): void {
  const x0 = 56, x1 = 968;
  roundRect(x0, y, x1, y + h, 34, [238, 241, 245, 244]);
  const icx = x0 + 78, icy = y + 76;
  icon(icx, icy);
  const tx = x0 + 168;
  drawText(tx, y + 30, app, 3, [110, 116, 128], true);
  const tw = textWidth(time, 3);
  drawText(x1 - 36 - tw, y + 30, time, 3, [110, 116, 128]);
  drawText(tx, y + 66, title, 6, [16, 20, 28], true);
  const lines = wrap(body, 4, x1 - 36 - tx);
  lines.forEach((ln, i) => drawText(tx, y + 124 + i * 34, ln, 4, [64, 70, 82]));
}

function main(): void {
  wallpaper();
  // Notification shade: dark translucent veil over the wallpaper.
  fillRect(0, 64, W - 1, H - 1, [7, 11, 20, 150]);
  statusBar();
  // drag handle
  roundRect(452, 84, 572, 92, 4, [255, 255, 255, 120]);
  drawText(56, 112, "Sunday, December 6", 3, [200, 206, 216]);
  drawText(968 - textWidth("3 notifications", 3), 112, "3 notifications", 3, [200, 206, 216]);

  card(150, 224, "Chrome", "2:47 AM", "47 tabs still open",
    "One of them has sound on. We don't know which.",
    (cx, cy) => chromeIcon(cx, cy, 46));
  card(402, 224, "Battery", "2:46 AM", "1% battery left",
    "Your phone dies in 3 minutes. It has accepted this.",
    (cx, cy) => batteryIcon(cx - 46, cy - 22, 92, 44));
  card(654, 224, "Alarm", "2:31 AM", "WAKE UP",
    "Snoozed 12 times. It quit.",
    (cx, cy) => alarmIcon(cx, cy, 40));

  // home indicator
  roundRect(412, 986, 612, 994, 4, [255, 255, 255, 200]);

  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", encodePNG());
  console.log("wrote /output/entry.png");
}

// ------------------------------------------------------------ PNG encoder
// Deterministic: fixed filter 0 per row, zlib level 9, no ancillary chunks.
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePNG(): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    raw.set(buf.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  const idat = deflateSync(raw, { level: 9 });
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}

main();
