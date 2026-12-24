const fs = require("fs-extra");
const path = require("path");
const { createCanvas, registerFont } = require("canvas");
const GIFEncoder = require("gif-encoder-2");

const MIN_BET = 100;
const MAX_BET = 10000000000000000;
const MAX_SPINS = 100;
const SPIN_WINDOW = 3600000;

const SYMBOLS = ["cherry", "lemon", "grape", "bell", "diamond", "seven", "wild"];
const WEIGHTS = { cherry: 26, lemon: 22, grape: 18, bell: 13, diamond: 8, seven: 5, wild: 5 };
const PAYTABLE = { cherry: 5, lemon: 7, grape: 11, bell: 22, diamond: 55, seven: 130, wild: 300, cherryPair: 1 };
const PAYLINES = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
const EMOJI = { cherry: "🍒", lemon: "🍋", grape: "🍇", bell: "🔔", diamond: "💎", seven: "7️⃣", wild: "⭐" };
const LINE_COLORS = ["#ff4d6d", "#4dd2ff", "#7dff9b", "#ffd54a", "#e07dff"];

const TIERS = [
  { min: 50, name: "JACKPOT", from: "#ff3d4d", to: "#ffb300", text: "#ffffff", coins: 64 },
  { min: 15, name: "MEGA WIN", from: "#ff7a18", to: "#ffd54a", text: "#ffffff", coins: 48 },
  { min: 5, name: "BIG WIN", from: "#ffd54a", to: "#ff9f1c", text: "#4a1d00", coins: 34 },
  { min: 1, name: "NICE WIN", from: "#ffe066", to: "#ffb627", text: "#4a1d00", coins: 22 },
  { min: 0, name: "WIN", from: "#ffe9a0", to: "#ffc94d", text: "#4a1d00", coins: 12 }
];

const W = 560;
const H = 490;
const REEL_W = 146;
const GAP = 8;
const REEL_X = (W - (3 * REEL_W + 2 * GAP)) / 2;
const CELL_H = 88;
const WIN_H = CELL_H * 3;
const REEL_Y = 100;
const BANNER_Y = 390;
const BANNER_H = 50;
const SYMBOL_SCALE = 0.95;
const STOP_FRAMES = [14, 20, 26];
const TRACK_LENGTH = [12, 16, 20];
const RESULT_FRAMES = 10;

const FONT_FILE = path.join(__dirname, "assets", "font", "NotoSans-Bold.ttf");
let FONT = "sans-serif";
if (fs.existsSync(FONT_FILE)) {
  registerFont(FONT_FILE, { family: "SAANSlot" });
  FONT = "SAANSlot";
}

const TOTAL_WEIGHT = SYMBOLS.reduce((sum, s) => sum + WEIGHTS[s], 0);

const rand = n => Math.floor(Math.random() * n);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

function formatMoney(num) {
  const n = Number(num);
  if (n === Infinity || isNaN(n)) return "∞";
  if (n < 1000) return n.toFixed(0);
  const units = [
    { v: 1e12, s: "T" },
    { v: 1e9, s: "B" },
    { v: 1e6, s: "M" },
    { v: 1e3, s: "K" }
  ];
  for (const u of units) {
    if (n >= u.v) return (n / u.v).toFixed(2).replace(/\.00$/, "") + u.s;
  }
  return n.toLocaleString();
}

function parseAmount(input) {
  if (!input) return NaN;
  const a = String(input).toLowerCase();
  if (a.endsWith("k")) return parseFloat(a) * 1e3;
  if (a.endsWith("m")) return parseFloat(a) * 1e6;
  if (a.endsWith("b")) return parseFloat(a) * 1e9;
  if (a.endsWith("t")) return parseFloat(a) * 1e12;
  return parseInt(a);
}

function randomSymbol() {
  let r = Math.random() * TOTAL_WEIGHT;
  for (const s of SYMBOLS) {
    r -= WEIGHTS[s];
    if (r < 0) return s;
  }
  return SYMBOLS[0];
}

function rollGrid() {
  return [0, 1, 2].map(() => [randomSymbol(), randomSymbol(), randomSymbol()]);
}

function linePay(line) {
  if (line.every(s => s === "wild")) return { amount: PAYTABLE.wild, count: 3 };
  const base = line.find(s => s !== "wild");
  if (line.every(s => s === base || s === "wild")) return { amount: PAYTABLE[base], count: 3 };
  const cherryish = s => s === "cherry" || s === "wild";
  if (cherryish(line[0]) && cherryish(line[1])) return { amount: PAYTABLE.cherryPair, count: 2 };
  return { amount: 0, count: 0 };
}

function evaluate(grid) {
  const wins = [];
  let units = 0;
  PAYLINES.forEach((rows, index) => {
    const pay = linePay(rows.map((row, col) => grid[col][row]));
    if (pay.amount > 0) {
      wins.push({ index, rows, count: pay.count });
      units += pay.amount;
    }
  });
  return { wins, multiplier: units / PAYLINES.length };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, cx, cy, outer, inner, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function ball(ctx, x, y, r, light, base, dark, outline) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, light);
  g.addColorStop(0.55, base);
  g.addColorStop(1, dark);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x - r * 0.4, y - r * 0.45, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fill();
}

function leaf(ctx, x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(w * 0.5, -h, w, 0);
  ctx.quadraticCurveTo(w * 0.5, h * 0.6, 0, 0);
  const g = ctx.createLinearGradient(0, -h, w, 0);
  g.addColorStop(0, "#7be06a");
  g.addColorStop(1, "#2f8f2a");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#1f6a1c";
  ctx.stroke();
  ctx.restore();
}

const SYMBOL_DRAW = {
  cherry(ctx) {
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2f7d2a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-17, 2);
    ctx.quadraticCurveTo(-14, -24, 8, -32);
    ctx.moveTo(15, 10);
    ctx.quadraticCurveTo(14, -20, 8, -32);
    ctx.stroke();
    leaf(ctx, 8, -32, 30, 14, -0.35);
    ball(ctx, -18, 18, 19, "#ff9a9a", "#e0112b", "#7d0018", "#5a0012");
    ball(ctx, 16, 24, 18, "#ff9a9a", "#e0112b", "#7d0018", "#5a0012");
  },

  lemon(ctx) {
    ctx.save();
    ctx.rotate(-0.45);
    const g = ctx.createRadialGradient(-10, -10, 4, 0, 0, 40);
    g.addColorStop(0, "#fff7a0");
    g.addColorStop(0.55, "#ffd91a");
    g.addColorStop(1, "#c99700");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#a67c00";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (const x of [-36, 36]) {
      ctx.beginPath();
      ctx.arc(x, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(-10, -11, 13, 6, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fill();
    leaf(ctx, 4, -23, 26, 12, -0.5);
    ctx.restore();
  },

  grape(ctx) {
    const pts = [[-24, -16], [0, -16], [24, -16], [-12, 6], [12, 6], [0, 28]];
    ctx.strokeStyle = "#6b4a1f";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(2, -38, 8, -42);
    ctx.stroke();
    leaf(ctx, 4, -36, 28, 13, -0.4);
    for (const [x, y] of pts) ball(ctx, x, y, 14, "#e6bcff", "#8a2be2", "#4a0f86", "#3a0a6b");
  },

  bell(ctx) {
    const g = ctx.createLinearGradient(-38, 0, 38, 0);
    g.addColorStop(0, "#b37a00");
    g.addColorStop(0.35, "#fff3a0");
    g.addColorStop(0.65, "#ffc400");
    g.addColorStop(1, "#9a6600");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#7a4d00";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -34, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7, -29);
    ctx.bezierCurveTo(-36, -27, -30, 8, -38, 22);
    ctx.lineTo(38, 22);
    ctx.bezierCurveTo(30, 8, 36, -27, 7, -29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, -41, 20, 82, 10, 5);
    ctx.fill();
    ctx.stroke();
    ball(ctx, 0, 36, 7, "#fff3a0", "#ffc400", "#9a6600", "#7a4d00");
    ctx.beginPath();
    ctx.ellipse(-14, -6, 5, 16, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fill();
  },

  diamond(ctx) {
    const shapes = [
      [[-26, -30], [26, -30], [12, -12], [-12, -12], "#e6fbff"],
      [[-40, -12], [-26, -30], [-12, -12], null, "#8fe3ff"],
      [[40, -12], [26, -30], [12, -12], null, "#5ccdf5"],
      [[-40, -12], [-12, -12], [0, 30], null, "#2fb4ee"],
      [[-12, -12], [12, -12], [0, 30], null, "#7adcff"],
      [[12, -12], [40, -12], [0, 30], null, "#1a90d6"]
    ];
    for (const shape of shapes) {
      const color = shape[4];
      const pts = shape.slice(0, 4).filter(Boolean);
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0a5a96";
    ctx.beginPath();
    ctx.moveTo(-26, -30);
    ctx.lineTo(26, -30);
    ctx.lineTo(40, -12);
    ctx.lineTo(0, 30);
    ctx.lineTo(-40, -12);
    ctx.closePath();
    ctx.stroke();
    starPath(ctx, -18, -22, 7, 2, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  },

  seven(ctx) {
    ctx.font = `bold 104px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.lineWidth = 14;
    ctx.strokeStyle = "#ffd54a";
    ctx.strokeText("7", 0, 4);
    ctx.shadowColor = "transparent";
    const g = ctx.createLinearGradient(0, -40, 0, 46);
    g.addColorStop(0, "#ff7a7a");
    g.addColorStop(0.5, "#e0112b");
    g.addColorStop(1, "#8a0018");
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#7a0010";
    ctx.strokeText("7", 0, 4);
    ctx.fillStyle = g;
    ctx.fillText("7", 0, 4);
  },

  wild(ctx) {
    const g = ctx.createRadialGradient(-8, -12, 4, 0, 0, 44);
    g.addColorStop(0, "#fff7b0");
    g.addColorStop(0.55, "#ffcc1a");
    g.addColorStop(1, "#c98a00");
    starPath(ctx, 0, 2, 42, 19);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#8a4b00";
    ctx.stroke();
    roundRect(ctx, -32, -8, 64, 22, 11);
    const band = ctx.createLinearGradient(0, -8, 0, 14);
    band.addColorStop(0, "#ff4d5e");
    band.addColorStop(1, "#a30f26");
    ctx.fillStyle = band;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffd54a";
    ctx.stroke();
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("WILD", 0, 4);
  }
};

function drawSymbol(ctx, name, cx, cy, alpha = 1, stretch = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(SYMBOL_SCALE, SYMBOL_SCALE * stretch);
  ctx.globalAlpha = alpha;
  SYMBOL_DRAW[name](ctx);
  ctx.restore();
}

function drawCoin(ctx, x, y, r, angle) {
  const squash = Math.max(Math.abs(Math.cos(angle)), 0.25);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(squash, 1);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, "#fff4a8");
  g.addColorStop(0.6, "#ffc72c");
  g.addColorStop(1, "#c98a00");
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#8a5a00";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(138,90,0,0.7)";
  ctx.stroke();
  ctx.restore();
}

const COINS = Array.from({ length: 64 }, (_, i) => ({
  x: ((i * 79 + 23) % (W - 40)) + 20,
  y: -((i * 53) % 220),
  v: 46 + (i % 6) * 9,
  r: 9 + (i % 4) * 2.5,
  p: i * 0.9
}));

function drawCoins(ctx, step, count) {
  for (let i = 0; i < count; i++) {
    const c = COINS[i];
    const y = c.y + step * c.v;
    if (y < -20 || y > H + 20) continue;
    drawCoin(ctx, c.x + Math.sin(step + c.p) * 8, y, c.r, step * 0.9 + c.p);
  }
}

const BULBS = (() => {
  const pts = [];
  const x1 = 16;
  const x2 = W - 16;
  const y1 = 16;
  const y2 = H - 16;
  const step = 27;
  for (let x = x1; x < x2; x += step) pts.push({ x, y: y1 });
  for (let y = y1; y < y2; y += step) pts.push({ x: x2, y });
  for (let x = x2; x > x1; x -= step) pts.push({ x, y: y2 });
  for (let y = y2; y > y1; y -= step) pts.push({ x: x1, y });
  return pts;
})();

const SPARKS = Array.from({ length: 30 }, (_, i) => ({
  x: (i * 97 + 31) % W,
  y: (i * 61 + 17) % H,
  r: 0.8 + (i % 3) * 0.5,
  p: i * 0.7
}));

function drawBackground(ctx, tick) {
  const bg = ctx.createRadialGradient(W / 2, H * 0.4, 40, W / 2, H * 0.4, H * 0.85);
  bg.addColorStop(0, "#8b0f2a");
  bg.addColorStop(1, "#22040d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255,230,160,0.05)";
  for (const [x1, x2] of [[60, 200], [230, 330], [360, 500]]) {
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(x1, H);
    ctx.lineTo(x2, H);
    ctx.closePath();
    ctx.fill();
  }

  for (const s of SPARKS) {
    const alpha = 0.2 + 0.5 * Math.abs(Math.sin(tick * 0.3 + s.p));
    ctx.fillStyle = `rgba(255,225,150,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBulbs(ctx, tick) {
  BULBS.forEach((b, i) => {
    const on = (i + tick) % 4 < 2;
    ctx.save();
    if (on) {
      ctx.shadowColor = "rgba(255,220,100,0.95)";
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = on ? "#fff2a8" : "#7a4a10";
    ctx.fill();
    ctx.restore();
  });
}

function drawTitle(ctx, tick) {
  const w = 280;
  const h = 52;
  const x = (W - w) / 2;
  const y = 28;

  roundRect(ctx, x, y, w, h, 26);
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, "#e8283f");
  fill.addColorStop(1, "#8d0f27");
  ctx.fillStyle = fill;
  ctx.fill();
  const rim = ctx.createLinearGradient(0, y, 0, y + h);
  rim.addColorStop(0, "#fff0a8");
  rim.addColorStop(1, "#c98a12");
  ctx.lineWidth = 4;
  ctx.strokeStyle = rim;
  ctx.stroke();

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold 34px ${FONT}`;
  const gold = ctx.createLinearGradient(0, y + 8, 0, y + h - 8);
  gold.addColorStop(0, "#fff6c9");
  gold.addColorStop(0.5, "#ffd54a");
  gold.addColorStop(1, "#e69a0c");
  ctx.fillStyle = gold;
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillText("JILI SLOT", W / 2, y + h / 2 + 2);
  ctx.restore();

  const twinkle = 1 + 0.25 * Math.sin(tick * 0.6);
  for (const sx of [x - 22, x + w + 22]) {
    starPath(ctx, sx, y + h / 2, 12 * twinkle, 5 * twinkle);
    ctx.fillStyle = "#ffd54a";
    ctx.fill();
  }
}

function drawFrame(ctx) {
  const x = REEL_X - 12;
  const y = REEL_Y - 12;
  const w = 3 * REEL_W + 2 * GAP + 24;
  const h = WIN_H + 24;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = "#2a0710";
  ctx.fill();
  const rim = ctx.createLinearGradient(x, y, x, y + h);
  rim.addColorStop(0, "#fff0a8");
  rim.addColorStop(0.5, "#e0a21a");
  rim.addColorStop(1, "#a86c06");
  ctx.lineWidth = 5;
  ctx.strokeStyle = rim;
  ctx.stroke();
}

function drawReel(ctx, col, track, pos, vel, fx) {
  const x = REEL_X + col * (REEL_W + GAP);
  const cx = x + REEL_W / 2;
  const midY = REEL_Y + CELL_H * 1.5;

  ctx.save();
  roundRect(ctx, x, REEL_Y, REEL_W, WIN_H, 12);
  ctx.clip();

  const bg = ctx.createLinearGradient(x, 0, x + REEL_W, 0);
  bg.addColorStop(0, "#f1dfae");
  bg.addColorStop(0.5, "#fff8e0");
  bg.addColorStop(1, "#f1dfae");
  ctx.fillStyle = bg;
  ctx.fillRect(x, REEL_Y, REEL_W, WIN_H);

  const base = Math.floor(pos);
  const stretch = 1 + Math.min(vel * 0.25, 0.7);
  const spread = Math.min(vel * CELL_H * 0.2, 40);
  for (let n = base - 2; n <= base + 3; n++) {
    const name = track[((n % track.length) + track.length) % track.length];
    const y = midY + (pos - n) * CELL_H;
    if (vel > 0.3) {
      drawSymbol(ctx, name, cx, y - spread, 0.35, stretch);
      drawSymbol(ctx, name, cx, y + spread, 0.35, stretch);
      drawSymbol(ctx, name, cx, y, 0.85, stretch);
    } else {
      drawSymbol(ctx, name, cx, y);
    }
  }

  ctx.strokeStyle = "rgba(201,138,18,0.55)";
  ctx.lineWidth = 2;
  for (let r = 1; r < 3; r++) {
    ctx.beginPath();
    ctx.moveTo(x, REEL_Y + r * CELL_H);
    ctx.lineTo(x + REEL_W, REEL_Y + r * CELL_H);
    ctx.stroke();
  }

  if (fx) {
    fx.forEach((cell, r) => {
      const cy = REEL_Y + r * CELL_H;
      if (cell.dim > 0) {
        ctx.fillStyle = `rgba(50,0,15,${cell.dim})`;
        ctx.fillRect(x, cy, REEL_W, CELL_H);
      }
      if (cell.glow > 0) {
        ctx.fillStyle = `rgba(255,213,74,${(0.18 * cell.glow).toFixed(2)})`;
        ctx.fillRect(x, cy, REEL_W, CELL_H);
        ctx.save();
        ctx.shadowColor = "rgba(255,200,40,0.95)";
        ctx.shadowBlur = 8 + 12 * cell.glow;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#ffb703";
        roundRect(ctx, x + 4, cy + 4, REEL_W - 8, CELL_H - 8, 10);
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  const top = ctx.createLinearGradient(0, REEL_Y, 0, REEL_Y + 26);
  top.addColorStop(0, "rgba(90,40,0,0.35)");
  top.addColorStop(1, "rgba(90,40,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(x, REEL_Y, REEL_W, 26);
  const bottom = ctx.createLinearGradient(0, REEL_Y + WIN_H - 26, 0, REEL_Y + WIN_H);
  bottom.addColorStop(0, "rgba(90,40,0,0)");
  bottom.addColorStop(1, "rgba(90,40,0,0.35)");
  ctx.fillStyle = bottom;
  ctx.fillRect(x, REEL_Y + WIN_H - 26, REEL_W, 26);
  ctx.restore();

  roundRect(ctx, x, REEL_Y, REEL_W, WIN_H, 12);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#c98a12";
  ctx.stroke();
}

function drawWinLines(ctx, wins, alpha) {
  if (!wins.length || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const win of wins) {
    const points = [];
    for (let col = 0; col < win.count; col++) {
      points.push([
        REEL_X + col * (REEL_W + GAP) + REEL_W / 2,
        REEL_Y + win.rows[col] * CELL_H + CELL_H / 2
      ]);
    }
    const color = LINE_COLORS[win.index];
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBanner(ctx, banner, tick) {
  const x = REEL_X - 12;
  const w = W - 2 * x;
  const midY = BANNER_Y + BANNER_H / 2;

  ctx.save();
  ctx.translate(W / 2, midY);
  ctx.scale(banner.scale, banner.scale);
  ctx.translate(-W / 2, -midY);

  const fill = ctx.createLinearGradient(x, BANNER_Y, x + w, BANNER_Y);
  fill.addColorStop(0, banner.from);
  fill.addColorStop(1, banner.to);
  roundRect(ctx, x, BANNER_Y, w, BANNER_H, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = banner.rim;
  ctx.stroke();

  if (banner.sheen) {
    ctx.save();
    roundRect(ctx, x, BANNER_Y, w, BANNER_H, 18);
    ctx.clip();
    const sx = ((tick * 26) % (w + 160)) - 80 + x;
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.moveTo(sx, BANNER_Y);
    ctx.lineTo(sx + 40, BANNER_Y);
    ctx.lineTo(sx + 10, BANNER_Y + BANNER_H);
    ctx.lineTo(sx - 30, BANNER_Y + BANNER_H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.textBaseline = "middle";
  if (banner.mode === "spin") {
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe9a0";
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText(`GOOD LUCK${".".repeat(1 + (banner.dots % 3))}`, W / 2, midY + 1);
  } else {
    ctx.fillStyle = banner.color;
    ctx.textAlign = "left";
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText(banner.title, x + 22, midY + 1);
    if (banner.center) {
      ctx.textAlign = "center";
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillText(banner.center, W / 2 + 18, midY + 2);
    }
    ctx.textAlign = "right";
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(banner.amount, x + w - 22, midY + 1);
  }
  ctx.restore();
}

function drawFooter(ctx, footer) {
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd9a0";
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(`BET ${footer.bet}`, REEL_X - 6, 458);
  ctx.textAlign = "center";
  ctx.fillText(`SPIN ${footer.spin}/${MAX_SPINS}`, W / 2, 458);
  ctx.textAlign = "right";
  ctx.fillText(`BAL ${footer.balance}`, W - REEL_X + 6, 458);
  ctx.restore();
}

function buildTrack(top, mid, bottom, length) {
  const track = [];
  for (let n = 0; n < length + 3; n++) {
    let name;
    do {
      name = randomSymbol();
    } while (n > 0 && name === track[n - 1]);
    track.push(name);
  }
  track[length + 1] = top;
  track[length] = mid;
  track[length - 1] = bottom;
  return track;
}

function reelState(index, frame) {
  const stop = STOP_FRAMES[index];
  const length = TRACK_LENGTH[index];
  if (frame >= stop) {
    const k = frame - stop;
    return { pos: length + 0.08 * Math.sin(k * 2.2) * Math.pow(0.45, k), vel: 0 };
  }
  const now = length * easeOut(frame / stop);
  const next = length * easeOut(Math.min((frame + 1) / stop, 1));
  return { pos: now, vel: Math.abs(next - now) };
}

function drawScene(ctx, scene) {
  drawBackground(ctx, scene.tick);
  drawBulbs(ctx, scene.tick);
  drawTitle(ctx, scene.tick);
  drawFrame(ctx);

  ctx.save();
  ctx.translate(scene.shake, 0);
  scene.reels.forEach((reel, col) => drawReel(ctx, col, scene.tracks[col], reel.pos, reel.vel, reel.fx));
  drawWinLines(ctx, scene.wins, scene.lineAlpha);
  ctx.restore();

  drawBanner(ctx, scene.banner, scene.tick);
  drawFooter(ctx, scene.footer);
  if (scene.coins) drawCoins(ctx, scene.coins.step, scene.coins.count);
}

function renderSlotGif(spec) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const encoder = new GIFEncoder(W, H, "neuquant", false);
  encoder.setRepeat(0);
  encoder.setQuality(16);
  encoder.start();

  const tracks = spec.grid.map((col, i) => buildTrack(col[0], col[1], col[2], TRACK_LENGTH[i]));
  const spinFrames = STOP_FRAMES[2] + 5;
  const winCells = new Set();
  for (const win of spec.wins) {
    for (let col = 0; col < win.count; col++) winCells.add(`${col},${win.rows[col]}`);
  }
  const tier = spec.win ? TIERS.find(t => spec.multiplier >= t.min) : null;

  for (let f = 0; f < spinFrames; f++) {
    drawScene(ctx, {
      tick: f,
      tracks,
      shake: 0,
      wins: [],
      lineAlpha: 0,
      coins: null,
      reels: spec.grid.map((_, i) => ({ ...reelState(i, f), fx: null })),
      banner: { mode: "spin", scale: 1, dots: Math.floor(f / 3), from: "#6e0f25", to: "#a31d3f", rim: "#ffd54a", sheen: true },
      footer: { bet: spec.bet, spin: spec.spin, balance: spec.balanceBefore }
    });
    encoder.setDelay(55);
    encoder.addFrame(ctx);
  }

  for (let r = 0; r < RESULT_FRAMES; r++) {
    const pop = Math.min((r + 1) / 4, 1);
    const pulse = 0.5 + 0.5 * Math.sin(r * 1.3);
    const shown = Math.floor(spec.winAmount * easeOut(Math.min((r + 1) / 6, 1)));
    const fx = col =>
      [0, 1, 2].map(row => {
        if (!spec.win) return { dim: 0.3, glow: 0 };
        const hit = winCells.has(`${col},${row}`);
        return { dim: hit ? 0 : 0.5, glow: hit ? pulse : 0 };
      });

    const banner = spec.win
      ? {
          mode: "win",
          scale: 0.6 + 0.4 * easeOutBack(pop),
          from: tier.from,
          to: tier.to,
          rim: "#fff6c9",
          color: tier.text,
          title: tier.name,
          center: `x${spec.multiplierText}`,
          amount: `+${formatMoney(shown)}$`
        }
      : {
          mode: "lose",
          scale: 0.6 + 0.4 * easeOutBack(pop),
          from: "#3a0a18",
          to: "#240610",
          rim: "#ff5c7a",
          color: "#ff7b93",
          title: "NO WIN",
          center: "",
          amount: `-${spec.loss}$`
        };

    drawScene(ctx, {
      tick: spinFrames + r,
      tracks,
      shake: !spec.win && r < 4 ? (r % 2 ? -5 : 5) * (1 - r / 4) : 0,
      wins: spec.wins,
      lineAlpha: spec.win && r >= 1 ? (r % 2 === 0 ? 1 : 0.55) : 0,
      coins: spec.win ? { step: Math.min(r, 7), count: tier.coins } : null,
      reels: spec.grid.map((_, i) => ({ ...reelState(i, spinFrames + r), fx: fx(i) })),
      banner,
      footer: { bet: spec.bet, spin: spec.spin, balance: spec.balanceAfter }
    });
    encoder.setDelay(r === RESULT_FRAMES - 1 ? 4000 : 100);
    encoder.addFrame(ctx);
  }

  encoder.finish();
  return encoder.out.getData();
}

module.exports = {
  config: {
    name: "slot3",
    aliases: ["jili"],
    version: "1.0",
    author: "Inno Alt",
    role: 0,
    countDown: 5,
    category: "GAMES",
    guide: {
      en: "{pn} <amount>"
    }
  },

  onStart: async ({ message, event, args, usersData }) => {
    const { senderID } = event;

    const betAmount = parseAmount(args[0]);

    if (isNaN(betAmount) || betAmount < MIN_BET) {
      return message.reply(`⚠️ Minimum bet is ${MIN_BET}$\nExample: /slot3 1k`);
    }

    if (betAmount > MAX_BET) {
      return message.reply(`🚫 Maximum bet limit reached: ${formatMoney(MAX_BET)}$`);
    }

    const busy = (global.slot3Busy ||= new Set());
    if (busy.has(senderID)) {
      return message.reply("⏳ Your previous spin is still running...");
    }
    busy.add(senderID);

    const file = path.join(__dirname, "tmp", `slot3_${senderID}_${Date.now()}.gif`);

    try {
      let userData = await usersData.get(senderID);
      if (!userData) userData = { money: 0 };
      const currentMoney = Number(userData.money || 0);

      if (betAmount > currentMoney) {
        return message.reply(`💸 Insufficient funds!\nYour Balance: ${formatMoney(currentMoney)}$`);
      }

      if (!global.slot3Limit) global.slot3Limit = {};
      const now = Date.now();
      if (!global.slot3Limit[senderID] || now - global.slot3Limit[senderID].lastReset > SPIN_WINDOW) {
        global.slot3Limit[senderID] = { count: 0, lastReset: now };
      }

      if (global.slot3Limit[senderID].count >= MAX_SPINS) {
        return message.reply(`🚫 Hourly spin quota exhausted (${MAX_SPINS}/${MAX_SPINS})`);
      }
      global.slot3Limit[senderID].count++;

      const grid = rollGrid();
      const { wins, multiplier } = evaluate(grid);
      const win = wins.length > 0;

      const winAmount = win ? Math.floor(betAmount * multiplier) : 0;
      const finalMoney = currentMoney - betAmount + winAmount;
      const net = winAmount - betAmount;

      userData.money = finalMoney;
      await usersData.set(senderID, userData);

      const spin = global.slot3Limit[senderID].count;
      const multiplierText = String(Number(multiplier.toFixed(2)));
      const rows = [0, 1, 2]
        .map(r => `[ ${[0, 1, 2].map(c => EMOJI[grid[c][r]]).join(" | ")} ]`)
        .join("\n");
      const tier = win ? TIERS.find(t => multiplier >= t.min) : null;
      const netText = `${net >= 0 ? "+" : "-"}${formatMoney(Math.abs(net))}`;
      const result = win
        ? `🎉 ${tier.name} ${multiplierText}X  +${formatMoney(winAmount)}$ (Net: ${netText}$)\n📏 Lines: ${wins.map(w => w.index + 1).join(", ")}`
        : `💔 NO WIN  -${formatMoney(betAmount)}$`;
      const body = `🎰 JILI SLOT\n${rows}\n${result}\n💳 Balance: ${formatMoney(finalMoney)}$`;

      try {
        const gif = renderSlotGif({
          grid,
          wins,
          win,
          multiplier,
          multiplierText,
          winAmount,
          bet: formatMoney(betAmount),
          loss: formatMoney(betAmount),
          spin,
          balanceBefore: formatMoney(currentMoney),
          balanceAfter: formatMoney(finalMoney)
        });
        await fs.ensureDir(path.dirname(file));
        await fs.writeFile(file, gif);
        await message.reply({ body, attachment: fs.createReadStream(file) });
      } catch (error) {
        console.error("[slot3]", error);
        await message.reply(body);
      }
    } finally {
      busy.delete(senderID);
      await fs.remove(file).catch(() => {});
    }
  }
};


