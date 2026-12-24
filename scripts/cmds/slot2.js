const fs = require("fs-extra");
const path = require("path");
const { createCanvas, registerFont } = require("canvas");
const GIFEncoder = require("gif-encoder-2");

const MIN_BET = 100;
const MAX_BET = 10000000000000000;
const MAX_SPINS = 100;
const SPIN_WINDOW = 3600000;
const WIN_RATE = 75;
const MULTIPLIERS = { 4: 5, 3: 3, 2: 1.5 };

const W = 560;
const H = 340;
const CELL = 112;
const REEL_W = 112;
const REEL_H = 132;
const GAP = 16;
const REEL_X = (W - (4 * REEL_W + 3 * GAP)) / 2;
const REEL_Y = 82;
const BANNER_Y = 240;
const BANNER_H = 54;
const STOP_FRAMES = [15, 21, 27, 33];
const TRACK_LENGTH = [14, 19, 24, 29];
const RESULT_FRAMES = 8;

const FONT_FILE = path.join(__dirname, "assets", "font", "NotoSans-Bold.ttf");
let FONT = "sans-serif";
if (fs.existsSync(FONT_FILE)) {
  registerFont(FONT_FILE, { family: "SAANSlot" });
  FONT = "SAANSlot";
}

const HEARTS = [
  { emoji: "❤️", light: "#ff8fa3", base: "#ff2e55", dark: "#a80f2f", rim: "#ffd0d9" },
  { emoji: "💙", light: "#9fd2ff", base: "#2f8cff", dark: "#0f4aa8", rim: "#d3e9ff" },
  { emoji: "💚", light: "#9af0c0", base: "#27c96f", dark: "#0b7a40", rim: "#d1f8e2" },
  { emoji: "💛", light: "#fff0a0", base: "#ffcf2e", dark: "#b88700", rim: "#fff2bf" },
  { emoji: "💜", light: "#d9b3ff", base: "#a45bff", dark: "#5f20b0", rim: "#ecd9ff" },
  { emoji: "🧡", light: "#ffc08a", base: "#ff8a1f", dark: "#b84f00", rim: "#ffe0c2" },
  { emoji: "🖤", light: "#8a90a8", base: "#454a60", dark: "#14161f", rim: "#b9bfd6" },
  { emoji: "🤍", light: "#ffffff", base: "#e8ecf8", dark: "#a8b0cc", rim: "#ffffff" }
];

const CONFETTI = ["#ff4d6d", "#ffd54a", "#4dd2ff", "#7dff9b", "#c77dff", "#ff9f1c"];

const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 97 + 31) % W,
  y: (i * 61 + 17) % H,
  r: 0.8 + (i % 3) * 0.5,
  p: i * 0.7
}));

const rand = n => Math.floor(Math.random() * n);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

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

function rollSpin() {
  const pool = HEARTS.map((_, i) => i);
  if (Math.random() * 100 >= WIN_RATE) return shuffle(pool).slice(0, 4);

  const roll = Math.random() * 100;
  const matchCount = roll < 10 ? 4 : roll < 40 ? 3 : 2;
  const chosen = rand(pool.length);
  const others = pool.filter(i => i !== chosen);
  const symbols = Array(matchCount).fill(chosen);
  while (symbols.length < 4) symbols.push(others[rand(others.length)]);
  return shuffle(symbols);
}

function judgeSpin(symbols) {
  const counts = {};
  symbols.forEach(s => (counts[s] = (counts[s] || 0) + 1));
  const maxMatch = Math.max(...Object.values(counts));
  const multiplier = MULTIPLIERS[maxMatch] || 0;
  const matched = symbols.map(s => maxMatch >= 2 && counts[s] === maxMatch);
  return { maxMatch, multiplier, win: multiplier > 0, matched };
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

function drawHeart(ctx, cx, cy, size, heart, alpha = 1, stretch = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, stretch);
  ctx.globalAlpha = alpha;

  ctx.beginPath();
  ctx.moveTo(0, size * 0.9);
  ctx.bezierCurveTo(-size * 1.5, size * 0.1, -size * 1.2, -size, 0, -size * 0.35);
  ctx.bezierCurveTo(size * 1.2, -size, size * 1.5, size * 0.1, 0, size * 0.9);
  ctx.closePath();

  const fill = ctx.createRadialGradient(-size * 0.35, -size * 0.45, size * 0.1, 0, 0, size * 1.5);
  fill.addColorStop(0, heart.light);
  fill.addColorStop(0.55, heart.base);
  fill.addColorStop(1, heart.dark);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = heart.rim;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-size * 0.55, -size * 0.35, size * 0.28, size * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, tick) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#1b1040");
  bg.addColorStop(1, "#0b1c3d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  for (const star of STARS) {
    const alpha = 0.25 + 0.55 * Math.abs(Math.sin(tick * 0.3 + star.p));
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }

  roundRect(ctx, 4, 4, W - 8, H - 8, 22);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,213,74,0.55)";
  ctx.stroke();
}

function drawTitle(ctx, tick) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold 32px ${FONT}`;
  const gold = ctx.createLinearGradient(W / 2 - 110, 0, W / 2 + 110, 0);
  gold.addColorStop(0, "#ffe27a");
  gold.addColorStop(0.5, "#fff6c9");
  gold.addColorStop(1, "#ffb627");
  ctx.fillStyle = gold;
  ctx.shadowColor = "rgba(255,200,60,0.85)";
  ctx.shadowBlur = 10 + 6 * Math.sin(tick * 0.4);
  ctx.fillText("HEART SLOT", W / 2, 40);
  ctx.restore();
  drawHeart(ctx, W / 2 - 146, 38, 11, HEARTS[0]);
  drawHeart(ctx, W / 2 + 146, 38, 11, HEARTS[1]);
}

function drawPanel(ctx) {
  const x = REEL_X - 14;
  const y = REEL_Y - 14;
  roundRect(ctx, x, y, W - 2 * x, REEL_H + 28, 22);
  ctx.fillStyle = "#120a2e";
  ctx.fill();
  const rim = ctx.createLinearGradient(x, y, x, y + REEL_H + 28);
  rim.addColorStop(0, "#ffe27a");
  rim.addColorStop(1, "#c98a12");
  ctx.lineWidth = 4;
  ctx.strokeStyle = rim;
  ctx.stroke();
}

function drawReel(ctx, index, track, pos, vel, glow, dim) {
  const x = REEL_X + index * (REEL_W + GAP);
  const hx = x + REEL_W / 2;
  const cy = REEL_Y + REEL_H / 2;

  ctx.save();
  roundRect(ctx, x, REEL_Y, REEL_W, REEL_H, 16);
  ctx.clip();

  const bg = ctx.createLinearGradient(0, REEL_Y, 0, REEL_Y + REEL_H);
  bg.addColorStop(0, "#2d2570");
  bg.addColorStop(0.5, "#3a3090");
  bg.addColorStop(1, "#231b5c");
  ctx.fillStyle = bg;
  ctx.fillRect(x, REEL_Y, REEL_W, REEL_H);

  const base = Math.floor(pos);
  const stretch = 1 + Math.min(vel * 0.28, 0.75);
  const spread = Math.min(vel * CELL * 0.22, 46);
  for (let n = base - 2; n <= base + 3; n++) {
    const heart = HEARTS[track[((n % track.length) + track.length) % track.length]];
    const hy = cy + (n - pos) * CELL;
    if (vel > 0.3) {
      drawHeart(ctx, hx, hy - spread, 32, heart, 0.35, stretch);
      drawHeart(ctx, hx, hy + spread, 32, heart, 0.35, stretch);
      drawHeart(ctx, hx, hy, 32, heart, 0.85, stretch);
    } else {
      drawHeart(ctx, hx, hy, 32, heart);
    }
  }

  const top = ctx.createLinearGradient(0, REEL_Y, 0, REEL_Y + 36);
  top.addColorStop(0, "rgba(10,6,30,0.7)");
  top.addColorStop(1, "rgba(10,6,30,0)");
  ctx.fillStyle = top;
  ctx.fillRect(x, REEL_Y, REEL_W, 36);

  const bottom = ctx.createLinearGradient(0, REEL_Y + REEL_H - 36, 0, REEL_Y + REEL_H);
  bottom.addColorStop(0, "rgba(10,6,30,0)");
  bottom.addColorStop(1, "rgba(10,6,30,0.7)");
  ctx.fillStyle = bottom;
  ctx.fillRect(x, REEL_Y + REEL_H - 36, REEL_W, 36);

  if (dim) {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(x, REEL_Y, REEL_W, REEL_H);
  }
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, REEL_Y, REEL_W, REEL_H, 16);
  if (glow > 0) {
    ctx.shadowColor = `rgba(255,214,64,${(0.4 + 0.6 * glow).toFixed(2)})`;
    ctx.shadowBlur = 10 + 16 * glow;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#ffd54a";
  } else {
    ctx.lineWidth = 3;
    ctx.strokeStyle = dim ? "#ff5c7a" : "#7c6cf0";
  }
  ctx.stroke();
  ctx.restore();
}

function drawBanner(ctx, banner) {
  const x = REEL_X - 14;
  const w = W - 2 * x;
  const midY = BANNER_Y + BANNER_H / 2;

  ctx.save();
  ctx.translate(W / 2, midY);
  ctx.scale(banner.scale, banner.scale);
  ctx.translate(-W / 2, -midY);

  const fill = ctx.createLinearGradient(x, BANNER_Y, x + w, BANNER_Y);
  if (banner.mode === "win") {
    fill.addColorStop(0, "#ffe066");
    fill.addColorStop(1, "#ff9f1c");
  } else if (banner.mode === "lose") {
    fill.addColorStop(0, "#4a1030");
    fill.addColorStop(1, "#2c0a1f");
  } else {
    fill.addColorStop(0, "#3b2a8f");
    fill.addColorStop(1, "#5b3fd1");
  }
  roundRect(ctx, x, BANNER_Y, w, BANNER_H, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  if (banner.mode === "lose") {
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ff5c7a";
    ctx.stroke();
  }

  ctx.textBaseline = "middle";
  if (banner.mode === "spin") {
    ctx.textAlign = "center";
    ctx.fillStyle = "#e9e4ff";
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText(`SPINNING${".".repeat(1 + (banner.dots % 3))}`, W / 2, midY + 1);
  } else {
    const color = banner.mode === "win" ? "#3b2200" : "#ff7b93";
    const amountColor = banner.mode === "win" ? "#0d4b24" : "#ff7b93";
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(banner.title, x + 26, midY + 1);
    ctx.textAlign = "right";
    ctx.fillStyle = amountColor;
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillText(banner.amount, x + w - 26, midY + 1);
  }
  ctx.restore();
}

function drawFooter(ctx, footer) {
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#b9b2ff";
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(`BET ${footer.bet}`, REEL_X - 8, 320);
  ctx.textAlign = "center";
  ctx.fillText(`SPIN ${footer.spin}/${MAX_SPINS}`, W / 2, 320);
  ctx.textAlign = "right";
  ctx.fillText(`BAL ${footer.balance}`, W - REEL_X + 8, 320);
  ctx.restore();
}

function drawConfetti(ctx, step) {
  for (let i = 0; i < 46; i++) {
    const x = (i * 53 + 20) % W;
    const y = ((i * 37) % 130) - 50 + step * (18 + (i % 5) * 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i + step * 0.6);
    ctx.fillStyle = CONFETTI[i % CONFETTI.length];
    ctx.fillRect(-5, -2.5, 10, 5);
    ctx.restore();
  }
}

function buildTrack(final, length) {
  const track = [];
  for (let n = 0; n < length + 3; n++) {
    let v;
    do {
      v = rand(HEARTS.length);
    } while (n > 0 && v === track[n - 1]);
    track.push(v);
  }
  track[length] = final;
  const other = () => (final + 1 + rand(HEARTS.length - 1)) % HEARTS.length;
  if (track[length - 1] === final) track[length - 1] = other();
  if (track[length + 1] === final) track[length + 1] = other();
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
  drawTitle(ctx, scene.tick);
  drawPanel(ctx);

  ctx.save();
  ctx.translate(scene.shake, 0);
  scene.reels.forEach((reel, i) => drawReel(ctx, i, scene.tracks[i], reel.pos, reel.vel, reel.glow, reel.dim));
  ctx.restore();

  drawBanner(ctx, scene.banner);
  drawFooter(ctx, scene.footer);
  if (scene.confetti !== null) drawConfetti(ctx, scene.confetti);
}

function renderSlotGif(spec) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const encoder = new GIFEncoder(W, H, "neuquant", false);
  encoder.setRepeat(0);
  encoder.setQuality(14);
  encoder.start();

  const tracks = spec.symbols.map((s, i) => buildTrack(s, TRACK_LENGTH[i]));
  const spinFrames = STOP_FRAMES[3] + 5;

  for (let f = 0; f < spinFrames; f++) {
    drawScene(ctx, {
      tick: f,
      tracks,
      shake: 0,
      confetti: null,
      reels: spec.symbols.map((_, i) => ({ ...reelState(i, f), glow: 0, dim: false })),
      banner: { mode: "spin", scale: 1, dots: Math.floor(f / 3) },
      footer: { bet: spec.bet, spin: spec.spin, balance: spec.balanceBefore }
    });
    encoder.setDelay(50);
    encoder.addFrame(ctx);
  }

  for (let r = 0; r < RESULT_FRAMES; r++) {
    const pop = Math.min((r + 1) / 4, 1);
    const glow = 0.5 + 0.5 * Math.sin(r * 1.3);
    drawScene(ctx, {
      tick: spinFrames + r,
      tracks,
      shake: !spec.win && r < 4 ? (r % 2 ? -5 : 5) * (1 - r / 4) : 0,
      confetti: spec.win ? r : null,
      reels: spec.symbols.map((_, i) => ({
        ...reelState(i, spinFrames + r),
        glow: spec.win && spec.matched[i] ? glow : 0,
        dim: !spec.win
      })),
      banner: {
        mode: spec.win ? "win" : "lose",
        scale: 0.6 + 0.4 * easeOutBack(pop),
        title: spec.win ? `WIN x${spec.multiplier}` : "NO MATCH",
        amount: spec.win ? `+${spec.reward}$` : `-${spec.loss}$`
      },
      footer: { bet: spec.bet, spin: spec.spin, balance: spec.balanceAfter }
    });
    encoder.setDelay(r === RESULT_FRAMES - 1 ? 4000 : 90);
    encoder.addFrame(ctx);
  }

  encoder.finish();
  return encoder.out.getData();
}

module.exports = {
  config: {
    name: "slot2",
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
      return message.reply(`⚠️ Minimum bet is ${MIN_BET}$\nExample: /slot 1k`);
    }

    if (betAmount > MAX_BET) {
      return message.reply(`🚫 Maximum bet limit reached: ${formatMoney(MAX_BET)}$`);
    }

    const busy = (global.slotBusy ||= new Set());
    if (busy.has(senderID)) {
      return message.reply("⏳ Your previous spin is still running...");
    }
    busy.add(senderID);

    const file = path.join(__dirname, "tmp", `slot_${senderID}_${Date.now()}.gif`);

    try {
      let userData = await usersData.get(senderID);
      if (!userData) userData = { money: 0 };
      const currentMoney = Number(userData.money || 0);

      if (betAmount > currentMoney) {
        return message.reply(`💸 Insufficient funds!\nYour Balance: ${formatMoney(currentMoney)}$`);
      }

      if (!global.slotLimit) global.slotLimit = {};
      const now = Date.now();
      if (!global.slotLimit[senderID] || now - global.slotLimit[senderID].lastReset > SPIN_WINDOW) {
        global.slotLimit[senderID] = { count: 0, lastReset: now };
      }

      if (global.slotLimit[senderID].count >= MAX_SPINS) {
        return message.reply(`🚫 Hourly spin quota exhausted (${MAX_SPINS}/${MAX_SPINS})`);
      }
      global.slotLimit[senderID].count++;

      const symbols = rollSpin();
      const { multiplier, win, matched } = judgeSpin(symbols);

      const winAmount = win ? Math.floor(betAmount * multiplier) : 0;
      const finalMoney = currentMoney - betAmount + winAmount;
      const netProfit = winAmount - betAmount;

      userData.money = finalMoney;
      await usersData.set(senderID, userData);

      const spin = global.slotLimit[senderID].count;
      const reels = symbols.map(s => HEARTS[s].emoji).join(" | ");
      const body = win
        ? `🎰 [ ${reels} ]\n🎉 WIN ${multiplier}X  +${formatMoney(winAmount)}$ (Profit: +${formatMoney(netProfit)}$)\n💳 Balance: ${formatMoney(finalMoney)}$`
        : `🎰 [ ${reels} ]\n💔 NO MATCH  -${formatMoney(betAmount)}$\n💳 Balance: ${formatMoney(finalMoney)}$`;

      try {
        const gif = renderSlotGif({
          symbols,
          matched,
          win,
          multiplier,
          bet: formatMoney(betAmount),
          reward: formatMoney(winAmount),
          loss: formatMoney(betAmount),
          spin,
          balanceBefore: formatMoney(currentMoney),
          balanceAfter: formatMoney(finalMoney)
        });
        await fs.ensureDir(path.dirname(file));
        await fs.writeFile(file, gif);
        await message.reply({ body, attachment: fs.createReadStream(file) });
      } catch (error) {
        console.error("[slot]", error);
        await message.reply(body);
      }
    } finally {
      busy.delete(senderID);
      await fs.remove(file).catch(() => {});
    }
  }
};


