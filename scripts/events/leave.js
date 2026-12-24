const { getTime, drive } = global.utils;
const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { createCanvas, loadImage, registerFont } = require("canvas");

(function registerCardFonts() {
	const dir = path.join(__dirname, "..", "cmds", "assets", "font");
	const fonts = [
		{ file: "NotoSans-Bold.ttf", weight: "bold" },
		{ file: "NotoSans-Regular.ttf", weight: "normal" }
	];
	for (const { file, weight } of fonts) {
		try {
			const fontPath = path.join(dir, file);
			if (fs.existsSync(fontPath))
				registerFont(fontPath, { family: "LeaveNoto", weight });
		}
		catch (e) { }
	}
})();

const FONT = '"LeaveNoto", "Noto Sans", "Segoe UI", Arial, sans-serif';

function rgba(hex, alpha) {
	const h = hex.replace("#", "");
	const r = parseInt(h.slice(0, 2), 16);
	const g = parseInt(h.slice(2, 4), 16);
	const b = parseInt(h.slice(4, 6), 16);
	return `rgba(${r},${g},${b},${alpha})`;
}

function seeded(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0; a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// removes broken / unsupported glyphs (the "tofu" boxes) from names
function cleanName(str) {
    if (!str) return str;
    const out = String(str)
        .normalize("NFKD")
        .replace(/[\p{Cn}\p{Co}\p{Cs}\p{Mn}]/gu, "")
        .replace(/\s+/g, " ")
        .trim();
    return out || String(str);
}

function setFont(ctx, size, weight = "bold") {
	ctx.font = `${weight} ${size}px ${FONT}`;
}

function fitText(ctx, text, maxWidth, size, weight = "bold", minSize = 16) {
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

function neonText(ctx, text, x, y, color, blur = 25, core = "#ffffff") {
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

async function fetchImage(url) {
	if (!url) return null;
	try {
		const res = await axios.get(url, {
			responseType: "arraybuffer",
			headers: { "User-Agent": "Mozilla/5.0" },
			timeout: 15000
		});
		return await loadImage(Buffer.from(res.data));
	}
	catch (e) {
		return null;
	}
}

/* ---------------- RANDOM THEMES ---------------- */

const PALETTES = [
    { name: "violet-night", a: "#a855ff", b: "#00ffa3", c: "#ff3d81", sky: ["#0b0522", "#2b1066", "#7a2fa8"], moon: "#ffa0e0" },
    { name: "cyber-pink", a: "#00f0ff", b: "#ff2bd6", c: "#7b61ff", sky: ["#050a24", "#1b1466", "#6a2aa8"], moon: "#ff9be8" },
    { name: "sunset-fire", warm: true, a: "#ffb020", b: "#ff3d6e", c: "#b46bff", sky: ["#1a0630", "#6b1b5e", "#ff6a3d"], moon: "#ffd27a" },
    { name: "deep-ocean", a: "#3da9ff", b: "#00ffd5", c: "#8a7bff", sky: ["#030b25", "#0b2a6b", "#1f6fb5"], moon: "#cfe9ff" },
    { name: "toxic-green", a: "#39ff88", b: "#e7ff3d", c: "#00d4ff", sky: ["#021a14", "#07402e", "#127a55"], moon: "#d6ffb0" },
    { name: "crimson", warm: true, a: "#ff3355", b: "#ffa24d", c: "#ff4fd8", sky: ["#14030a", "#4a0a24", "#9c1f4a"], moon: "#ffb3a0" },
    { name: "gold-teal", a: "#ffd24d", b: "#2bffe0", c: "#ff6bd6", sky: ["#07121f", "#14304f", "#3a6b86"], moon: "#fff2b0" },
    { name: "ember", warm: true, a: "#ff3b4e", b: "#ff9f1c", c: "#ff2bd6", sky: ["#14040a", "#4d0c1c", "#b32a2a"], moon: "#ffc27a" },
    { name: "sky-blue", a: "#38bdf8", b: "#a855ff", c: "#ff2bd6", sky: ["#040a22", "#12206b", "#3b4fb8"], moon: "#d6e8ff" },
    { name: "candy-pink", a: "#ff7bd9", b: "#7bf0ff", c: "#ffe66b", sky: ["#1a0838", "#5a1c82", "#c04fb0"], moon: "#ffd0f2" }
];
let lastPalette = -1;

// every call gives a different palette + different city / moon / palm layout.
// d.kicked picks warm palettes. optional: d.seed, d.themeIndex, d.scene ("moon" | "sun") to force a look.
function buildTheme(d = {}) {
    const seed = d.seed != null ? d.seed : Math.floor(Math.random() * 1e9);
    const rnd = seeded(seed);
    let idx;
    if (d.themeIndex != null) idx = d.themeIndex % PALETTES.length;
    else {
        // kicked -> warm red/orange themes, left -> the cool ones
        const pool = PALETTES.map((p, i) => i).filter((i) => !!PALETTES[i].warm === !!d.kicked);
        do { idx = pool[Math.floor(Math.random() * pool.length)]; } while (idx === lastPalette && pool.length > 1);
    }
    lastPalette = idx;
    const left = rnd() > 0.5;
    return Object.assign({}, PALETTES[idx], {
        seed,
        scene: d.scene || (rnd() > 0.72 ? "sun" : "moon"),
        moonX: left ? 0.17 + rnd() * 0.08 : 0.73 + rnd() * 0.08,
        moonY: 0.22 + rnd() * 0.07
    });
}

/* ---------------- NEON CITY BACKGROUND ---------------- */

function neonStrip(ctx, x, y, w, h, color, blur, list) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    if (list) list.push({ x, w, color });
}

function drawWindows(ctx, x, top, bw, baseY, neon, rnd, density, alpha) {
    for (let wy = top + 14; wy < baseY - 10; wy += 17) {
        for (let wx = x + 9; wx < x + bw - 11; wx += 13) {
            if (rnd() > density) {
                ctx.fillStyle = rgba(neon[Math.floor(rnd() * 3)], alpha * (0.6 + rnd() * 0.4));
                ctx.fillRect(wx, wy, 5, 9);
            }
        }
    }
}

function drawSkyline(ctx, w, baseY, t, rnd) {
    const neon = [t.a, t.b, t.c];
    const strips = [];

    // far layer - hazy
    let x = -30;
    while (x < w + 30) {
        const bw = 45 + rnd() * 75;
        const bh = 200 + rnd() * 270;
        const top = baseY - bh;
        const g = ctx.createLinearGradient(0, top, 0, baseY);
        g.addColorStop(0, rgba(t.sky[1], 0.85));
        g.addColorStop(1, rgba(t.c, 0.4));
        ctx.fillStyle = g;
        ctx.fillRect(x, top, bw, bh);
        if (rnd() > 0.6) ctx.fillRect(x + bw * 0.25, top - 30, bw * 0.5, 30);
        drawWindows(ctx, x, top, bw, baseY, neon, rnd, 0.74, 0.35);
        if (rnd() > 0.7) neonStrip(ctx, x + bw - 3, top + 8, 3, bh * 0.6, neon[Math.floor(rnd() * 3)], 10, strips);
        x += bw + rnd() * 5;
    }

    // mid layer - tall dark towers, neon outlines
    x = -20;
    while (x < w + 20) {
        const bw = 55 + rnd() * 85;
        const bh = 150 + rnd() * 210;
        const top = baseY - bh;
        const g = ctx.createLinearGradient(0, top, 0, baseY);
        g.addColorStop(0, "#1a0d40");
        g.addColorStop(1, "#0a0519");
        ctx.fillStyle = g;
        ctx.fillRect(x, top, bw, bh);
        if (rnd() > 0.55) {
            ctx.fillRect(x + bw * 0.18, top - 34, bw * 0.64, 34);
            ctx.fillRect(x + bw * 0.4, top - 70, bw * 0.2, 36);
        }
        const col = neon[Math.floor(rnd() * 3)];
        if (rnd() > 0.35) neonStrip(ctx, rnd() > 0.5 ? x : x + bw - 4, top + 4, 4, bh - 4, col, 16, strips);
        if (rnd() > 0.5) neonStrip(ctx, x, top, bw, 4, neon[Math.floor(rnd() * 3)], 14, null);
        if (rnd() > 0.78) {
            const sc = neon[Math.floor(rnd() * 3)];
            neonStrip(ctx, x + bw * 0.3, top + bh * 0.25, bw * 0.4, bh * 0.35, sc, 22, strips);
        }
        drawWindows(ctx, x, top, bw, baseY, neon, rnd, 0.6, 0.85);
        x += bw + 3 + rnd() * 8;
    }

    // near layer - low buildings
    x = -10;
    while (x < w + 10) {
        const bw = 70 + rnd() * 110;
        const bh = 70 + rnd() * 140;
        const top = baseY - bh;
        ctx.fillStyle = "#0b0520";
        ctx.fillRect(x, top, bw, bh);
        neonStrip(ctx, x, top, bw, 3, neon[Math.floor(rnd() * 3)], 12, null);
        drawWindows(ctx, x, top, bw, baseY, neon, rnd, 0.7, 0.8);
        x += bw + 6 + rnd() * 14;
    }
    return strips;
}

function drawPalm(ctx, x, baseY, height, lean, s, rnd, col, rim) {
    ctx.save();
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineCap = "round";
    const tx = x + lean;
    const ty = baseY - height;
    const cx0 = x + lean * 0.15;
    const cy0 = baseY - height * 0.55;

    ctx.lineWidth = 20 * s;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(cx0, cy0, tx, ty);
    ctx.stroke();
    if (rim) {
        ctx.strokeStyle = rim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 9 * s, baseY);
        ctx.quadraticCurveTo(cx0 + 9 * s, cy0, tx + 8 * s, ty);
        ctx.stroke();
        ctx.strokeStyle = col;
    }

    for (let i = 0; i < 13; i++) {
        const deg = -200 + i * (230 / 12) + (rnd() - 0.5) * 10;
        const a = (deg * Math.PI) / 180;
        const len = (130 + rnd() * 90) * s;
        const ex = tx + Math.cos(a) * len;
        const ey = ty + Math.sin(a) * len + len * 0.42;
        const cx = tx + Math.cos(a) * len * 0.55;
        const cy = ty + Math.sin(a) * len * 0.55 - len * 0.22;

        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        ctx.stroke();

        // feathery leaflets along the frond
        ctx.lineWidth = 2.4 * s;
        for (let k = 0.12; k < 0.98; k += 0.075) {
            const px = (1 - k) * (1 - k) * tx + 2 * (1 - k) * k * cx + k * k * ex;
            const py = (1 - k) * (1 - k) * ty + 2 * (1 - k) * k * cy + k * k * ey;
            const ll = (26 - k * 14) * s;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(a) * ll * 0.35 - ll * 0.3, py + ll);
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(a) * ll * 0.35 + ll * 0.3, py + ll);
            ctx.stroke();
        }
    }
    ctx.beginPath();
    ctx.arc(tx, ty, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawShore(ctx, x, y, rx, ry, rnd) {
    ctx.fillStyle = "#07031a";
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(x + (rnd() - 0.5) * rx * 1.6, y - ry * 0.5 - rnd() * 14, 12 + rnd() * 18, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawBackground(ctx, w, h, t) {
    const rnd = seeded(t.seed);
    const baseY = Math.round(h * 0.66);

    // sky
    const sg = ctx.createLinearGradient(0, 0, 0, baseY);
    sg.addColorStop(0, t.sky[0]);
    sg.addColorStop(0.55, t.sky[1]);
    sg.addColorStop(1, t.sky[2]);
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(255,255,255,${rnd() * 0.5 + 0.1})`;
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * baseY * 0.7, rnd() * 1.4 + 0.3, 0, Math.PI * 2);
        ctx.fill();
    }

    // moon or retro sun
    const mx = w * t.moonX, my = h * t.moonY;
    if (t.scene === "sun") {
        const sr = 120;
        const halo = ctx.createRadialGradient(mx, my, sr * 0.6, mx, my, sr * 3);
        halo.addColorStop(0, rgba(t.b, 0.4));
        halo.addColorStop(1, rgba(t.b, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(mx - sr * 3, my - sr * 3, sr * 6, sr * 6);
        ctx.save();
        ctx.beginPath();
        ctx.arc(mx, my, sr, 0, Math.PI * 2);
        ctx.clip();
        const sgd = ctx.createLinearGradient(0, my - sr, 0, my + sr);
        sgd.addColorStop(0, t.moon);
        sgd.addColorStop(1, t.b);
        ctx.fillStyle = sgd;
        ctx.fillRect(mx - sr, my - sr, sr * 2, sr * 2);
        ctx.fillStyle = t.sky[2];
        for (let i = 0; i < 7; i++) ctx.fillRect(mx - sr, my + 6 + i * 19, sr * 2, 3 + i * 2.2);
        ctx.restore();
    } else {
        const mr = 62;
        const halo = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.2);
        halo.addColorStop(0, rgba(t.moon, 0.45));
        halo.addColorStop(1, rgba(t.moon, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
        const mg = ctx.createRadialGradient(mx - 15, my - 15, 5, mx, my, mr);
        mg.addColorStop(0, "#ffffff");
        mg.addColorStop(1, t.moon);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(t.sky[1], 0.25);
        for (const [dx, dy, r] of [[-18, -10, 12], [14, 16, 9], [20, -22, 6]]) {
            ctx.beginPath();
            ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // skyline (offscreen so it can be mirrored in the water)
    const sky = createCanvas(w, baseY);
    const strips = drawSkyline(sky.getContext("2d"), w, baseY, t, rnd);
    ctx.drawImage(sky, 0, 0);

    // horizon haze
    const hz = ctx.createLinearGradient(0, baseY - 120, 0, baseY + 6);
    hz.addColorStop(0, rgba(t.c, 0));
    hz.addColorStop(1, rgba(t.c, 0.3));
    ctx.fillStyle = hz;
    ctx.fillRect(0, baseY - 120, w, 126);

    // water
    const wg = ctx.createLinearGradient(0, baseY, 0, h);
    wg.addColorStop(0, rgba(t.sky[1], 1));
    wg.addColorStop(1, "#05020f");
    ctx.fillStyle = wg;
    ctx.fillRect(0, baseY, w, h - baseY);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, baseY, w, h - baseY);
    ctx.clip();
    for (const dx of [-5, 0, 5]) {
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.translate(dx, baseY * 2);
        ctx.scale(1, -1);
        ctx.drawImage(sky, 0, 0);
        ctx.restore();
    }
    ctx.globalCompositeOperation = "lighter";
    for (const s of strips) {
        const len = 110 + rnd() * 170;
        const g = ctx.createLinearGradient(0, baseY, 0, baseY + len);
        g.addColorStop(0, rgba(s.color, 0.5));
        g.addColorStop(1, rgba(s.color, 0));
        ctx.fillStyle = g;
        ctx.fillRect(s.x - 1, baseY, s.w + 3, len);
    }
    const mrg = ctx.createLinearGradient(0, baseY, 0, h);
    mrg.addColorStop(0, rgba(t.moon, 0.4));
    mrg.addColorStop(1, rgba(t.moon, 0));
    ctx.fillStyle = mrg;
    ctx.fillRect(mx - 28, baseY, 56, h - baseY);
    ctx.restore();

    // ripples
    for (let y = baseY + 5; y < h; y += 6) {
        ctx.fillStyle = "rgba(5,2,16,0.5)";
        ctx.fillRect(rnd() * w, y, 80 + rnd() * 280, 2);
        ctx.fillStyle = rgba(rnd() > 0.5 ? t.a : t.b, 0.13);
        ctx.fillRect(rnd() * w, y + 3, 60 + rnd() * 200, 1.5);
    }

    // shores
    drawShore(ctx, 90 + rnd() * 40, baseY + 28, 240, 42, rnd);
    drawShore(ctx, w - 90 - rnd() * 40, baseY + 28, 240, 42, rnd);

    // readability overlay + vignette
    ctx.fillStyle = "rgba(6,3,20,0.2)";
    ctx.fillRect(0, 0, w, h);
    const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.7);
    vg.addColorStop(0, "rgba(4,2,14,0)");
    vg.addColorStop(1, "rgba(4,2,14,0.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    // palms (drawn after overlay so they stay crisp silhouettes)
    const pb = baseY + 38;
    drawPalm(ctx, 60 + rnd() * 110, pb, 440 + rnd() * 110, 20 + rnd() * 60, 1.15, rnd, "#07021a", rgba(t.a, 0.4));
    drawPalm(ctx, 14, pb + 24, 300 + rnd() * 60, -5 + rnd() * 20, 0.8, rnd, "#09031c", null);
    drawPalm(ctx, w - 60 - rnd() * 110, pb, 440 + rnd() * 110, -(20 + rnd() * 60), 1.15, rnd, "#07021a", rgba(t.b, 0.4));
    drawPalm(ctx, w - 14, pb + 24, 300 + rnd() * 60, -(5 + rnd() * 20), 0.8, rnd, "#09031c", null);

    // fog + corner glows
    const fg = ctx.createLinearGradient(0, baseY - 50, 0, baseY + 60);
    fg.addColorStop(0, rgba(t.a, 0));
    fg.addColorStop(0.5, rgba(t.a, 0.1));
    fg.addColorStop(1, rgba(t.a, 0));
    ctx.fillStyle = fg;
    ctx.fillRect(0, baseY - 50, w, 110);

    const glow = (x, y, r, color) => {
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, rgba(color, 0.2));
        rg.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
    };
    glow(0, 0, 650, t.a);
    glow(w, h, 700, t.b);

    for (let i = 0; i < 90; i++) {
        ctx.fillStyle = rgba(rnd() > 0.5 ? t.a : t.b, rnd() * 0.5 + 0.1);
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, rnd() * 2 + 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
}

/* ---------------- CARD PARTS ---------------- */

function drawFrame(ctx, w, h, t) {
	roundRectPath(ctx, 30, 30, w - 60, h - 60, 24);
	glowStroke(ctx, t.a, 4, 30);

	roundRectPath(ctx, 48, 48, w - 96, h - 96, 16);
	ctx.strokeStyle = rgba(t.b, 0.45);
	ctx.lineWidth = 2;
	ctx.stroke();

	const o = 66;
	const L = 80;
	const corners = [[o, o, 1, 1], [w - o, o, -1, 1], [o, h - o, 1, -1], [w - o, h - o, -1, -1]];
	for (const [cx, cy, dx, dy] of corners) {
		ctx.beginPath();
		ctx.moveTo(cx, cy + dy * L);
		ctx.lineTo(cx, cy);
		ctx.lineTo(cx + dx * L, cy);
		glowStroke(ctx, t.b, 5, 25);
	}
}
//create by xalman 
function drawDivider(ctx, x1, x2, y, t) {
	const g = ctx.createLinearGradient(x1, 0, x2, 0);
	g.addColorStop(0, rgba(t.a, 0));
	g.addColorStop(0.25, t.a);
	g.addColorStop(0.75, t.b);
	g.addColorStop(1, rgba(t.b, 0));
	ctx.save();
	ctx.strokeStyle = g;
	ctx.lineWidth = 3;
	ctx.shadowColor = t.a;
	ctx.shadowBlur = 15;
	ctx.beginPath();
	ctx.moveTo(x1, y);
	ctx.lineTo(x2, y);
	ctx.stroke();

	const cx = (x1 + x2) / 2;
	ctx.fillStyle = "#ffffff";
	ctx.shadowColor = t.b;
	ctx.shadowBlur = 20;
	ctx.beginPath();
	ctx.moveTo(cx, y - 9);
	ctx.lineTo(cx + 9, y);
	ctx.lineTo(cx, y + 9);
	ctx.lineTo(cx - 9, y);
	ctx.closePath();
	ctx.fill();
	ctx.restore();
}

function drawCover(ctx, img, x, y, r) {
	const s = Math.max((2 * r) / img.width, (2 * r) / img.height);
	const iw = img.width * s;
	const ih = img.height * s;
	ctx.drawImage(img, x - iw / 2, y - ih / 2, iw, ih);
}

function drawAvatar(ctx, img, x, y, r, t, tint) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(x, y, r + 28, 0, Math.PI * 2);
	glowStroke(ctx, t.b, 3, 25);
	ctx.beginPath();
	ctx.arc(x, y, r + 13, 0, Math.PI * 2);
	glowStroke(ctx, t.a, 6, 35);
	ctx.restore();

	ctx.save();
	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.clip();
	if (img) {
		drawCover(ctx, img, x, y, r);
	}
	else {
		const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
		rg.addColorStop(0, rgba(t.a, 0.6));
		rg.addColorStop(1, "#0a0a18");
		ctx.fillStyle = rg;
		ctx.fillRect(x - r, y - r, r * 2, r * 2);
	}
	ctx.fillStyle = rgba(tint, 0.3);
	ctx.fillRect(x - r, y - r, r * 2, r * 2);
	ctx.restore();

	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.strokeStyle = "#ffffff";
	ctx.lineWidth = 4;
	ctx.stroke();
}

function drawBadge(ctx, x, y, r, color, kind) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(10,10,26,0.95)";
	ctx.fill();
	glowStroke(ctx, color, 4, 18);
	ctx.restore();

	ctx.save();
	ctx.strokeStyle = "#ffffff";
	ctx.lineWidth = 5;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.shadowColor = color;
	ctx.shadowBlur = 12;
	const k = r * 0.42;
	ctx.beginPath();
	if (kind === "kick") {
		ctx.moveTo(x - k, y - k);
		ctx.lineTo(x + k, y + k);
		ctx.moveTo(x + k, y - k);
		ctx.lineTo(x - k, y + k);
	}
	else {
		ctx.moveTo(x - k * 1.1, y);
		ctx.lineTo(x + k * 1.1, y);
		ctx.moveTo(x + k * 0.1, y - k);
		ctx.lineTo(x + k * 1.1, y);
		ctx.lineTo(x + k * 0.1, y + k);
	}
	ctx.stroke();
	ctx.restore();
}

function drawMiniAvatar(ctx, img, x, y, r, color) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.clip();
	if (img) {
		drawCover(ctx, img, x, y, r);
	}
	else {
		ctx.fillStyle = rgba(color, 0.4);
		ctx.fillRect(x - r, y - r, r * 2, r * 2);
	}
	ctx.restore();

	ctx.beginPath();
	ctx.arc(x, y, r, 0, Math.PI * 2);
	ctx.strokeStyle = "#ffffff";
	ctx.lineWidth = 3;
	ctx.stroke();
	ctx.beginPath();
	ctx.arc(x, y, r + 6, 0, Math.PI * 2);
	glowStroke(ctx, color, 3, 14);
}

function drawInfoBox(ctx, x, y, w, h, label, value, color, avatar) {
	ctx.save();
	roundRectPath(ctx, x, y, w, h, 14);
	ctx.fillStyle = "rgba(12,12,28,0.85)";
	ctx.fill();
	glowStroke(ctx, color, 2.5, 14);

	roundRectPath(ctx, x + 14, y + 18, 6, h - 36, 3);
	ctx.shadowColor = color;
	ctx.shadowBlur = 15;
	ctx.fillStyle = color;
	ctx.fill();
	ctx.restore();

	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	setFont(ctx, 18);
	ctx.fillStyle = rgba("#ffffff", 0.55);
	ctx.fillText(label, x + 38, y + 32);

	let maxW = w - 38 - 24;
	if (avatar) maxW -= 80;
	const text = fitText(ctx, value, maxW, 32);
	ctx.fillStyle = "#ffffff";
	ctx.fillText(text, x + 38, y + h - 20);

	if (avatar) drawMiniAvatar(ctx, avatar.img, x + w - 58, y + h / 2, 30, color);
}

function drawBanner(ctx, cx, cy, text, color, maxW) {
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	const fitted = fitText(ctx, text, maxW - 90, 32);
	const tw = ctx.measureText(fitted).width;
	const w = tw + 90;
	const h = 58;
	ctx.save();
	roundRectPath(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
	ctx.fillStyle = "rgba(10,10,26,0.9)";
	ctx.fill();
	glowStroke(ctx, color, 3, 20);
	ctx.restore();
	neonText(ctx, fitted, cx, cy + 2, color, 15);
}

// d.seed / d.themeIndex / d.scene are optional (force a look, e.g. for testing)
async function createLeaveCard(d) {
	const W = 1600;
	const H = 900;
	const t = buildTheme({ kicked: d.kicked, seed: d.seed, themeIndex: d.themeIndex, scene: d.scene });
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");

	d.groupName = cleanName(d.groupName);
	d.userName = cleanName(d.userName);
	if (d.byName) d.byName = cleanName(d.byName);

	drawBackground(ctx, W, H, t);
	drawFrame(ctx, W, H, t);

	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	setFont(ctx, 100);
	neonText(ctx, d.kicked ? "REMOVED" : "GOODBYE", W / 2, 120, t.a, 45);
	const sub = fitText(ctx, "FROM  " + d.groupName.toUpperCase(), 1100, 42);
	neonText(ctx, sub, W / 2, 190, t.b, 28);
	drawDivider(ctx, 160, W - 160, 236, t);

	drawAvatar(ctx, d.userImg, W / 2, 430, 125, t, d.kicked ? "#ff1f35" : "#06060f");
	drawBadge(ctx, W / 2 + 106, 430 + 106, 32, d.kicked ? t.a : t.b, d.kicked ? "kick" : "leave");

	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	const uName = fitText(ctx, d.userName, 700, 50);
	neonText(ctx, uName, W / 2, 630, t.b, 20);
	drawBanner(ctx, W / 2, 705, d.kicked ? "REMOVED FROM THE GROUP" : "WE WILL MISS YOU", t.a, 700);

	drawInfoBox(ctx, 110, 320, 470, 100, "REMAINING MEMBERS", String(d.memberCount), t.a);
	drawInfoBox(ctx, 110, 435, 470, 100, "DATE", d.dateStr, t.b);
	drawInfoBox(ctx, 1020, 320, 470, 100, "STATUS", d.kicked ? "KICKED OUT" : "LEFT THE GROUP", t.c);
	if (d.kicked)
		drawInfoBox(ctx, 1020, 435, 470, 100, "REMOVED BY", d.byName, t.a, { img: d.byImg });
	else
		drawInfoBox(ctx, 1020, 435, 470, 100, "TIME", d.timeStr, t.a);

	drawDivider(ctx, 160, W - 160, 780, t);
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	setFont(ctx, 22, "normal");
	ctx.fillStyle = rgba("#ffffff", 0.55);
	ctx.fillText("Created By Enyo Saan", W / 2, 822);

	return canvas.toBuffer("image/png");
}

async function getGroupData(api, threadID, threadData, leftID) {
	try {
		const info = await api.getThreadInfo(threadID);
		if (info && Array.isArray(info.participantIDs)) {
			return {
				name: info.threadName || info.name || null,
				memberCount: info.participantIDs.filter(id => String(id) !== String(leftID)).length
			};
		}
	}
	catch (e) { }

	const members = threadData && threadData.members;
	let memberCount = 0;
	if (members) {
		const list = Array.isArray(members) ? members : Object.values(members);
		memberCount = list.filter(m => m && m.inGroup !== false && String(m.userID) !== String(leftID)).length;
	}
	return { name: null, memberCount };
}

async function saveCard(buffer) {
	const dir = path.join(__dirname, "..", "cache");
	await fs.ensureDir(dir);
	const filePath = path.join(dir, `leave_${Date.now()}.png`);
	await fs.writeFile(filePath, buffer);
	setTimeout(() => fs.remove(filePath).catch(() => { }), 15000);
	return filePath;
}

module.exports = {
	config: {
		name: "leave",
		version: "3.0",
		author: "NTKhang|| modified by Inno Alt",
		category: "events"
	},

	langs: {
		en: {
			session1: "morning",
			session2: "noon",
			session3: "afternoon",
			session4: "evening",
			leaveType1: "left",
			leaveType2: "was kicked from",
			defaultLeaveMessage: "{userName} {type} the group"
		}
	},

	onStart: async ({ threadsData, message, event, api, usersData, getLang }) => {
		if (event.logMessageType == "log:unsubscribe")
			return async function () {
				const { threadID } = event;
				const threadData = await threadsData.get(threadID);
				if (!threadData.settings.sendLeaveMessage)
					return;
				const { leftParticipantFbId } = event.logMessageData;
				if (leftParticipantFbId == api.getCurrentUserID())
					return;

				const hours = getTime("HH");
				const userName = await usersData.getName(leftParticipantFbId);
				const isKicked = leftParticipantFbId != event.author;
				const group = await getGroupData(api, threadID, threadData, leftParticipantFbId);
				const threadName = threadData.threadName || group.name || "group";

				const hasCustomMessage = Boolean(threadData.data.leaveMessage);
				let { leaveMessage = getLang("defaultLeaveMessage") } = threadData.data;

				const form = {
					body: "",
					mentions: leaveMessage.includes("{userNameTag}") ? [{
						tag: userName,
						id: leftParticipantFbId
					}] : []
				};

				leaveMessage = leaveMessage
					.replace(/\{userName\}|\{userNameTag\}/g, userName)
					.replace(/\{type\}/g, isKicked ? getLang("leaveType2") : getLang("leaveType1"))
					.replace(/\{threadName\}|\{boxName\}/g, threadName)
					.replace(/\{time\}/g, hours)
					.replace(/\{session\}/g, hours <= 10 ?
						getLang("session1") :
						hours <= 12 ?
							getLang("session2") :
							hours <= 18 ?
								getLang("session3") :
								getLang("session4")
					);

				form.body = leaveMessage;

				try {
					const adderID = event.author;
					const [userAvatar, byAvatar, byNameRaw] = await Promise.all([
						usersData.getAvatarUrl(leftParticipantFbId),
						isKicked ? usersData.getAvatarUrl(adderID) : null,
						isKicked ? usersData.getName(adderID) : null
					]);
					const [userImg, byImg] = await Promise.all([
						fetchImage(userAvatar),
						fetchImage(byAvatar)
					]);

					const buffer = await createLeaveCard({
						kicked: isKicked,
						userImg,
						byImg,
						userName,
						byName: byNameRaw || "Unknown",
						groupName: threadName,
						memberCount: group.memberCount,
						dateStr: getTime("DD/MM/YYYY"),
						timeStr: getTime("hh:mm A")
					});

					const filePath = await saveCard(buffer);
					const attachments = [fs.createReadStream(filePath)];

					if (!isKicked && threadData.data.leaveAttachment) {
						const files = threadData.data.leaveAttachment;
						const extra = await Promise.allSettled(files.map(file => drive.getFile(file, "stream")));
						attachments.push(...extra.filter(({ status }) => status == "fulfilled").map(({ value }) => value));
					}

					const cardForm = { attachment: attachments };
					if (hasCustomMessage) {
						cardForm.body = form.body;
						cardForm.mentions = form.mentions;
					}
					return await message.send(cardForm);
				}
				catch (error) {
					console.error("[LEAVE] Card creation error:", error);
				}

				if (isKicked) {
					try {
						const gifRes = await axios.get("https://i.imgur.com/SFQoVw7.gif", {
							responseType: "stream",
							headers: {
								'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
								'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
							}
						});
						form.attachment = gifRes.data;
					}
					catch (e) { }
				}
				else if (threadData.data.leaveAttachment) {
					const files = threadData.data.leaveAttachment;
					const attachments = files.map(file => drive.getFile(file, "stream"));
					form.attachment = (await Promise.allSettled(attachments))
						.filter(({ status }) => status == "fulfilled")
						.map(({ value }) => value);
				}

				message.send(form);
			};
	}
};

module.exports.createLeaveCard = createLeaveCard;
