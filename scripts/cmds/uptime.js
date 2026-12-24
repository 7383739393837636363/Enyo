const os = require('os');
const moment = require('moment-timezone');
const mongoose = require('mongoose');
const Canvas = require('canvas');
const fs = require('fs');
const path = require('path');

let GIFEncoder = null;
try {
  GIFEncoder = require('gifencoder');
} catch (e) {
  GIFEncoder = null;
}

module.exports = {
  config: {
    name: "uptime",
    version: "5.0",
    role: 0,
    author: "Inno Alt",
    description: "Premium animated Uptime for GOAT BOT UPDATED",
    category: "system",
    guide: "{pn}",
    countDown: 5
  },

  onStart: async function ({ api, event }) {
    const { threadID, messageID, timestamp } = event;

    try {
      const sendLoading = await api.sendMessage("⏳ Generating animated system analytics...", threadID);

      const uptime = process.uptime();
      const days = Math.floor(uptime / (3600 * 24));
      const hours = Math.floor((uptime % (3600 * 24)) / 3600);
      const mins = Math.floor((uptime % 3600) / 60);
      const secs = Math.floor(uptime % 60);

      const usedRam = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
      const totalRam = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
      const freeRam = (os.freemem() / 1024 / 1024 / 1024).toFixed(1);
      const cpuUsage = os.loadavg()[0].toFixed(2);
      const cpuCores = os.cpus().length;
      const cpuModel = os.cpus()[0].model;
      const cpuSpeed = os.cpus()[0].speed;
      const architecture = os.arch();

      const dbStatus = mongoose.connection.readyState === 1 ? "Connected" : "Disconnected";
      const dbStatusColor = mongoose.connection.readyState === 1 ? "#00ff88" : "#ff3366";

      const timeNow = moment.tz("Asia/Dhaka").format("hh:mm:ss A");
      const dateNow = moment.tz("Asia/Dhaka").format("DD/MM/YYYY");
      const timezone = "Asia/Dhaka (GMT+6)";

      const latency = Date.now() - event.timestamp;

      const imagePath = await generateUptimeImage({
        days, hours, mins, secs,
        usedRam, totalRam, freeRam,
        cpuUsage, cpuCores, cpuModel, cpuSpeed, architecture,
        dbStatus, dbStatusColor,
        timeNow, dateNow, timezone,
        latency,
        nodeVersion: process.version,
        mongooseVersion: mongoose.version,
        platform: os.platform(),
        hostname: os.hostname(),
        osType: os.type(),
        osRelease: os.release()
      });

      if (sendLoading && sendLoading.messageID) {
        await api.unsendMessage(sendLoading.messageID, threadID);
      }

      return api.sendMessage({
        body: "𝐒𝐘𝐒𝐓𝐄𝐌 𝐀𝐍𝐀𝐋𝐘𝐓𝐈𝐂𝐒",
        attachment: fs.createReadStream(imagePath)
      }, threadID, () => {
        try {
          if (fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath);
          }
        } catch (err) {
          console.error(err);
        }
      }, messageID);

    } catch (error) {
      console.error(error);
      await api.sendMessage("❌ Failed to generate system analytics card.", threadID, messageID);
    }
  }
};

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const C = {
  cyan: "#00f0ff",
  pink: "#ff2bd6",
  violet: "#7b61ff",
  green: "#00ff9d",
  amber: "#ffb020",
  red: "#ff3d6e",
  blue: "#2f8bff"
};

const W = 1200;
const H = 885;
const FRAMES = 36;
const INTRO = 14;
const DELAY = 70;
const GIF_SCALE = 0.68;

function rgba(hex, alpha) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function setFont(ctx, size, weight = "bold") {
  ctx.font = `${weight} ${size}px ${FONT}`;
}

function fitText(ctx, text, maxWidth, size, weight = "bold", minSize = 12) {
  text = String(text);
  let s = size;
  setFont(ctx, s, weight);
  while (ctx.measureText(text).width > maxWidth && s > minSize) {
    s -= 1;
    setFont(ctx, s, weight);
  }
  if (ctx.measureText(text).width > maxWidth) {
    let t = text;
    while (t.length > 1 && ctx.measureText(t + "...").width > maxWidth) t = t.slice(0, -1);
    return t + "...";
  }
  return text;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowStroke(ctx, color, width, blur) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.stroke();
  ctx.restore();
}

function neonText(ctx, text, x, y, color, blur = 22, core = "#ffffff") {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillStyle = core;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function levelColor(pct) {
  if (pct < 60) return C.green;
  if (pct < 85) return C.amber;
  return C.red;
}

function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#06060f");
  g.addColorStop(0.5, "#0c0a1f");
  g.addColorStop(1, "#04040a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const glow = (x, y, r, color, a) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, rgba(color, a));
    rg.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  };
  glow(0, 0, 650, C.cyan, 0.26);
  glow(W, H, 750, C.pink, 0.26);
  glow(W, 0, 480, C.violet, 0.2);
  glow(0, H, 480, C.blue, 0.18);

  ctx.strokeStyle = rgba(C.cyan, 0.045);
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}

function drawFrameBorder(ctx) {
  roundRectPath(ctx, 14, 14, W - 28, H - 28, 30);
  glowStroke(ctx, C.cyan, 4, 30);
  roundRectPath(ctx, 26, 26, W - 52, H - 52, 24);
  ctx.strokeStyle = rgba(C.pink, 0.45);
  ctx.lineWidth = 2;
  ctx.stroke();

  const o = 40;
  const L = 56;
  const corners = [[o, o, 1, 1], [W - o, o, -1, 1], [o, H - o, 1, -1], [W - o, H - o, -1, -1]];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * L);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * L, cy);
    glowStroke(ctx, C.pink, 4, 20);
  }
}

function drawDivider(ctx, x1, x2, y) {
  const g = ctx.createLinearGradient(x1, 0, x2, 0);
  g.addColorStop(0, rgba(C.cyan, 0));
  g.addColorStop(0.25, C.cyan);
  g.addColorStop(0.75, C.pink);
  g.addColorStop(1, rgba(C.pink, 0));
  ctx.save();
  ctx.strokeStyle = g;
  ctx.lineWidth = 3;
  ctx.shadowColor = C.cyan;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();

  const cx = (x1 + x2) / 2;
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = C.pink;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(cx, y - 8);
  ctx.lineTo(cx + 8, y);
  ctx.lineTo(cx, y + 8);
  ctx.lineTo(cx - 8, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h, title, color) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.fillStyle = "rgba(10,10,28,0.82)";
  ctx.fill();
  glowStroke(ctx, color, 2.2, 14);
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x + 18, y + 18, 5, 22, 2.5);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont(ctx, 18);
  neonText(ctx, title, x + 34, y + 36, color, 12, "#ffffff");
}

function drawRow(ctx, x, y, label, value, valueColor, maxWidth, size = 19) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont(ctx, 16, "normal");
  ctx.fillStyle = rgba("#ffffff", 0.55);
  ctx.fillText(label, x, y);

  const fitted = fitText(ctx, value, maxWidth, size);
  ctx.fillStyle = valueColor || "#ffffff";
  ctx.fillText(fitted, x + 150, y);
}

function buildLayout(data) {
  const px = 60;
  const pw = W - 120;
  const midGap = 30;
  const midW = (pw - midGap * 2) / 3;
  const bGap = 22;
  const bW = (pw - 36 - bGap * 3) / 4;

  const totalGB = parseFloat(data.totalRam) || 0;
  const freeGB = parseFloat(data.freeRam) || 0;
  const usedGB = Math.max(totalGB - freeGB, 0);
  const ramPct = totalGB > 0 ? (usedGB / totalGB) * 100 : 0;
  const cores = Math.max(parseInt(data.cpuCores) || 1, 1);
  const load = parseFloat(data.cpuUsage) || 0;
  const loadPct = Math.min((load / cores) * 100, 100);
  const lat = Math.max(Number(data.latency) || 0, 0);

  return {
    px, pw, midGap, midW, bGap, bW,
    midY: 382, midH: 232,
    botY: 640, botH: 170,
    totalGB, freeGB, usedGB, ramPct, loadPct, lat,
    latColor: lat < 150 ? C.green : lat < 400 ? C.amber : C.red,
    boxes: [
      { n: data.days, l: "DAYS", c: C.cyan },
      { n: data.hours, l: "HOURS", c: C.pink },
      { n: data.mins, l: "MINUTES", c: C.violet },
      { n: data.secs, l: "SECONDS", c: C.green }
    ],
    pill: { w: 170, h: 46, x: W - 70 - 170, y: 58 }
  };
}

function drawStatic(ctx, data, L) {
  drawBackground(ctx);
  drawFrameBorder(ctx);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont(ctx, 50);
  neonText(ctx, "SYSTEM ANALYTICS", 70, 92, C.cyan, 34);
  setFont(ctx, 17, "normal");
  ctx.fillStyle = rgba("#ffffff", 0.55);
  ctx.fillText("SAAN GOAT BOT  |  PREMIUM EDITION", 72, 122);

  const pl = L.pill;
  ctx.save();
  roundRectPath(ctx, pl.x, pl.y, pl.w, pl.h, pl.h / 2);
  ctx.fillStyle = "rgba(10,10,26,0.9)";
  ctx.fill();
  glowStroke(ctx, C.green, 2.5, 18);
  ctx.restore();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  setFont(ctx, 20);
  neonText(ctx, "ONLINE", pl.x + 50, pl.y + pl.h / 2 + 1, C.green, 12);

  drawDivider(ctx, 70, W - 70, 150);

  drawPanel(ctx, L.px, 172, L.pw, 186, "UPTIME", C.cyan);
  L.boxes.forEach((b, i) => {
    const bx = L.px + 18 + i * (L.bW + L.bGap);
    const by = 226;
    ctx.save();
    roundRectPath(ctx, bx, by, L.bW, 118, 14);
    ctx.fillStyle = "rgba(4,4,16,0.75)";
    ctx.fill();
    glowStroke(ctx, b.c, 2, 12);
    ctx.restore();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    setFont(ctx, 15);
    ctx.fillStyle = rgba("#ffffff", 0.6);
    ctx.fillText(b.l, bx + L.bW / 2, by + 96);
  });

  const x1 = L.px;
  const x2 = L.px + L.midW + L.midGap;
  const x3 = L.px + (L.midW + L.midGap) * 2;
  const midY = L.midY;

  drawPanel(ctx, x1, midY, L.midW, L.midH, "MEMORY", C.pink);
  drawPanel(ctx, x2, midY, L.midW, L.midH, "CPU LOAD", C.violet);
  drawPanel(ctx, x3, midY, L.midW, L.midH, "LATENCY", C.green);

  [x1, x2].forEach((gx) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(gx + 92, midY + 134, 56, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();
  });

  const sideRows = (x, rows) => {
    rows.forEach((r, i) => {
      const ry = midY + 92 + i * 32;
      setFont(ctx, 15, "normal");
      ctx.fillStyle = rgba("#ffffff", 0.55);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(r[0], x + 172, ry);
      const t = fitText(ctx, r[1], 90, 18);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "right";
      ctx.fillText(t, x + L.midW - 22, ry);
      ctx.textAlign = "left";
    });
  };
  sideRows(x1, [
    ["Used", `${L.usedGB.toFixed(1)} GB`],
    ["Free", `${L.freeGB.toFixed(1)} GB`],
    ["Total", `${L.totalGB.toFixed(1)} GB`],
    ["Process", `${data.usedRam} MB`]
  ]);
  sideRows(x2, [
    ["Load", `${data.cpuUsage}`],
    ["Cores", `${data.cpuCores}`],
    ["Speed", `${data.cpuSpeed} MHz`],
    ["Arch", `${data.architecture}`]
  ]);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  setFont(ctx, 24);
  ctx.fillStyle = rgba("#ffffff", 0.7);
  ctx.fillText("ms", x3 + L.midW / 2 + 36, midY + 124);

  ctx.save();
  roundRectPath(ctx, x3 + 28, midY + 156, L.midW - 56, 12, 6);
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fill();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont(ctx, 15, "normal");
  ctx.fillStyle = rgba("#ffffff", 0.55);
  ctx.fillText("Platform", x3 + 28, midY + 204);
  const plat = fitText(ctx, `${data.platform} (${data.osType})`, L.midW - 28 - 110 - 20, 18);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(plat, x3 + 110, midY + 204);

  const leftW = 560;
  const rightW = L.pw - leftW - 30;
  drawPanel(ctx, L.px, L.botY, leftW, L.botH, "PROCESSOR & SYSTEM", C.amber);
  [
    ["CPU Model", data.cpuModel || "Unknown", C.green],
    ["Node.js", data.nodeVersion, C.pink],
    ["OS Release", data.osRelease, "#ffffff"],
    ["Hostname", data.hostname, "#ffffff"]
  ].forEach((r, i) => {
    drawRow(ctx, L.px + 24, L.botY + 72 + i * 28, r[0], r[1], r[2], leftW - 24 - 150 - 22, 17);
  });

  const rx = L.px + leftW + 30;
  drawPanel(ctx, rx, L.botY, rightW, L.botH, "DATABASE & TIME", C.blue);
  [
    ["Database", `● ${data.dbStatus}`, data.dbStatusColor],
    ["Mongoose", `v${data.mongooseVersion}`, C.green],
    ["Timezone", data.timezone, C.amber],
    ["Date / Time", `${data.dateNow}  ${data.timeNow}`, "#ffffff"]
  ].forEach((r, i) => {
    drawRow(ctx, rx + 24, L.botY + 72 + i * 28, r[0], r[1], r[2], rightW - 24 - 150 - 22, 17);
  });

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  setFont(ctx, 14, "normal");
  ctx.fillStyle = rgba("#ffffff", 0.5);
  ctx.fillText("© Create by Saan Exhausted  |  All Systems Operational", 116, H - 38);
  ctx.textAlign = "right";
  ctx.fillText(`Generated: ${moment().format('HH:mm:ss')}`, W - 116, H - 38);
}

function makeParticles() {
  const rnd = makeRng(210);
  const list = [];
  for (let i = 0; i < 70; i++) {
    list.push({
      x: rnd() * W,
      y0: rnd() * H,
      c: rnd() > 0.5 ? 2 : 1,
      r: rnd() * 2 + 0.7,
      a: rnd() * 0.5 + 0.25,
      amp: rnd() * 8 + 2,
      ph: rnd() * Math.PI * 2,
      color: rnd() > 0.5 ? C.cyan : C.pink
    });
  }
  return list;
}

function drawGaugeDynamic(ctx, cx, cy, r, pct, color, ph) {
  const start = -Math.PI / 2;
  const clamped = Math.max(0, Math.min(100, pct));

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 15, ph, ph + Math.PI * 0.45);
  ctx.strokeStyle = rgba(color, 0.55);
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 15, ph + Math.PI, ph + Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();

  if (clamped > 0.4) {
    const end = start + (clamped / 100) * Math.PI * 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = color;
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx + Math.cos(end) * r, cy + Math.sin(end) * r, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  setFont(ctx, 32);
  neonText(ctx, `${Math.round(clamped)}%`, cx, cy - 2, color, 14);
}

function drawDynamic(ctx, k, L, particles) {
  const phase = (k / FRAMES) * Math.PI * 2;
  const loop = k / FRAMES;
  const p = easeOut(Math.min(k / INTRO, 1));

  particles.forEach((pt) => {
    const y = (((pt.y0 - pt.c * H * loop) % H) + H) % H;
    const x = pt.x + Math.sin(phase * pt.c + pt.ph) * pt.amp;
    const a = pt.a * (0.55 + 0.45 * Math.sin(phase * pt.c * 2 + pt.ph));
    ctx.fillStyle = rgba(pt.color, Math.max(a, 0.05));
    ctx.beginPath();
    ctx.arc(x, y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.save();
  roundRectPath(ctx, 14, 14, W - 28, H - 28, 30);
  ctx.strokeStyle = rgba(C.cyan, 0.35 + 0.35 * Math.sin(phase));
  ctx.lineWidth = 4;
  ctx.shadowColor = C.cyan;
  ctx.shadowBlur = 20 + 14 * (0.5 + 0.5 * Math.sin(phase));
  ctx.stroke();
  ctx.restore();

  const pl = L.pill;
  const dotX = pl.x + 28;
  const dotY = pl.y + pl.h / 2;
  const ringFrac = (loop * 2) % 1;
  ctx.save();
  ctx.beginPath();
  ctx.arc(dotX, dotY, 7 + 12 * ringFrac, 0, Math.PI * 2);
  ctx.strokeStyle = rgba(C.green, 0.8 * (1 - ringFrac));
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dotX, dotY, 7 + Math.sin(phase * 2) * 1.2, 0, Math.PI * 2);
  ctx.fillStyle = C.green;
  ctx.shadowColor = C.green;
  ctx.shadowBlur = 14 + 8 * Math.sin(phase * 2);
  ctx.fill();
  ctx.restore();

  L.boxes.forEach((b, i) => {
    const bx = L.px + 18 + i * (L.bW + L.bGap);
    const by = 226;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    setFont(ctx, 62);
    const val = String(Math.round(Number(b.n) * p)).padStart(2, "0");
    neonText(ctx, val, bx + L.bW / 2, by + 50, b.c, 26 + 6 * Math.sin(phase + i));
  });

  const x1 = L.px;
  const x2 = L.px + L.midW + L.midGap;
  const x3 = L.px + (L.midW + L.midGap) * 2;
  const midY = L.midY;

  drawGaugeDynamic(ctx, x1 + 92, midY + 134, 56, L.ramPct * p, levelColor(L.ramPct), phase);
  drawGaugeDynamic(ctx, x2 + 92, midY + 134, 56, L.loadPct * p, levelColor(L.loadPct), -phase);

  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  setFont(ctx, 64);
  neonText(ctx, `${Math.round(L.lat * p)}`, x3 + L.midW / 2 + 28, midY + 112, L.latColor, 26);

  const barX = x3 + 28;
  const barW = L.midW - 56;
  const barPct = Math.min(L.lat / 500, 1) * p;
  ctx.save();
  roundRectPath(ctx, barX, midY + 156, Math.max(barW * barPct, 12), 12, 6);
  ctx.shadowColor = L.latColor;
  ctx.shadowBlur = 16;
  ctx.fillStyle = L.latColor;
  ctx.fill();
  ctx.restore();

  setFont(ctx, 50);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const band = 70 - 160 + loop * (560 + 320);
  const sg = ctx.createLinearGradient(band - 90, 0, band + 90, 0);
  sg.addColorStop(0, rgba(C.pink, 0));
  sg.addColorStop(0.5, rgba(C.pink, 0.95));
  sg.addColorStop(1, rgba(C.pink, 0));
  ctx.fillStyle = sg;
  ctx.fillText("SYSTEM ANALYTICS", 70, 92);

  const hx = 70 + loop * (W - 140);
  const dg = ctx.createLinearGradient(hx - 90, 0, hx + 90, 0);
  dg.addColorStop(0, "rgba(255,255,255,0)");
  dg.addColorStop(0.5, "rgba(255,255,255,0.95)");
  dg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save();
  ctx.strokeStyle = dg;
  ctx.lineWidth = 3;
  ctx.shadowColor = C.cyan;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(Math.max(hx - 90, 70), 150);
  ctx.lineTo(Math.min(hx + 90, W - 70), 150);
  ctx.stroke();
  ctx.restore();

  const sweepY = 26 + (H - 52) * loop;
  ctx.save();
  roundRectPath(ctx, 26, 26, W - 52, H - 52, 24);
  ctx.clip();
  const swg = ctx.createLinearGradient(0, sweepY - 90, 0, sweepY + 90);
  swg.addColorStop(0, rgba(C.cyan, 0));
  swg.addColorStop(0.5, rgba(C.cyan, 0.1));
  swg.addColorStop(1, rgba(C.cyan, 0));
  ctx.fillStyle = swg;
  ctx.fillRect(26, sweepY - 90, W - 52, 180);
  ctx.fillStyle = rgba(C.cyan, 0.28);
  ctx.fillRect(26, sweepY - 1, W - 52, 2);
  ctx.restore();
}

function renderFrame(canvas, staticCanvas, scale, k, L, particles) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(staticCanvas, 0, 0);
  ctx.save();
  ctx.scale(scale, scale);
  drawDynamic(ctx, k, L, particles);
  ctx.restore();
  return ctx;
}

async function generateUptimeImage(data) {
  const animated = !!GIFEncoder;
  const scale = animated ? GIF_SCALE : 1;
  const outW = Math.round(W * scale);
  const outH = Math.round(H * scale);

  const L = buildLayout(data);
  const particles = makeParticles();

  const staticCanvas = Canvas.createCanvas(outW, outH);
  const sctx = staticCanvas.getContext('2d');
  sctx.scale(scale, scale);
  drawStatic(sctx, data, L);

  const canvas = Canvas.createCanvas(outW, outH);

  const cacheDir = path.join(__dirname, 'cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  if (!animated) {
    renderFrame(canvas, staticCanvas, scale, INTRO + 2, L, particles);
    const pngPath = path.join(cacheDir, `uptime_${Date.now()}.png`);
    fs.writeFileSync(pngPath, canvas.toBuffer('image/png'));
    return pngPath;
  }

  const gifPath = path.join(cacheDir, `uptime_${Date.now()}.gif`);
  const encoder = new GIFEncoder(outW, outH);
  const output = fs.createWriteStream(gifPath);
  const finished = new Promise((resolve, reject) => {
    output.on('finish', resolve);
    output.on('error', reject);
  });
  encoder.createReadStream().pipe(output);
  encoder.start();
  encoder.setRepeat(0);
  encoder.setDelay(DELAY);
  encoder.setQuality(12);

  for (let k = 0; k < FRAMES; k++) {
    const ctx = renderFrame(canvas, staticCanvas, scale, k, L, particles);
    encoder.addFrame(ctx);
  }
  encoder.finish();
  await finished;

  return gifPath;
    }


