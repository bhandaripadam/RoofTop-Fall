import * as THREE from 'three';
import { makeCanvasTexture, makeRadialTexture, seededRandom } from './utils.js';

function speckle(ctx, size, rng, count, colors, maxRadius = 2) {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.globalAlpha = 0.15 + rng() * 0.35;
    const r = 0.4 + rng() * maxRadius;
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function createTextureLibrary(anisotropy = 4) {
  const lib = {};

  lib.brick = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(41);
    ctx.fillStyle = '#9a7658';
    ctx.fillRect(0, 0, s, s);
    const bw = 64;
    const bh = 30;
    for (let row = -1; row < s / bh + 1; row += 1) {
      const offset = row % 2 === 0 ? 0 : -bw / 2;
      for (let col = -1; col < s / bw + 1; col += 1) {
        const x = col * bw + offset;
        const y = row * bh;
        const shade = 95 + Math.floor(rng() * 45);
        const r = shade + 28;
        const g = Math.floor(shade * 0.58);
        const b = Math.floor(shade * 0.43);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255,215,170,.10)';
        ctx.fillRect(x + 3, y + 3, bw - 6, 2);
        ctx.fillStyle = 'rgba(38,20,12,.12)';
        ctx.fillRect(x + 2, y + bh - 4, bw - 4, 2);
      }
    }
    speckle(ctx, s, rng, 1500, ['#5f3724', '#d9a679', '#3a2117'], 1.4);
    // Weather stains
    for (let i = 0; i < 10; i += 1) {
      const x = rng() * s;
      const y = rng() * s;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, 20 + rng() * 50);
      grad.addColorStop(0, 'rgba(40,22,15,.10)');
      grad.addColorStop(1, 'rgba(40,22,15,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
    }
  }, { anisotropy });

  lib.brickDark = lib.brick.clone();
  lib.brickDark.needsUpdate = true;

  lib.wood = makeCanvasTexture(256, (ctx, s) => {
    const rng = seededRandom(7);
    ctx.fillStyle = '#3a2117';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i += 1) {
      const x = rng() * s;
      ctx.strokeStyle = `rgba(${80 + rng() * 50},${40 + rng() * 22},${22 + rng() * 14},${0.15 + rng() * 0.4})`;
      ctx.lineWidth = 0.5 + rng() * 2.5;
      ctx.beginPath();
      ctx.moveTo(x, -10);
      for (let y = 0; y < s + 20; y += 16) {
        ctx.lineTo(x + Math.sin(y * 0.03 + i) * 3, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 5; i += 1) {
      const x = rng() * s;
      const y = rng() * s;
      ctx.strokeStyle = 'rgba(20,10,6,.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 3 + rng() * 6, 10 + rng() * 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, { anisotropy });

  lib.roof = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(18);
    ctx.fillStyle = '#5b2d1e';
    ctx.fillRect(0, 0, s, s);
    const w = 42;
    const h = 34;
    for (let y = -h; y < s + h; y += h) {
      const row = Math.floor(y / h);
      for (let x = -w; x < s + w; x += w) {
        const xx = x + (row % 2 ? w / 2 : 0);
        const shade = 125 + rng() * 50;
        ctx.fillStyle = `rgb(${shade + 38},${shade * 0.45},${shade * 0.28})`;
        ctx.beginPath();
        ctx.roundRect(xx + 2, y + 2, w - 4, h - 2, [4, 4, 13, 13]);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,190,120,.14)';
        ctx.fillRect(xx + 5, y + 3, w - 10, 3);
        ctx.strokeStyle = 'rgba(46,20,12,.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(xx + w / 2, y + 4);
        ctx.lineTo(xx + w / 2, y + h - 4);
        ctx.stroke();
      }
    }
    speckle(ctx, s, rng, 600, ['#3e2119', '#d48355', '#6f402a'], 1.2);
  }, { anisotropy });

  lib.cobble = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(29);
    ctx.fillStyle = '#6a5548';
    ctx.fillRect(0, 0, s, s);
    const cell = 58;
    for (let row = -1; row < 10; row += 1) {
      for (let col = -1; col < 10; col += 1) {
        const x = col * cell + (row % 2 ? cell / 2 : 0) + (rng() - 0.5) * 7;
        const y = row * cell + (rng() - 0.5) * 7;
        const w = cell - 8 - rng() * 7;
        const h = cell - 8 - rng() * 7;
        const shade = 105 + rng() * 55;
        ctx.fillStyle = `rgb(${shade + 15},${shade * 0.86},${shade * 0.71})`;
        ctx.beginPath();
        ctx.roundRect(x + 4, y + 4, w, h, 11 + rng() * 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,230,195,.12)';
        ctx.beginPath();
        ctx.roundRect(x + 8, y + 7, w - 10, 4, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(40,26,18,.15)';
        ctx.beginPath();
        ctx.roundRect(x + 7, y + h - 4, w - 5, 4, 3);
        ctx.fill();
      }
    }
    speckle(ctx, s, rng, 1400, ['#3e3028', '#b39a82', '#846c58'], 1.5);
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = 'rgba(44,66,32,.20)';
      ctx.beginPath();
      ctx.arc(rng() * s, rng() * s, 4 + rng() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { anisotropy });

  lib.stone = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(63);
    ctx.fillStyle = '#786c5f';
    ctx.fillRect(0, 0, s, s);
    const bw = 92;
    const bh = 52;
    for (let row = -1; row < 12; row += 1) {
      const off = row % 2 ? -bw / 2 : 0;
      for (let col = -1; col < 7; col += 1) {
        const x = col * bw + off;
        const y = row * bh;
        const shade = 105 + rng() * 45;
        ctx.fillStyle = `rgb(${shade},${shade * 0.96},${shade * 0.88})`;
        ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
        ctx.fillStyle = 'rgba(255,255,255,.11)';
        ctx.fillRect(x + 4, y + 4, bw - 8, 3);
      }
    }
    speckle(ctx, s, rng, 1000, ['#4c4339', '#b1a490', '#6f6356'], 1.8);
  }, { anisotropy });

  lib.snow = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(81);
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#eaf5f8');
    grad.addColorStop(0.5, '#d8e9ee');
    grad.addColorStop(1, '#c7dfe7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i += 1) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 1 + rng() * 5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.75)');
      g.addColorStop(1, 'rgba(176,212,225,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Wind-packed ridges
    for (let i = 0; i < 12; i += 1) {
      ctx.strokeStyle = `rgba(139,184,202,${0.10 + rng() * 0.12})`;
      ctx.lineWidth = 1 + rng() * 3;
      ctx.beginPath();
      ctx.moveTo(-20, rng() * s);
      ctx.bezierCurveTo(s * 0.3, rng() * s, s * 0.7, rng() * s, s + 20, rng() * s);
      ctx.stroke();
    }
    speckle(ctx, s, rng, 250, ['#ffffff', '#9bc3d3'], 1.8);
  }, { anisotropy });

  lib.ice = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(99);
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#a8d8e8');
    grad.addColorStop(0.45, '#d5f0f7');
    grad.addColorStop(1, '#85b9d2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 30; i += 1) {
      ctx.strokeStyle = `rgba(255,255,255,${0.15 + rng() * 0.35})`;
      ctx.lineWidth = 0.8 + rng() * 2;
      ctx.beginPath();
      let x = rng() * s;
      let y = rng() * s;
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j += 1) {
        x += (rng() - 0.5) * 70;
        y += (rng() - 0.5) * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, { anisotropy });

  lib.dirt = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(123);
    ctx.fillStyle = '#544f2d';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, rng, 2600, ['#2c351d', '#716843', '#84764b', '#3c4526', '#9b8a5a'], 3);
    for (let i = 0; i < 28; i += 1) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 8 + rng() * 28;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${50 + rng() * 30},${75 + rng() * 30},${30 + rng() * 20},.26)`);
      g.addColorStop(1, 'rgba(40,60,25,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Fallen leaves
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = rng() > 0.5 ? '#a67b32' : '#7c8f37';
      ctx.beginPath();
      ctx.ellipse(rng() * s, rng() * s, 2 + rng() * 4, 1 + rng() * 2, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, { anisotropy });

  lib.thatch = makeCanvasTexture(512, (ctx, s) => {
    const rng = seededRandom(155);
    ctx.fillStyle = '#8a6b32';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2200; i += 1) {
      const x = rng() * s;
      const y = rng() * s;
      const len = 8 + rng() * 35;
      const shade = 85 + rng() * 80;
      ctx.strokeStyle = `rgba(${shade + 35},${shade},${shade * 0.46},${0.25 + rng() * 0.55})`;
      ctx.lineWidth = 0.6 + rng() * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 5, y + len);
      ctx.stroke();
    }
    for (let row = 0; row < 7; row += 1) {
      ctx.fillStyle = 'rgba(67,45,19,.20)';
      ctx.fillRect(0, row * 75, s, 6);
    }
  }, { anisotropy });

  lib.windowLit = makeCanvasTexture(256, (ctx, s) => {
    const grad = ctx.createRadialGradient(s * 0.5, s * 0.56, 4, s * 0.5, s * 0.5, s * 0.55);
    grad.addColorStop(0, 'rgba(255,214,120,1)');
    grad.addColorStop(0.45, 'rgba(244,151,47,.95)');
    grad.addColorStop(1, 'rgba(91,45,20,.9)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    // Lattice
    ctx.strokeStyle = '#21110b';
    ctx.lineWidth = 15;
    ctx.strokeRect(2, 2, s - 4, s - 4);
    ctx.lineWidth = 7;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo((s / 4) * i, 6);
      ctx.lineTo((s / 4) * i, s - 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, (s / 4) * i);
      ctx.lineTo(s - 6, (s / 4) * i);
      ctx.stroke();
    }
    // Carved diamond centre
    ctx.strokeStyle = '#1b0d08';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(s / 2, s * 0.18);
    ctx.lineTo(s * 0.82, s / 2);
    ctx.lineTo(s / 2, s * 0.82);
    ctx.lineTo(s * 0.18, s / 2);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,238,180,.30)';
    ctx.fillRect(s * 0.26, s * 0.26, s * 0.2, s * 0.2);
  }, { anisotropy });

  lib.windowDark = makeCanvasTexture(256, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#1c2730');
    grad.addColorStop(1, '#0d1418');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#38281c';
    ctx.lineWidth = 16;
    ctx.strokeRect(2, 2, s - 4, s - 4);
    ctx.lineWidth = 7;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo((s / 4) * i, 6);
      ctx.lineTo((s / 4) * i, s - 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, (s / 4) * i);
      ctx.lineTo(s - 6, (s / 4) * i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(170,196,205,.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s * 0.2, s * 0.1);
    ctx.lineTo(s * 0.8, s * 0.9);
    ctx.stroke();
  }, { anisotropy });

  // Crimson-and-blue Dhaka weave inspired by Nepal's flag colours.
  lib.dhakaFlag = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#c8202f';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#123c8c' : '#8f1622';
      ctx.fillRect(0, y, s, 5);
      const row = y / 32;
      for (let x = 0; x < s; x += 32) {
        const ox = row % 2 ? 16 : 0;
        ctx.fillStyle = '#123c8c';
        ctx.beginPath();
        ctx.moveTo(x + ox + 16, y + 8);
        ctx.lineTo(x + ox + 27, y + 21);
        ctx.lineTo(x + ox + 16, y + 34);
        ctx.lineTo(x + ox + 5, y + 21);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f4efe4';
        ctx.beginPath();
        ctx.moveTo(x + ox + 16, y + 13);
        ctx.lineTo(x + ox + 22, y + 21);
        ctx.lineTo(x + ox + 16, y + 29);
        ctx.lineTo(x + ox + 10, y + 21);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e6b84c';
        ctx.fillRect(x + ox + 15, y + 20, 2, 2);
      }
    }
    for (let y = 0; y < s; y += 2) {
      ctx.fillStyle = 'rgba(255,255,255,.04)';
      ctx.fillRect(0, y, s, 1);
    }
  }, { anisotropy });

  // Neutral, near-white weave used as a detail map on the character's fabric.
  lib.fabric = makeCanvasTexture(256, (ctx, s) => {
    const rng = seededRandom(211);
    ctx.fillStyle = '#f4efe8';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(96,66,44,.10)' : 'rgba(255,255,255,.07)';
      ctx.fillRect(0, y, s, 1);
    }
    for (let x = 0; x < s; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(96,66,44,.08)' : 'rgba(255,255,255,.05)';
      ctx.fillRect(x, 0, 1, s);
    }
    for (let i = 0; i < 420; i += 1) {
      const x = rng() * s;
      const y = rng() * s;
      ctx.fillStyle = rng() < 0.5 ? 'rgba(80,50,30,.08)' : 'rgba(255,255,255,.10)';
      ctx.fillRect(x, y, 1 + rng() * 3, 1);
    }
  }, { anisotropy, repeat: [2, 2] });

  // Very subtle skin variation (kept near-white so the skin tint stays true).
  lib.skinDetail = makeCanvasTexture(128, (ctx, s) => {
    const rng = seededRandom(313);
    ctx.fillStyle = '#f6efe9';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i += 1) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 1 + rng() * 3;
      ctx.fillStyle = rng() < 0.55 ? 'rgba(196,120,96,.07)' : 'rgba(255,255,255,.10)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { anisotropy });

  lib.topi = makeCanvasTexture(256, (ctx, s) => {
    const rng = seededRandom(200);
    ctx.fillStyle = '#e8dfcf';
    ctx.fillRect(0, 0, s, s);
    const cols = ['#17110d', '#a5271f', '#2b2723', '#efe5d2', '#6a3d22'];
    for (let y = 0; y < s; y += 32) {
      for (let x = 0; x < s; x += 32) {
        ctx.fillStyle = cols[((x / 32) + (y / 32) + Math.floor(rng() * 2)) % cols.length];
        const w = 24;
        if ((x / 32 + y / 32) % 2 < 1) {
          ctx.fillRect(x + 4, y + 4, w, w);
          ctx.fillStyle = 'rgba(255,255,255,.25)';
          ctx.beginPath();
          ctx.moveTo(x + 16, y + 4);
          ctx.lineTo(x + 28, y + 16);
          ctx.lineTo(x + 16, y + 28);
          ctx.lineTo(x + 4, y + 16);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(x + 16, y + 4);
          ctx.lineTo(x + 28, y + 16);
          ctx.lineTo(x + 16, y + 28);
          ctx.lineTo(x + 4, y + 16);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }, { anisotropy });

  lib.coin = makeCanvasTexture(256, (ctx, s) => {
    const grad = ctx.createRadialGradient(s * 0.38, s * 0.32, 4, s / 2, s / 2, s / 2);
    grad.addColorStop(0, '#fff5b0');
    grad.addColorStop(0.35, '#ffd85d');
    grad.addColorStop(0.75, '#e8a323');
    grad.addColorStop(1, '#a8610e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#7b4509';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.43, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,184,.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s * 0.35, 0, Math.PI * 2);
    ctx.stroke();
    // Sun rays
    ctx.strokeStyle = 'rgba(126,72,6,.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(s / 2 + Math.cos(a) * s * 0.27, s / 2 + Math.sin(a) * s * 0.27);
      ctx.lineTo(s / 2 + Math.cos(a) * s * 0.33, s / 2 + Math.sin(a) * s * 0.33);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a4a06';
    ctx.font = 'bold 104px Georgia, "Noto Sans Devanagari", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ॐ', s / 2, s * 0.53);
    ctx.fillStyle = 'rgba(255,250,210,.42)';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('NPR', s / 2, s * 0.78);
  }, { anisotropy });

  lib.glow = makeRadialTexture(128, 'rgba(255,240,185,1)', 'rgba(255,180,70,0)', 0.2);
  lib.softGlow = makeRadialTexture(128, 'rgba(255,255,255,.9)', 'rgba(255,255,255,0)', 0.15);
  lib.sun = makeRadialTexture(256, 'rgba(255,252,230,1)', 'rgba(255,190,95,0)', 0.12);
  lib.snowParticle = makeRadialTexture(64, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)', 0.2);
  lib.firefly = makeRadialTexture(64, 'rgba(255,251,170,1)', 'rgba(210,255,90,0)', 0.2);
  lib.dust = makeRadialTexture(64, 'rgba(255,229,185,.8)', 'rgba(255,229,185,0)', 0.15);
  lib.fog = makeRadialTexture(256, 'rgba(230,240,245,.55)', 'rgba(230,240,245,0)', 0.2);

  lib.bark = makeCanvasTexture(256, (ctx, s) => {
    const rng = seededRandom(301);
    ctx.fillStyle = '#423629';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i += 1) {
      const x = rng() * s;
      ctx.strokeStyle = `rgba(${55 + rng() * 40},${42 + rng() * 30},${24 + rng() * 18},${0.2 + rng() * 0.5})`;
      ctx.lineWidth = 1 + rng() * 4;
      ctx.beginPath();
      ctx.moveTo(x, -5);
      for (let y = 0; y < s + 10; y += 12) ctx.lineTo(x + Math.sin(y * 0.06 + i) * 5, y);
      ctx.stroke();
    }
  }, { anisotropy });

  lib.leaf = makeCanvasTexture(128, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = '#3f6c2a';
    ctx.beginPath();
    ctx.ellipse(s / 2, s / 2, s * 0.28, s * 0.46, Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(157,200,90,.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s * 0.25, s * 0.75);
    ctx.lineTo(s * 0.78, s * 0.22);
    ctx.stroke();
  }, { anisotropy });

  return lib;
}

export function createMaterials(lib, modeId) {
  const std = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.02, ...opts });
  const mats = {};

  if (modeId === 'kathmandu') {
    mats.road = std({ map: lib.cobble, color: 0xb99b7c, roughness: 1 });
    mats.sidewalk = std({ map: lib.stone, color: 0xa89783 });
    mats.ground = std({ map: lib.dirt, color: 0x8b6d52 });
    mats.brick = [0x9e5b45, 0xaa694e, 0x8c513d, 0x7d4938].map((c) =>
      std({ map: lib.brick, color: c })
    );
    mats.wood = std({ map: lib.wood, color: 0x7a4c32 });
    mats.woodDark = std({ map: lib.wood, color: 0x3b2518 });
    mats.roof = std({ map: lib.roof, color: 0xa75c3a });
    mats.roofAlt = std({ map: lib.roof, color: 0x8c4a31 });
    mats.stone = std({ map: lib.stone, color: 0x9a8e7c });
    mats.stoneDark = std({ map: lib.stone, color: 0x695f54 });
    mats.gold = std({ color: 0xd9a436, metalness: 0.72, roughness: 0.28, emissive: 0x4d2a00, emissiveIntensity: 0.2 });
    mats.marigold = std({ color: 0xe88c20, emissive: 0x5a2400, emissiveIntensity: 0.2 });
    mats.white = std({ color: 0xe9e1cf });
    mats.windowLit = new THREE.MeshStandardMaterial({
      map: lib.windowLit,
      emissive: 0xffa947,
      emissiveMap: lib.windowLit,
      emissiveIntensity: 1.15,
      roughness: 0.7,
    });
    mats.windowDark = std({ map: lib.windowDark, color: 0xaab4b8, roughness: 0.7 });
    mats.flag = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
    mats.leaf = std({ map: lib.leaf, color: 0x597c35, side: THREE.DoubleSide });
  } else if (modeId === 'snow') {
    mats.road = std({ map: lib.snow, color: 0xd6e8ec, roughness: 0.95 });
    mats.sidewalk = std({ map: lib.snow, color: 0xbfd5db });
    mats.ground = std({ map: lib.snow, color: 0xaec7ce });
    mats.ice = new THREE.MeshStandardMaterial({
      map: lib.ice,
      color: 0xbce8f0,
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
    });
    mats.brick = [0x7b8287, 0x6d757c, 0x858b8c].map((c) =>
      std({ map: lib.stone, color: c })
    );
    mats.wood = std({ map: lib.wood, color: 0x6b5544 });
    mats.woodDark = std({ map: lib.wood, color: 0x3e3024 });
    mats.roof = std({ map: lib.stone, color: 0x5e5650 });
    mats.roofAlt = std({ map: lib.stone, color: 0x4b4744 });
    mats.stone = std({ map: lib.stone, color: 0x9a9c99 });
    mats.stoneDark = std({ map: lib.stone, color: 0x5f6668 });
    mats.snow = std({ color: 0xf2fbfd, roughness: 0.8 });
    mats.gold = std({ color: 0xd7aa4a, metalness: 0.72, roughness: 0.3 });
    mats.white = std({ color: 0xf2f6f4 });
    mats.windowLit = new THREE.MeshStandardMaterial({
      map: lib.windowLit,
      color: 0xffc778,
      emissive: 0xffb154,
      emissiveMap: lib.windowLit,
      emissiveIntensity: 1.3,
      roughness: 0.7,
    });
    mats.windowDark = std({ map: lib.windowDark, color: 0xa9c4ca });
    mats.flag = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
    mats.leaf = std({ color: 0x2d4f3b, roughness: 0.95 });
  } else {
    mats.road = std({ map: lib.dirt, color: 0x8f8a56 });
    mats.sidewalk = std({ map: lib.dirt, color: 0x6c7148 });
    mats.ground = std({ map: lib.dirt, color: 0x4c5a31 });
    mats.wood = std({ map: lib.wood, color: 0x644a2e });
    mats.woodDark = std({ map: lib.wood, color: 0x332417 });
    mats.thatch = std({ map: lib.thatch, color: 0xb29a54 });
    mats.brick = [0x6e765d, 0x59634d, 0x7c805f].map((c) =>
      std({ map: lib.stone, color: c })
    );
    mats.roof = std({ map: lib.thatch, color: 0x9b7f43 });
    mats.roofAlt = std({ map: lib.thatch, color: 0x796532 });
    mats.stone = std({ map: lib.stone, color: 0x74765f });
    mats.stoneDark = std({ map: lib.stone, color: 0x4e5440 });
    mats.bark = std({ map: lib.bark, color: 0x644e34 });
    mats.leaf = std({ color: 0x3e6b2b, roughness: 0.94 });
    mats.leafLight = std({ color: 0x5c8735, roughness: 0.94 });
    mats.moss = std({ color: 0x678b38, roughness: 1 });
    mats.pumpkin = std({ color: 0xe98a20, roughness: 0.6, emissive: 0x3a1500, emissiveIntensity: 0.25 });
    mats.pumpkinDark = std({ color: 0xa95410, roughness: 0.7 });
    mats.vine = std({ color: 0x456a2a, roughness: 0.95 });
    mats.gold = std({ color: 0xd7a747, metalness: 0.65, roughness: 0.35, emissive: 0x4c2b00, emissiveIntensity: 0.25 });
    mats.white = std({ color: 0xcfc8ab });
    mats.windowLit = new THREE.MeshStandardMaterial({
      map: lib.windowLit,
      color: 0xffbb6c,
      emissive: 0xffb04f,
      emissiveMap: lib.windowLit,
      emissiveIntensity: 1.25,
      roughness: 0.7,
    });
    mats.windowDark = std({ map: lib.windowDark, color: 0x9eb8a2 });
    mats.flag = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
    mats.flower = std({ color: 0xe8d46e, emissive: 0x554a0c, emissiveIntensity: 0.35 });
  }

  mats.coin = new THREE.MeshStandardMaterial({
    map: lib.coin,
    metalness: 0.62,
    roughness: 0.28,
    emissive: 0x8a5200,
    emissiveIntensity: 0.35,
  });
  mats.coinSide = std({ color: 0xb97914, metalness: 0.7, roughness: 0.3 });
  mats.warn = new THREE.MeshBasicMaterial({
    color: 0xff5c3d,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.warnSafe = new THREE.MeshBasicMaterial({
    color: 0x8ef2b7,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.shadow = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  mats.orbShell = new THREE.MeshStandardMaterial({
    color: 0xffe7a1,
    metalness: 0.25,
    roughness: 0.2,
    emissive: 0xffb42e,
    emissiveIntensity: 0.8,
    transparent: true,
    opacity: 0.85,
  });
  mats.aura = new THREE.MeshBasicMaterial({
    color: 0xffd15c,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return mats;
}
