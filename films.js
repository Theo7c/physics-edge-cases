'use strict';

(function () {
  const TAU = Math.PI * 2;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FONT_SANS = 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  const C = {
    bgTop: '#0b1424',
    bgBot: '#0f1c32',
    panel: '#101c30',
    panelLine: 'rgba(130, 165, 212, 0.22)',
    grid: 'rgba(92, 126, 173, 0.24)',
    axis: 'rgba(169, 187, 212, 0.55)',
    ink: '#eef4ff',
    muted: '#9fb4d1',
    cyan: '#5fe3e1',
    cyanSoft: 'rgba(95, 227, 225, 0.18)',
    gold: '#ffc46d',
    goldSoft: 'rgba(255, 196, 109, 0.18)',
    coral: '#ff7f96',
    coralSoft: 'rgba(255, 127, 150, 0.22)',
    violet: '#a89bff',
    violetSoft: 'rgba(168, 155, 255, 0.20)',
    slate: '#6e83a3'
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smooth(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec + 0.001));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ':' + String(r).padStart(2, '0');
  }

  function fmtNum(v, d) {
    return Number(v).toFixed(d === undefined ? 2 : d);
  }

  function isLowPower() {
    return window.innerWidth < 680 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawStageBackground(ctx, w, h, tagText, phaseLabel) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, C.bgTop);
    bg.addColorStop(1, C.bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle film vignette / glow
    const vig = ctx.createRadialGradient(w * 0.42, h * 0.46, Math.min(w, h) * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(95, 227, 225, 0.04)');
    vig.addColorStop(1, 'rgba(3, 8, 18, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Faint drafting border ticks
    const m = w < 560 ? 10 : 14;
    ctx.strokeStyle = 'rgba(130, 165, 212, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m, m + 10); ctx.lineTo(m, m); ctx.lineTo(m + 10, m);
    ctx.moveTo(w - m - 10, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + 10);
    ctx.moveTo(m, h - m - 10); ctx.lineTo(m, h - m); ctx.lineTo(m + 10, h - m);
    ctx.moveTo(w - m - 10, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - 10);
    ctx.stroke();

    // Top scope tag pill
    const fontSize = w < 560 ? 9.5 : 10.5;
    ctx.font = '600 ' + fontSize + 'px ' + FONT_MONO;
    ctx.textBaseline = 'middle';
    const maxTagW = w - (phaseLabel && w >= 560 ? 170 : 32);
    let drawTag = tagText;
    if (ctx.measureText(drawTag).width > maxTagW - 14) {
      while (drawTag.length > 10 && ctx.measureText(drawTag + '…').width > maxTagW - 14) {
        drawTag = drawTag.slice(0, -1);
      }
      drawTag += '…';
    }
    const tw = ctx.measureText(drawTag).width + 14;
    const py = w < 560 ? 12 : 16;
    const px = w < 560 ? 14 : 20;
    roundRectPath(ctx, px, py, tw, 20, 5);
    ctx.fillStyle = 'rgba(16, 28, 48, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 196, 109, 0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.textAlign = 'left';
    ctx.fillText(drawTag, px + 7, py + 10.5);

    if (phaseLabel && w >= 560) {
      ctx.font = '500 11px ' + FONT_MONO;
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'right';
      ctx.fillText(phaseLabel, w - 20, py + 10.5);
    }
  }

  function drawBadgeText(ctx, x, y, text, color, align) {
    ctx.font = '600 11px ' + FONT_SANS;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || C.ink;
    ctx.fillText(text, x, y);
  }

  function projectIso(x, y, z, cx, cy, scale, pitch) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    return {
      x: cx + x * scale,
      y: cy + (y * cp - z * sp) * scale,
      d: y * sp + z * cp
    };
  }

  // Deterministic pseudo-random stars for serene deep background
  const STAR_SEEDS = Array.from({ length: 48 }, (_, i) => ({
    x: ((i * 73.137 + 19.7) % 100) / 100,
    y: ((i * 41.913 + 7.3) % 100) / 100,
    r: 0.6 + ((i * 17) % 10) * 0.12,
    a: 0.12 + ((i * 29) % 10) * 0.032
  }));

  function drawStars(ctx, w, h, drift) {
    for (let i = 0; i < STAR_SEEDS.length; i++) {
      const s = STAR_SEEDS[i];
      const sx = ((s.x + drift * 0.008 * (i % 3 + 1)) % 1) * w;
      const sy = s.y * h;
      ctx.fillStyle = 'rgba(220, 234, 255, ' + s.a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, TAU);
      ctx.fill();
    }
  }

  // =========================================================================
  // Scene 1: Fluid cascade (18s, schematic shrinking vortex & finite energy)
  // =========================================================================
  function createFluidScene() {
    const duration = 18;
    const chapters = [
      { u: 0, label: '0:00 Smooth start', caption: 'A smooth, localised swirling region begins at unit width (ℓ = 1.000) and unit amplitude (1.00×).' },
      { u: 0.24, label: '0:04 Self-focusing', caption: 'The illustrative core contracts as ℓ = √(1 − t), concentrating swirling filaments inward.' },
      { u: 0.56, label: '0:10 Rising peak', caption: 'As core width drops below half, peak amplitude (1/ℓ) climbs sharply while local energy ∝ ℓ³·(1/ℓ)² shrinks.' },
      { u: 0.84, label: '0:15 Singular limit', caption: 'Limit t → 1: ℓ → 0, amplitude 1/ℓ → ∞, yet schematic local energy stays finite and vanishes. Not a Navier–Stokes solution.' }
    ];

    function timeFromProgress(u) {
      // Hold final readable state smoothly from u=0.92..1.0
      if (u <= 0.92) {
        const x = u / 0.92;
        return 0.99 * (0.28 * x + 0.72 * smooth(x));
      }
      return 0.99;
    }

    function render(ctx, w, h, u, _mode, lowPower) {
      const compact = w < 560;
      const t = clamp(timeFromProgress(u), 0, 0.99);
      const ell = Math.sqrt(1 - t);
      const amp = 1 / ell;
      const vol = ell * ell * ell;
      const intensity = amp * amp;
      const swirlAngle = u * 16.5 + t * 5.2;

      drawStageBackground(
        ctx,
        w,
        h,
        'SCHEMATIC MODEL · NOT A NAVIER–STOKES SOLVER',
        't = ' + fmtNum(t, 2) + '  |  ℓ = ' + fmtNum(ell, 3)
      );

      // Regions
      const left = compact
        ? { x: 14, y: 38, w: w - 28, h: (h - 52) * 0.56 }
        : { x: 20, y: 46, w: w * 0.53, h: h - 78 };
      const right = compact
        ? { x: 18, y: left.y + left.h + 18, w: w - 36, h: h - (left.y + left.h + 36) }
        : { x: left.x + left.w + 24, y: 54, w: w - (left.x + left.w + 48), h: h - 98 };

      // 3D floor grid beneath vortex
      const vcx = left.x + left.w * 0.5;
      const vcy = left.y + left.h * 0.57;
      const unitScale = Math.min(left.w, left.h) * (compact ? 0.36 : 0.39);
      const pitch = 0.56;

      ctx.save();
      ctx.strokeStyle = 'rgba(92, 126, 173, 0.22)';
      ctx.lineWidth = 1;
      const gSteps = 4;
      for (let i = -gSteps; i <= gSteps; i++) {
        const g = i / gSteps * 1.15;
        const a1 = projectIso(-1.15, g, -0.58, vcx, vcy, unitScale, pitch);
        const a2 = projectIso(1.15, g, -0.58, vcx, vcy, unitScale, pitch);
        ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();

        const b1 = projectIso(g, -1.15, -0.58, vcx, vcy, unitScale, pitch);
        const b2 = projectIso(g, 1.15, -0.58, vcx, vcy, unitScale, pitch);
        ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
      }
      ctx.restore();

      // Vertical spine showing amplitude peak rising inside the core
      const spineBase = projectIso(0, 0, -0.58, vcx, vcy, unitScale, pitch);
      const peakH = lerp(-0.35, 1.05, clamp((amp - 1) / 8.5, 0, 1));
      const spineTop = projectIso(0, 0, peakH, vcx, vcy, unitScale, pitch);

      // Soft coral intensity halo at vortex centre
      const coreGlowR = Math.max(14, (36 + 56 * t) * Math.min(1, unitScale / 120));
      const glow = ctx.createRadialGradient(spineBase.x, vcy - 18, 2, spineBase.x, vcy - 18, coreGlowR * 1.4);
      glow.addColorStop(0, 'rgba(255, 127, 150, ' + (0.28 + 0.52 * t).toFixed(3) + ')');
      glow.addColorStop(0.5, 'rgba(255, 196, 109, ' + (0.10 + 0.16 * t).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255, 127, 150, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(spineBase.x, vcy - 18, coreGlowR * 1.4, 0, TAU);
      ctx.fill();

      // Swirling stacked 3D vortex layers (funnel contracting around spine)
      const layerCount = lowPower ? 7 : 11;
      const segs = lowPower ? 44 : 72;
      for (let k = 0; k < layerCount; k++) {
        const frac = k / (layerCount - 1); // 0 bottom .. 1 top
        const z = lerp(-0.52, lerp(0.45, 0.85, t), frac);
        const waist = 0.72 + 0.35 * Math.pow(Math.abs(frac - 0.5) * 2, 1.3);
        const r = Math.max(0.08, 1.02 * ell * waist);
        const wavePhase = swirlAngle * (1.1 + (1 - ell) * 1.4) + frac * 3.8;
        ctx.beginPath();
        for (let j = 0; j <= segs; j++) {
          const a = (j / segs) * TAU;
          const mod = 1 + 0.065 * Math.sin(a * 4 + wavePhase) + 0.03 * Math.cos(a * 3 - wavePhase * 0.7);
          const p = projectIso(r * mod * Math.cos(a), r * mod * Math.sin(a), z, vcx, vcy, unitScale, pitch);
          if (j === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        const isGold = k % 3 === 1;
        ctx.strokeStyle = isGold
          ? 'rgba(255, 196, 109, ' + (0.28 + 0.45 * frac + 0.14 * t).toFixed(3) + ')'
          : 'rgba(95, 227, 225, ' + (0.25 + 0.52 * frac + 0.12 * t).toFixed(3) + ')';
        ctx.lineWidth = (compact ? 1.2 : 1.55) + t * 0.9;
        ctx.stroke();
      }

      // Helical inflow tracers (velocity streaks spiralling inward)
      const tracerCount = lowPower ? 12 : 24;
      for (let i = 0; i < tracerCount; i++) {
        const seed = i / tracerCount;
        const a0 = seed * TAU + swirlAngle * (0.95 + (i % 3) * 0.2);
        const r0 = Math.max(0.09, ell * (0.3 + 0.78 * ((seed * 3.17) % 1)));
        const z0 = -0.45 + ((seed * 5.71 + u * 0.7) % 1) * 1.05;
        const a1 = a0 - (0.35 + 0.45 * t);
        const r1 = r0 * 1.12;
        const p0 = projectIso(r0 * Math.cos(a0), r0 * Math.sin(a0), z0, vcx, vcy, unitScale, pitch);
        const p1 = projectIso(r1 * Math.cos(a1), r1 * Math.sin(a1), z0 - 0.04, vcx, vcy, unitScale, pitch);
        ctx.strokeStyle = i % 4 === 0 ? 'rgba(255, 127, 150, 0.75)' : 'rgba(233, 241, 255, 0.58)';
        ctx.lineWidth = i % 4 === 0 ? 1.8 : 1.15;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p0.x, p0.y); ctx.stroke();
      }

      // Central amplitude spike line + dot
      const sg = ctx.createLinearGradient(spineBase.x, spineBase.y, spineTop.x, spineTop.y);
      sg.addColorStop(0, 'rgba(255, 127, 150, 0.35)');
      sg.addColorStop(1, C.gold);
      ctx.strokeStyle = sg;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(spineBase.x, spineBase.y); ctx.lineTo(spineTop.x, spineTop.y); ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.beginPath(); ctx.arc(spineTop.x, spineTop.y, 4, 0, TAU); ctx.fill();
      ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke();

      // Core width caliper bar on front of floor
      const calL = projectIso(-Math.max(0.08, ell), 0, -0.58, vcx, vcy, unitScale, pitch);
      const calR = projectIso(Math.max(0.08, ell), 0, -0.58, vcx, vcy, unitScale, pitch);
      const calY = Math.min(left.y + left.h - 14, calL.y + 18);
      ctx.strokeStyle = C.cyan;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(calL.x, calY - 4); ctx.lineTo(calL.x, calY + 4);
      ctx.moveTo(calL.x, calY); ctx.lineTo(calR.x, calY);
      ctx.moveTo(calR.x, calY - 4); ctx.lineTo(calR.x, calY + 4);
      ctx.stroke();
      ctx.font = '600 ' + (compact ? 10 : 11) + 'px ' + FONT_MONO;
      ctx.fillStyle = C.cyan;
      ctx.textAlign = 'center';
      ctx.fillText('width ℓ = ' + fmtNum(ell, 3), vcx, calY + 13);

      // Right / bottom panel: Scaling plot + finite energy balance bars
      const shortDesk = !compact && h < 410;
      const plotH = compact ? Math.max(66, right.h * 0.40) : right.h * (shortDesk ? 0.50 : 0.56);
      const px = right.x + (compact ? 22 : 16);
      const py = right.y + (compact ? 20 : 30);
      const pw = right.w - (compact ? 30 : 28);
      const ph = Math.max(62, plotH);

      ctx.font = '600 ' + (compact ? 11 : 12.5) + 'px ' + FONT_SANS;
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'left';
      ctx.fillText('Normalised scaling vs time', px, py - (compact ? 22 : 24));

      // Legend cleanly above plot area (never crossed by cyan curve)
      ctx.font = '600 ' + (compact ? 9 : 10.5) + 'px ' + FONT_MONO;
      ctx.textAlign = 'left';
      ctx.fillStyle = C.gold;
      ctx.fillText('Peak 1/ℓ = ' + fmtNum(amp, 2) + '×', px, py - 9);
      ctx.textAlign = 'right';
      ctx.fillStyle = C.cyan;
      ctx.fillText('Width & energy ∝ ℓ = ' + fmtNum(ell, 3), px + pw, py - 9);

      // Axes & grid
      ctx.strokeStyle = C.grid;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      for (let i = 1; i <= 3; i++) {
        const gy = py + (ph * i) / 4;
        ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = C.axis;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();

      // Plot full faint reference curves + bright drawn prefix to current t
      function drawCurve(evalY, color) {
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const s = (i / 80) * 0.99;
          const x = px + s * pw;
          const y = py + ph * (1 - clamp(evalY(s), 0, 1));
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        const steps = Math.max(2, Math.round(t * 80));
        for (let i = 0; i <= steps; i++) {
          const s = (i / steps) * t;
          const x = px + s * pw;
          const y = py + ph * (1 - clamp(evalY(s), 0, 1));
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      drawCurve(s => Math.sqrt(1 - s), C.cyan);
      drawCurve(s => (1 / Math.sqrt(1 - s) - 1) / 9, C.gold);

      // Cursor
      const cxCur = px + t * pw;
      ctx.strokeStyle = 'rgba(238, 244, 255, 0.5)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cxCur, py); ctx.lineTo(cxCur, py + ph); ctx.stroke();
      ctx.setLineDash([]);

      const yEll = py + ph * (1 - ell);
      const yAmp = py + ph * (1 - clamp((amp - 1) / 9, 0, 1));
      ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(cxCur, yEll, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(cxCur, yAmp, 4.5, 0, TAU); ctx.fill();

      ctx.font = '500 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_MONO;
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'left'; ctx.fillText('0', px, py + ph + 13);
      ctx.textAlign = 'right'; ctx.fillText('t → 1', px + pw, py + ph + 13);

      // Finite energy balance gauge bars
      const by = py + ph + (compact ? 24 : (shortDesk ? 22 : 34));
      const bh = compact ? 6.5 : (shortDesk ? 7 : 9);
      const bars = [
        { label: 'Volume ℓ³', val: vol, text: fmtNum(vol, 3), color: C.cyan },
        { label: 'Velocity² (1/ℓ)²', val: clamp(intensity / 100, 0, 1), text: fmtNum(intensity, 1) + '×', color: C.gold },
        { label: 'Local energy ℓ³·(1/ℓ)²', val: ell, text: fmtNum(ell, 3) + ' (finite)', color: C.coral }
      ];
      const rowGap = compact ? 21 : (shortDesk ? 22 : 28);
      bars.forEach((b, idx) => {
        const y = by + idx * rowGap;
        if (y + 12 > h - 10) return;
        ctx.font = '500 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_SANS;
        ctx.fillStyle = C.muted; ctx.textAlign = 'left';
        ctx.fillText(b.label, px, y);
        ctx.font = '600 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_MONO;
        ctx.fillStyle = b.color; ctx.textAlign = 'right';
        ctx.fillText(b.text, px + pw, y);

        roundRectPath(ctx, px, y + 7, pw, bh, bh / 2);
        ctx.fillStyle = 'rgba(60, 80, 109, 0.35)'; ctx.fill();
        const fw = Math.max(4, pw * clamp(b.val, 0, 1));
        roundRectPath(ctx, px, y + 7, fw, bh, bh / 2);
        ctx.fillStyle = b.color; ctx.fill();
      });

      // Final-state summary ribbon
      if (u >= 0.88) {
        const sw = Math.min(w - 36, compact ? w - 28 : 420);
        const sx = compact ? 14 : left.x;
        const sy = h - (compact ? 26 : 30);
        roundRectPath(ctx, sx, sy, sw, 20, 6);
        ctx.fillStyle = 'rgba(16, 28, 48, 0.92)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(95, 227, 225, 0.45)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.font = '600 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_MONO;
        ctx.fillStyle = C.ink; ctx.textAlign = 'center';
        ctx.fillText('LIMIT: ℓ → 0  ·  1/ℓ → ∞  ·  local energy stays finite', sx + sw / 2, sy + 10.5);
      }
    }

    return { id: 'fluid', duration, chapters, modes: null, render };
  }

  // =========================================================================
  // Scene 2: Newtonian escape (20s, distinct 6+ vs 5+ vs linear curves)
  // =========================================================================
  function createGravityScene() {
    const duration = 20;
    const chapters = [
      { u: 0, label: '0:00 Initial cluster', caption: 'Illustrative bodies begin near unit scale (R = 1×). These are schematic curves, not integrated Newtonian orbits.' },
      { u: 0.25, label: '0:05 Encounters', caption: 'Repeated exchanges stand in conceptually for how escape can accelerate despite gravity weakening with distance.' },
      { u: 0.55, label: '0:11 Runaway zoom-out', caption: 'The camera pulls back on a logarithmic scale (1× → 100×) as the finite-time curve races toward the t = 1 asymptote.' },
      { u: 0.82, label: '0:16 Thresholds', caption: 'Claimed Family 391 thresholds: ≤5 bodies almost all global · 5+ superlinear · 6+ finite-time noncollision escape.' }
    ];
    const modes = [
      { value: 'compare', label: 'Compare all 3 curves' },
      { value: 'finite', label: '6+ bodies: finite-time' },
      { value: 'super', label: '5+ bodies: superlinear' },
      { value: 'linear', label: 'Linear contrast (global)' }
    ];

    function Rfn(type, t) {
      if (type === 'finite') return 1 / (1 - clamp(t, 0, 0.99));
      if (type === 'super') return 1 + Math.pow(10 * t, 2);
      return 1 + 10 * t;
    }

    function render(ctx, w, h, u, mode, lowPower) {
      const compact = w < 560;
      const t = u <= 0.90 ? (u / 0.90) * 0.992 : 0.992;
      const Rfin = Rfn('finite', t);
      const Rsup = Rfn('super', t);
      const Rlin = Rfn('linear', t);
      const activeR = mode === 'super' ? Rsup : mode === 'linear' ? Rlin : mode === 'finite' ? Rfin : Math.max(Rfin, Rsup, Rlin);
      // Camera scale smoothly pulls back so all active curves stay comfortably inside the arena
      const viewMaxR = Math.max(10, Math.min(180, activeR * 1.25));
      const logMax = Math.log10(viewMaxR);

      drawStageBackground(
        ctx,
        w,
        h,
        'SCHEMATIC CURVES · NOT INTEGRATED N-BODY ORBITS',
        mode === 'compare' ? 'Compare 3 regimes' : mode + '  |  R ≈ ' + fmtNum(activeR, 1) + '×'
      );

      const left = compact
        ? { x: 14, y: 38, w: w - 28, h: (h - 52) * 0.54 }
        : { x: 20, y: 46, w: w * 0.52, h: h - 78 };
      const right = compact
        ? { x: 18, y: left.y + left.h + 18, w: w - 36, h: h - (left.y + left.h + 36) }
        : { x: left.x + left.w + 24, y: 54, w: w - (left.x + left.w + 48), h: h - 98 };

      const cx = left.x + left.w * 0.5;
      const cy = left.y + left.h * 0.52;
      const maxPix = Math.min(left.w, left.h) * (compact ? 0.44 : 0.45);
      const radToPix = r => (Math.log10(Math.max(1, r)) / Math.max(0.35, logMax)) * maxPix;

      // Dynamic zooming distance rings (1×, 5×, 10×, 50×, 100×)
      const ringMarks = [1, 5, 10, 50, 100];
      ctx.save();
      ringMarks.forEach(rm => {
        const rp = rm === 1 ? 14 : Math.max(14, radToPix(rm));
        if (rp > maxPix * 1.08) return;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rp, rp * 0.62, 0, 0, TAU);
        ctx.strokeStyle = rm === 10 || rm === 100 ? 'rgba(130, 165, 212, 0.34)' : 'rgba(92, 126, 173, 0.19)';
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '500 ' + (compact ? 8.5 : 9.5) + 'px ' + FONT_MONO;
        ctx.fillStyle = C.muted;
        ctx.textAlign = 'left';
        ctx.fillText(rm + '×', cx + rp * 0.72, cy - rp * 0.44);
      });

      // Encounter ripple pulse near origin during early cluster phase
      const pulse = (Math.sin(u * 18) * 0.5 + 0.5);
      if (t < 0.75) {
        const pr = 10 + pulse * 26;
        ctx.beginPath();
        ctx.ellipse(cx, cy, pr, pr * 0.62, 0, 0, TAU);
        ctx.strokeStyle = 'rgba(255, 196, 109, ' + (0.35 * (1 - t / 0.75) * (1 - pulse * 0.6)).toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Draw schematic escaping body groups with comet trails
      function drawGroup(type, count, color, phaseOffset) {
        const show = mode === 'compare' || mode === type;
        const alpha = show ? 1 : 0.13;
        const trailSegs = lowPower ? 8 : 14;
        for (let i = 0; i < count; i++) {
          const baseA = (i / count) * TAU + phaseOffset;
          const jitter = 0.88 + 0.14 * Math.sin(i * 3.7 + 1.1);
          ctx.beginPath();
          for (let s = trailSegs; s >= 0; s--) {
            const ts = Math.max(0, t - s * 0.018);
            const rNorm = Rfn(type, ts) * jitter;
            const rp = Math.min(maxPix * 1.05, Math.max(12, radToPix(rNorm) + 12));
            const ang = baseA + ts * (type === 'finite' ? 1.8 : type === 'super' ? 1.1 : 0.6);
            const x = cx + rp * Math.cos(ang);
            const y = cy + rp * 0.62 * Math.sin(ang);
            if (s === trailSegs) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = color;
          ctx.globalAlpha = alpha * 0.45;
          ctx.lineWidth = show ? 2 : 1.1;
          ctx.stroke();

          const rNow = Rfn(type, t) * jitter;
          const rpNow = Math.min(maxPix * 1.05, Math.max(12, radToPix(rNow) + 12));
          const angNow = baseA + t * (type === 'finite' ? 1.8 : type === 'super' ? 1.1 : 0.6);
          const bx = cx + rpNow * Math.cos(angNow);
          const by = cy + rpNow * 0.62 * Math.sin(angNow);

          ctx.globalAlpha = alpha;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(bx, by, show ? (compact ? 4.5 : 5.6) : 3, 0, TAU);
          ctx.fill();
          if (show) {
            ctx.beginPath();
            ctx.arc(bx, by, compact ? 8 : 10, 0, TAU);
            ctx.globalAlpha = 0.18;
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      drawGroup('linear', 3, C.cyan, 0.25);
      drawGroup('super', 5, C.violet, 0.72);
      drawGroup('finite', 6, C.gold, 1.15);

      // Center marker
      ctx.fillStyle = C.muted;
      ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, TAU); ctx.fill();
      ctx.restore();

      // Zoom readout in corner of arena
      ctx.font = '600 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_MONO;
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'center';
      ctx.fillText('Log-scale view: outer ring ≈ ' + Math.round(viewMaxR) + '×', cx, left.y + left.h - 4);

      // Right / bottom timeline plot
      const shortDesk = !compact && h < 410;
      const px = right.x + (compact ? 26 : 16);
      const py = right.y + (compact ? 10 : 20);
      const pw = right.w - (compact ? 36 : 28);
      const ph = compact ? Math.max(70, right.h - 56) : (shortDesk ? Math.max(105, right.h - 62) : Math.max(120, right.h - 68));

      ctx.font = '600 ' + (compact ? 11 : 12.5) + 'px ' + FONT_SANS;
      ctx.fillStyle = C.ink; ctx.textAlign = 'left';
      ctx.fillText('Illustrative separation R(t) (log scale)', px, py - 10);

      // Horizontal log ticks
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.setLineDash([4, 5]);
      [1, 10, 100].forEach(val => {
        const ly = py + ph * (1 - Math.log10(val) / 2);
        ctx.beginPath(); ctx.moveTo(px, ly); ctx.lineTo(px + pw, ly); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '500 9.5px ' + FONT_MONO;
        ctx.fillStyle = C.muted; ctx.textAlign = 'right';
        ctx.fillText(val + '×', px - 4, ly + 3);
        ctx.setLineDash([4, 5]);
      });
      ctx.setLineDash([]);

      // Vertical t=1 asymptote line for finite-time curve
      ctx.strokeStyle = 'rgba(255, 196, 109, 0.45)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(px + pw, py); ctx.lineTo(px + pw, py + ph); ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = C.axis; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();

      function drawPlot(type, color) {
        const active = mode === 'compare' || mode === type;
        const mapY = val => py + ph * (1 - clamp(Math.log10(Math.max(1, val)) / 2, 0, 1));
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const s = (i / 80) * 0.99;
          const x = px + s * pw;
          const y = mapY(Rfn(type, s));
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = active ? 0.22 : 0.08;
        ctx.lineWidth = 2; ctx.stroke();

        ctx.beginPath();
        const steps = Math.max(2, Math.round(t * 80));
        for (let i = 0; i <= steps; i++) {
          const s = (i / steps) * t;
          const x = px + s * pw;
          const y = mapY(Rfn(type, s));
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.globalAlpha = active ? 1 : 0.16;
        ctx.lineWidth = active ? 2.6 : 1.5;
        ctx.stroke();

        const dx = px + t * pw;
        const dy = mapY(Rfn(type, t));
        if (active) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(dx, dy, 4.5, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      drawPlot('linear', C.cyan);
      drawPlot('super', C.violet);
      drawPlot('finite', C.gold);

      // Moving timeline cursor
      const tx = px + t * pw;
      ctx.strokeStyle = 'rgba(238, 244, 255, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(tx, py); ctx.lineTo(tx, py + ph); ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '500 9.5px ' + FONT_MONO;
      ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.fillText('0', px, py + ph + 13);
      ctx.fillStyle = C.gold; ctx.textAlign = 'right'; ctx.fillText('t → 1 (finite)', px + pw, py + ph + 13);

      // Legend / live readouts
      const ly0 = py + ph + (compact ? 25 : (shortDesk ? 24 : 30));
      const rows = [
        { c: C.gold, label: '6+ finite-time: 1/(1−t)', v: fmtNum(Rfin, 1) + '×' },
        { c: C.violet, label: '5+ superlinear: 1+(10t)²', v: fmtNum(Rsup, 1) + '×' },
        { c: C.cyan, label: 'Linear contrast: 1+10t', v: fmtNum(Rlin, 1) + '×' }
      ];
      rows.forEach((row, i) => {
        const y = ly0 + i * (compact ? 14 : (shortDesk ? 15 : 18));
        if (y > h - 8) return;
        ctx.fillStyle = row.c; ctx.beginPath(); ctx.arc(px + 4, y - 3, 3.2, 0, TAU); ctx.fill();
        ctx.font = '500 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_SANS;
        ctx.fillStyle = C.muted; ctx.textAlign = 'left';
        ctx.fillText(row.label, px + 12, y);
        ctx.font = '600 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_MONO;
        ctx.fillStyle = row.c; ctx.textAlign = 'right';
        ctx.fillText(row.v, px + pw, y);
      });
    }

    return { id: 'gravity', duration, chapters, modes, render };
  }

  // =========================================================================
  // Scene 3: Cosmic censorship (20s, conceptual spacetime & branching futures)
  // =========================================================================
  function createCosmicScene() {
    const duration = 20;
    const chapters = [
      { u: 0, label: '0:00 Classical hidden', caption: 'Classical picture: high curvature forms behind a horizon that traps outgoing light from distant observers.' },
      { u: 0.30, label: '0:06 Horizon fails', caption: 'Conceptual weak-censorship failure: the protective horizon dissolves in this schematic view.' },
      { u: 0.56, label: '0:11 Signals escape', caption: 'Outgoing light rays travel across the warped sheet and reach the distant observer worldline.' },
      { u: 0.78, label: '0:16 Branching futures', caption: 'Strong censorship (determinism): beyond the Cauchy horizon, two inequivalent extensions (A & B) share the same initial data.' }
    ];
    const modes = [
      { value: 'story', label: 'Full sequence' },
      { value: 'hidden', label: 'Classical hidden' },
      { value: 'visible', label: 'Visible singularity' },
      { value: 'branching', label: 'Branching futures' }
    ];

    function render(ctx, w, h, u, mode, lowPower) {
      const compact = w < 560;
      // Determine visual weights from mode or story timeline
      let hideW = 0, visW = 0, branchW = 0;
      if (mode === 'hidden') {
        hideW = 1; visW = 0; branchW = 0;
      } else if (mode === 'visible') {
        hideW = 0; visW = 1; branchW = 0.15;
      } else if (mode === 'branching') {
        hideW = 0; visW = 0.65; branchW = 1;
      } else {
        hideW = 1 - smooth((u - 0.25) / 0.18);
        visW = smooth((u - 0.30) / 0.18);
        branchW = smooth((u - 0.62) / 0.22);
      }

      const phaseTag = mode === 'story'
        ? (u < 0.30 ? 'Weak: hidden' : u < 0.62 ? 'Weak: visible' : 'Strong: branching')
        : mode;

      drawStageBackground(
        ctx,
        w,
        h,
        'CONCEPTUAL SPACETIME · NOT A SIMULATED VACUUM METRIC',
        phaseTag
      );
      drawStars(ctx, w, h, u);

      const left = compact
        ? { x: 14, y: 38, w: w - 28, h: (h - 52) * 0.54 }
        : { x: 18, y: 46, w: w * 0.53, h: h - 78 };
      const right = compact
        ? { x: 16, y: left.y + left.h + 16, w: w - 32, h: h - (left.y + left.h + 30) }
        : { x: left.x + left.w + 18, y: 46, w: w - (left.x + left.w + 36), h: h - 78 };

      // LEFT: Conceptual 3D warped spacetime sheet + horizon + light rays
      const lcx = left.x + left.w * 0.44;
      const lcy = left.y + left.h * 0.62;
      const lScale = Math.min(left.w, left.h) * (compact ? 0.36 : 0.41);
      const pitch = 0.58;

      ctx.font = '600 ' + (compact ? 10.5 : 12) + 'px ' + FONT_SANS;
      ctx.fillStyle = C.ink; ctx.textAlign = 'left';
      ctx.fillText('Weak censorship · visibility', left.x + 8, left.y + 10);

      // Warped gravity well grid
      const gridN = lowPower ? 8 : 11;
      for (let iy = 0; iy < gridN; iy++) {
        ctx.beginPath();
        const vy = (iy / (gridN - 1)) * 2 - 1;
        for (let ix = 0; ix <= 20; ix++) {
          const vx = (ix / 20) * 2.2 - 0.9;
          const dist = Math.hypot(vx, vy);
          const z = -0.78 * Math.exp(-dist * dist * 3.1) - 0.14;
          const p = projectIso(vx, vy, z, lcx, lcy, lScale, pitch);
          if (ix === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = 'rgba(92, 126, 173, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      for (let ix = 0; ix < gridN; ix++) {
        ctx.beginPath();
        const vx = (ix / (gridN - 1)) * 2.2 - 0.9;
        for (let iy = 0; iy <= 20; iy++) {
          const vy = (iy / 20) * 2 - 1;
          const dist = Math.hypot(vx, vy);
          const z = -0.78 * Math.exp(-dist * dist * 3.1) - 0.14;
          const p = projectIso(vx, vy, z, lcx, lcy, lScale, pitch);
          if (iy === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = 'rgba(92, 126, 173, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // High curvature core column
      const coreP = projectIso(0, 0, 0.02, lcx, lcy, lScale, pitch);
      const coreTop = projectIso(0, 0, 0.62, lcx, lcy, lScale, pitch);
      const cGlow = ctx.createRadialGradient(coreP.x, coreP.y - 10, 2, coreP.x, coreP.y - 10, 44);
      cGlow.addColorStop(0, 'rgba(255, 127, 150, 0.85)');
      cGlow.addColorStop(0.5, 'rgba(255, 127, 150, 0.24)');
      cGlow.addColorStop(1, 'rgba(255, 127, 150, 0)');
      ctx.fillStyle = cGlow;
      ctx.beginPath(); ctx.arc(coreP.x, coreP.y - 10, 44, 0, TAU); ctx.fill();

      ctx.strokeStyle = C.coral;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(coreP.x, coreP.y); ctx.lineTo(coreTop.x, coreTop.y); ctx.stroke();
      ctx.font = '600 ' + (compact ? 9 : 10) + 'px ' + FONT_MONO;
      ctx.fillStyle = C.coral; ctx.textAlign = 'center';
      ctx.fillText('high curvature', coreTop.x, coreTop.y - 12);

      // Event horizon cylinder (solid/present when hideW > 0, dissolving as hideW -> 0)
      if (hideW > 0.02) {
        const hR = 0.50;
        const hRings = 4;
        ctx.save();
        ctx.globalAlpha = hideW;
        for (let i = 0; i <= hRings; i++) {
          const z = -0.35 + (i / hRings) * 1.05;
          ctx.beginPath();
          for (let j = 0; j <= 40; j++) {
            const a = (j / 40) * TAU;
            const p = projectIso(hR * Math.cos(a), hR * Math.sin(a), z, lcx, lcy, lScale, pitch);
            if (j === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = C.gold;
          ctx.setLineDash(hideW < 0.7 ? [6, 6] : []);
          ctx.lineWidth = i === hRings || i === 0 ? 2 : 1.1;
          ctx.stroke();
        }
        ctx.setLineDash([]);
        const hLabel = projectIso(0.55, 0, 0.55, lcx, lcy, lScale, pitch);
        ctx.fillStyle = C.gold; ctx.textAlign = 'left';
        ctx.font = '600 9.5px ' + FONT_MONO;
        ctx.fillText('horizon', hLabel.x + 4, hLabel.y);

        // Trapped ray bending inward
        const trP = (u * 3) % 1;
        const trEnd = 0.2 + 0.75 * trP;
        ctx.strokeStyle = C.coral;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const f = (s / 18) * trEnd;
          const p = projectIso(0.14 + 0.26 * Math.sin(f * Math.PI * 0.7), 0, -0.05 + f * 0.75, lcx, lcy, lScale, pitch);
          if (s === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Distant observer worldline
      const obsBot = projectIso(1.25, 0.05, -0.18, lcx, lcy, lScale, pitch);
      const obsTop = projectIso(1.25, 0.05, 0.88, lcx, lcy, lScale, pitch);
      ctx.strokeStyle = 'rgba(169, 187, 212, 0.65)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(obsBot.x, obsBot.y); ctx.lineTo(obsTop.x, obsTop.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '500 ' + (compact ? 8.5 : 9.5) + 'px ' + FONT_MONO;
      ctx.fillStyle = C.muted; ctx.textAlign = 'center';
      ctx.fillText('observer', obsTop.x, obsTop.y - 14);

      // Escaping cyan light rays + reception ripple
      if (visW > 0.02) {
        ctx.save();
        ctx.globalAlpha = visW;
        const rays = [
          { z0: 0.08, z1: 0.72, y1: -0.15 },
          { z0: 0.22, z1: 0.56, y1: 0.20 },
          { z0: 0.36, z1: 0.82, y1: 0.05 }
        ];
        rays.forEach((ray, idx) => {
          const prog = (u * 2.8 + idx * 0.33) % 1;
          ctx.beginPath();
          for (let s = 0; s <= 24; s++) {
            const f = s / 24;
            const p = projectIso(lerp(0.06, 1.25, f), lerp(0, ray.y1, f), lerp(ray.z0, ray.z1, Math.pow(f, 0.82)), lcx, lcy, lScale, pitch);
            if (s === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = 'rgba(95, 227, 225, 0.55)';
          ctx.lineWidth = 1.9;
          ctx.stroke();

          // Photon packet
          const ph = projectIso(lerp(0.06, 1.25, prog), lerp(0, ray.y1, prog), lerp(ray.z0, ray.z1, Math.pow(prog, 0.82)), lcx, lcy, lScale, pitch);
          ctx.fillStyle = C.ink;
          ctx.beginPath(); ctx.arc(ph.x, ph.y, 3.3, 0, TAU); ctx.fill();
          ctx.fillStyle = C.cyan;
          ctx.beginPath(); ctx.arc(ph.x, ph.y, 6.5, 0, TAU); ctx.globalAlpha = visW * 0.35; ctx.fill();
          ctx.globalAlpha = visW;

          // Reception ripple at observer worldline
          if (prog > 0.82) {
            const rp = projectIso(1.25, ray.y1, ray.z1, lcx, lcy, lScale, pitch);
            const rr = 4 + ((prog - 0.82) / 0.18) * 18;
            ctx.strokeStyle = 'rgba(95, 227, 225, ' + (visW * (1 - (prog - 0.82) / 0.18)).toFixed(3) + ')';
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(rp.x, rp.y, rr, 0, TAU); ctx.stroke();
          }
        });
        const lEsc = projectIso(0.72, 0.25, 0.26, lcx, lcy, lScale, pitch);
        ctx.fillStyle = C.cyan; ctx.font = '600 10px ' + FONT_MONO; ctx.textAlign = 'center';
        ctx.fillText('light escapes', lEsc.x, lEsc.y + 18);
        ctx.restore();
      }

      // RIGHT: Strong censorship · determinism (branching Cauchy evolution ribbon)
      ctx.strokeStyle = 'rgba(130, 165, 212, 0.22)';
      ctx.lineWidth = 1;
      if (!compact) {
        ctx.beginPath(); ctx.moveTo(right.x - 10, right.y + 4); ctx.lineTo(right.x - 10, right.y + right.h - 4); ctx.stroke();
      }
      ctx.font = '600 ' + (compact ? 10.5 : 12) + 'px ' + FONT_SANS;
      ctx.fillStyle = C.ink; ctx.textAlign = 'left';
      ctx.fillText('Strong censorship · determinism', right.x + 8, right.y + 10);

      const rcx = right.x + right.w * 0.5;
      const rBot = right.y + right.h - (compact ? 18 : 26);
      const rMid = lerp(rBot, right.y + 40, 0.46);
      const rTop = right.y + (compact ? 34 : 44);
      const halfW = Math.min(right.w * 0.24, 58);

      // Unique shared development up to Cauchy horizon
      ctx.fillStyle = 'rgba(169, 187, 212, 0.16)';
      ctx.strokeStyle = 'rgba(169, 187, 212, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rcx - halfW * 0.72, rBot);
      ctx.lineTo(rcx + halfW * 0.72, rBot);
      ctx.lineTo(rcx + halfW * 0.72, rMid);
      ctx.lineTo(rcx - halfW * 0.72, rMid);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Shared initial slice Σ0
      ctx.font = '500 ' + (compact ? 9 : 10) + 'px ' + FONT_MONO;
      ctx.fillStyle = C.muted; ctx.textAlign = 'center';
      ctx.fillText('same initial data Σ₀', rcx, rBot + 12);

      // Cauchy horizon line
      ctx.strokeStyle = C.gold;
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(right.x + 22, rMid); ctx.lineTo(right.x + right.w - 22, rMid); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.gold; ctx.textAlign = 'left';
      ctx.fillText('Cauchy horizon', right.x + 22, rMid - 8);

      // Branch A (cyan) always visible; Branch B (violet) bifurcates smoothly with branchW
      function drawBranchSheet(dir, color, fillCol, weight, label) {
        if (weight <= 0.02) return;
        const spread = dir * weight * (right.w * 0.26);
        ctx.save();
        ctx.globalAlpha = weight;
        ctx.fillStyle = fillCol;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(rcx - halfW * 0.35, rMid);
        ctx.quadraticCurveTo(rcx + spread * 0.55 - halfW * 0.28, lerp(rMid, rTop, 0.5), rcx + spread - halfW * 0.28, rTop);
        ctx.lineTo(rcx + spread + halfW * 0.28, rTop);
        ctx.quadraticCurveTo(rcx + spread * 0.55 + halfW * 0.28, lerp(rMid, rTop, 0.5), rcx + halfW * 0.35, rMid);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = '600 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_MONO;
        ctx.textAlign = 'center';
        ctx.fillText(label, rcx + spread, rTop - 10);
        ctx.restore();
      }

      drawBranchSheet(-1, C.cyan, C.cyanSoft, Math.max(0.35, branchW > 0.02 ? 1 : 0.65), 'Future A');
      drawBranchSheet(1, C.violet, C.violetSoft, branchW, 'Future B');

      if (!compact && branchW > 0.5) {
        ctx.font = '500 9.5px ' + FONT_SANS;
        ctx.fillStyle = C.muted; ctx.textAlign = 'center';
        ctx.fillText('Inequivalent extensions (conceptual, not a literal split)', rcx, Math.min(h - 10, right.y + right.h + 10));
      }
    }

    return { id: 'cosmic', duration, chapters, modes, render };
  }

  // =========================================================================
  // Scene 4: Vaidya analytic toy (16s, spherical null dust, NOT vacuum)
  // =========================================================================
  function createVaidyaScene() {
    const duration = 16;
    const chapters = [
      { u: 0, label: '0:00 Subcritical wedge', caption: 'For μ < 1/16, 2a² − a + 2μ = 0 has two positive real slopes (a₋, a₊): outgoing rays escape in the wedge.' },
      { u: 0.44, label: '0:07 Threshold μ = 1/16', caption: 'Exact analytic threshold μ = 0.0625: discriminant 1 − 16μ = 0 and both roots coalesce at a = 0.2500.' },
      { u: 0.72, label: '0:12 Supercritical', caption: 'For μ > 1/16, no real candidate self-similar slope exists. Spherical null dust toy — NOT vacuum.' }
    ];
    const modes = [
      { value: 'sweep', label: 'Full μ sweep (0.005 → 0.095)' },
      { value: 'sub', label: 'Subcritical μ = 0.020' },
      { value: 'threshold', label: 'Exact threshold μ = 1/16' },
      { value: 'super', label: 'Supercritical μ = 0.085' }
    ];

    function muAt(u, mode) {
      if (mode === 'sub') return 0.02;
      if (mode === 'threshold') return 1 / 16;
      if (mode === 'super') return 0.085;
      // Smooth sweep with a clear brief plateau right on exact 1/16 = 0.0625
      if (u < 0.42) return lerp(0.005, 0.0625, smooth(u / 0.42));
      if (u < 0.58) return 1 / 16;
      return lerp(0.0625, 0.095, smooth((u - 0.58) / 0.36));
    }

    function roots(mu) {
      const D = 1 - 16 * mu;
      if (D < 0) return { D, plus: null, minus: null };
      const s = Math.sqrt(D);
      return { D, plus: (1 + s) / 4, minus: (1 - s) / 4 };
    }

    function render(ctx, w, h, u, mode, lowPower) {
      const compact = w < 560;
      const mu = muAt(u, mode);
      const { D, plus, minus } = roots(mu);
      const isCrit = Math.abs(mu - 1 / 16) < 0.0012;

      drawStageBackground(
        ctx,
        w,
        h,
        'CLASSICAL ANALYTIC TOY · NULL DUST (NOT VACUUM)',
        'μ = ' + fmtNum(mu, 4) + (isCrit ? '  [CRITICAL 1/16]' : '')
      );

      const left = compact
        ? { x: 18, y: 40, w: w - 36, h: (h - 52) * 0.50 }
        : { x: 24, y: 50, w: w * 0.46, h: h - 86 };
      const right = compact
        ? { x: 18, y: left.y + left.h + 18, w: w - 36, h: h - (left.y + left.h + 36) }
        : { x: left.x + left.w + 30, y: 50, w: w - (left.x + left.w + 54), h: h - 86 };

      // LEFT: Self-similar (r, v) null-dust collapse diagram
      const ox = left.x + 28;
      const oy = left.y + left.h - 24;
      const axW = left.w - 44;
      const axH = left.h - 46;

      ctx.font = '600 ' + (compact ? 10.5 : 12) + 'px ' + FONT_SANS;
      ctx.fillStyle = C.ink; ctx.textAlign = 'left';
      ctx.fillText('Null-dust collapse m(v) = μv', left.x + 6, left.y + 8);

      // Axes
      ctx.strokeStyle = C.axis; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + axW, oy); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy - axH); ctx.stroke();
      ctx.font = '500 9.5px ' + FONT_MONO;
      ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.fillText('radius r', ox + axW, oy + 14);
      ctx.textAlign = 'left'; ctx.fillText('v ↑', ox + 4, oy - axH + 6);

      // Infalling null-dust wavefronts (slanted inward lines moving left/up toward r=0)
      const shells = lowPower ? 5 : 7;
      ctx.save();
      ctx.beginPath(); ctx.rect(ox, oy - axH, axW, axH); ctx.clip();
      for (let i = 0; i < shells; i++) {
        const phase = ((u * 2.2 + i / shells) % 1);
        const startR = axW * (0.28 + phase * 1.15);
        ctx.strokeStyle = 'rgba(255, 196, 109, ' + (0.14 + 0.14 * (mu / 0.1)).toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ox + startR, oy);
        ctx.lineTo(ox, oy - startR * 0.85);
        ctx.stroke();
      }

      // Singularity line r = 0
      ctx.strokeStyle = C.coral;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy - axH); ctx.stroke();

      // Outgoing candidate ray slopes r = a*v (note plot has r horizontal, v vertical: slope dr/dv = a)
      const rayY = a => {
        // Endpoint inside box (either top v=axH or right r=axW)
        const vMax = 1.0;
        const rEnd = a * 2.05 * vMax; // visual exaggeration kept proportional & labelled
        return { x: ox + rEnd * axW, y: oy - vMax * axH };
      };

      if (D >= 0 && plus !== null && minus !== null) {
        const pTop = rayY(plus);
        const mTop = rayY(minus);
        // Shaded escape wedge between a- and a+
        ctx.fillStyle = isCrit ? 'rgba(255, 196, 109, 0.24)' : 'rgba(95, 227, 225, 0.16)';
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(pTop.x, pTop.y);
        ctx.lineTo(mTop.x, mTop.y);
        ctx.closePath();
        ctx.fill();

        // Lines a+ (cyan) & a- (violet)
        ctx.strokeStyle = C.violet; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(mTop.x, mTop.y); ctx.stroke();
        ctx.strokeStyle = isCrit ? C.gold : C.cyan; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(pTop.x, pTop.y); ctx.stroke();

        // Animated escaping photon pulses inside the wedge
        for (let k = 0; k < 3; k++) {
          const f = (u * 3.2 + k / 3) % 1;
          const aMid = lerp(minus, plus, 0.65);
          const ePt = rayY(aMid);
          const pxP = lerp(ox, ePt.x, f);
          const pyP = lerp(oy, ePt.y, f);
          ctx.fillStyle = C.ink;
          ctx.beginPath(); ctx.arc(pxP, pyP, 3.2, 0, TAU); ctx.fill();
          ctx.fillStyle = isCrit ? C.gold : C.cyan;
          ctx.globalAlpha = 0.32;
          ctx.beginPath(); ctx.arc(pxP, pyP, 7, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.font = '600 10px ' + FONT_MONO;
        ctx.fillStyle = isCrit ? C.gold : C.cyan;
        ctx.textAlign = 'left';
        ctx.fillText(isCrit ? 'coalesced a = 0.25' : 'escape wedge', Math.min(ox + axW - 92, pTop.x + 6), Math.max(oy - axH + 14, pTop.y + 12));
      } else {
        // Supercritical: no real outgoing self-similar ray -> arrows curve inward to r=0
        ctx.strokeStyle = 'rgba(255, 127, 150, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        for (let k = 0; k < 3; k++) {
          const f = (u * 2.5 + k / 3) % 1;
          const x0 = ox + axW * (0.28 + k * 0.22);
          const y0 = oy;
          const cx1 = x0 * 0.65 + ox * 0.35;
          const cy1 = oy - axH * 0.45;
          const x2 = ox + 2;
          const y2 = oy - axH * (0.42 + k * 0.18);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(cx1, cy1, x2, y2);
          ctx.stroke();
          // Evaluate exact quadratic Bézier position so photon dots stay locked on the ray
          const omt = 1 - f;
          const pxI = omt * omt * x0 + 2 * omt * f * cx1 + f * f * x2;
          const pyI = omt * omt * y0 + 2 * omt * f * cy1 + f * f * y2;
          ctx.setLineDash([]);
          ctx.fillStyle = C.coral;
          ctx.beginPath(); ctx.arc(pxI, pyI, 3.2, 0, TAU); ctx.fill();
          ctx.setLineDash([5, 5]);
        }
        ctx.setLineDash([]);
        ctx.font = '600 10.5px ' + FONT_MONO;
        ctx.fillStyle = C.coral; ctx.textAlign = 'center';
        ctx.fillText('no real slope · 1−16μ < 0', ox + axW * 0.56, oy - axH * 0.62);
      }
      ctx.restore();

      // RIGHT: Exact quadratic root portrait 2a² - a + 2μ = 0
      const shortDesk = !compact && h < 410;
      const rx = right.x + (compact ? 30 : 28);
      const ry = right.y + (compact ? 18 : 26);
      const rw = right.w - (compact ? 38 : 38);
      const rh = compact ? Math.max(66, right.h - 54) : (shortDesk ? Math.max(105, right.h - 62) : Math.max(120, right.h - 76));

      ctx.font = '600 ' + (compact ? 10.5 : 12) + 'px ' + FONT_SANS;
      ctx.fillStyle = C.ink; ctx.textAlign = 'left';
      ctx.fillText('Roots of 2a² − a + 2μ = 0', rx, ry - 12);

      const xMu = m => rx + (m / 0.10) * rw;
      const yA = a => ry + (1 - a / 0.5) * rh;

      // Grid
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(rx, yA(0.25)); ctx.lineTo(rx + rw, yA(0.25)); ctx.stroke();
      ctx.setLineDash([]);

      // Critical vertical line μ = 1/16
      ctx.strokeStyle = isCrit ? C.gold : 'rgba(255, 196, 109, 0.55)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = isCrit ? 2.2 : 1.4;
      ctx.beginPath(); ctx.moveTo(xMu(1 / 16), ry); ctx.lineTo(xMu(1 / 16), ry + rh); ctx.stroke();
      ctx.setLineDash([]);

      // Axes
      ctx.strokeStyle = C.axis; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + rh); ctx.lineTo(rx + rw, ry + rh); ctx.stroke();

      // Root branches a+(μ) and a-(μ)
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const m = (i / 100) * 0.0625;
        const val = (1 + Math.sqrt(Math.max(0, 1 - 16 * m))) / 4;
        if (i === 0) ctx.moveTo(xMu(m), yA(val)); else ctx.lineTo(xMu(m), yA(val));
      }
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 2.6; ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const m = (i / 100) * 0.0625;
        const val = (1 - Math.sqrt(Math.max(0, 1 - 16 * m))) / 4;
        if (i === 0) ctx.moveTo(xMu(m), yA(val)); else ctx.lineTo(xMu(m), yA(val));
      }
      ctx.strokeStyle = C.violet; ctx.lineWidth = 2.6; ctx.stroke();

      // Moving μ cursor & dots
      const xc = xMu(mu);
      ctx.strokeStyle = isCrit ? C.gold : 'rgba(255, 196, 109, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(xc, ry); ctx.lineTo(xc, ry + rh); ctx.stroke();
      if (D >= 0 && plus !== null && minus !== null) {
        ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(xc, yA(plus), 5.2, 0, TAU); ctx.fill();
        ctx.fillStyle = C.violet; ctx.beginPath(); ctx.arc(xc, yA(minus), 5.2, 0, TAU); ctx.fill();
      }

      // Labels
      ctx.font = '500 9.5px ' + FONT_MONO;
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'right'; ctx.fillText('0.5', rx - 4, ry + 4); ctx.fillText('0.25', rx - 4, yA(0.25) + 3); ctx.fillText('0', rx - 4, ry + rh + 3);
      ctx.textAlign = 'left'; ctx.fillText('0', rx, ry + rh + 13);
      ctx.textAlign = 'center'; ctx.fillStyle = C.gold; ctx.fillText('1/16', xMu(1 / 16), ry - 3);
      ctx.textAlign = 'right'; ctx.fillStyle = C.muted; ctx.fillText('0.10', rx + rw, ry + rh + 13);

      // Numeric readout row
      const ryRead = ry + rh + (compact ? 25 : (shortDesk ? 24 : 32));
      ctx.font = '600 ' + (compact ? 9.5 : 10.5) + 'px ' + FONT_MONO;
      ctx.textAlign = 'left';
      ctx.fillStyle = C.gold; ctx.fillText('μ=' + fmtNum(mu, 4), rx, ryRead);
      ctx.fillStyle = D < 0 ? C.coral : C.ink;
      ctx.textAlign = 'center'; ctx.fillText('1−16μ=' + fmtNum(D, 3), rx + rw * 0.5, ryRead);
      ctx.textAlign = 'right';
      ctx.fillStyle = D < 0 ? C.coral : C.cyan;
      ctx.fillText(D < 0 ? 'no real a' : 'a₊=' + fmtNum(plus, 3) + ' a₋=' + fmtNum(minus, 3), rx + rw, ryRead);
    }

    return { id: 'vaidya', duration, chapters, modes, render };
  }

  // =========================================================================
  // FilmPlayer engine
  // =========================================================================
  function mountFilm(fig, spec) {
    const wrap = fig.querySelector('.film-canvas-wrap') || fig;
    const canvas = fig.querySelector('canvas');
    const playBtn = fig.querySelector('.film-play');
    const replayBtn = fig.querySelector('.film-replay');
    const loopBtn = fig.querySelector('.film-loop');
    const scrubber = fig.querySelector('.film-scrub');
    const timeEl = fig.querySelector('.film-time');
    const captionEl = fig.querySelector('.film-caption');
    const modeSel = fig.querySelector('.film-mode');
    const chapterBtns = Array.from(fig.querySelectorAll('.film-chapter'));
    const ticksEl = fig.querySelector('.film-ticks');

    let progress = 0; // 0..1
    let playing = false;
    let userPaused = false;
    let autoPaused = false;
    let ended = false;
    let loop = false;
    let visible = false;
    let failed = false;
    let mode = modeSel ? modeSel.value : 'default';
    let lastTs = 0;
    let lastDrawTs = 0;
    let rafId = null;
    let width = 640;
    let height = 360;

    function disableControls() {
      [playBtn, replayBtn, loopBtn, scrubber, modeSel, ...chapterBtns].forEach(el => {
        if (el) el.disabled = true;
      });
    }

    function showFallback(reason) {
      if (failed) return;
      failed = true;
      if (canvas) canvas.style.display = 'none';
      const existing = wrap.querySelector('.film-fallback');
      if (!existing) {
        const msg = document.createElement('div');
        msg.className = 'film-fallback';
        msg.setAttribute('role', 'status');
        const heading = document.createElement('strong');
        heading.textContent = 'Animated canvas unavailable in this browser';
        const body = document.createElement('p');
        body.textContent = 'The silent animation could not start (' + reason + '). The interactive SVG schematic and manual controls below have been opened instead.';
        msg.appendChild(heading);
        msg.appendChild(body);
        wrap.appendChild(msg);
      }
      if (captionEl) captionEl.textContent = 'Interactive SVG fallback opened below.';
      disableControls();
      let details = null;
      let sib = fig.nextElementSibling;
      while (sib) {
        if (sib.matches && sib.matches('details.detail-panel')) {
          details = sib;
          break;
        }
        sib = sib.nextElementSibling;
      }
      if (!details) {
        const section = fig.closest('section');
        details = section && section.querySelector('details.detail-panel');
      }
      if (details) details.open = true;
    }

    let ctx = null;
    try {
      ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    } catch (_err) {
      ctx = null;
    }

    if (!ctx) {
      showFallback('Canvas 2D context unavailable');
      return {
        play: () => {},
        pause: () => {},
        replay: () => {},
        seek: () => {},
        setMode: () => {},
        setLoop: () => {},
        getState: () => ({ id: spec.id, progress, timeSec: progress * spec.duration, duration: spec.duration, playing: false, autoPaused: false, ended, loop, mode, visible, width: 0, height: 0, fallback: true })
      };
    }

    // Defensive inline sizing so even stale or missing CSS can never expand canvas backing store
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';

    // Build chapter tick markers along scrubber track
    if (ticksEl && spec.chapters) {
      ticksEl.replaceChildren();
      spec.chapters.forEach(ch => {
        if (ch.u <= 0) return;
        const tick = document.createElement('span');
        tick.className = 'film-tick';
        tick.style.left = (ch.u * 100).toFixed(2) + '%';
        ticksEl.appendChild(tick);
      });
    }

    function isStageInViewport() {
      const r = fig.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight || 720;
      return r.bottom > 4 && r.top < vh - 4 && r.height > 0;
    }

    function currentChapter() {
      let active = spec.chapters[0];
      for (const ch of spec.chapters) {
        if (progress + 0.002 >= ch.u) active = ch;
      }
      return active;
    }

    function syncUI() {
      if (failed) return;
      scrubber.value = progress.toFixed(3);
      timeEl.textContent = fmtTime(progress * spec.duration) + ' / ' + fmtTime(spec.duration);
      playBtn.textContent = playing ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-pressed', String(playing));
      loopBtn.setAttribute('aria-pressed', String(loop));
      loopBtn.textContent = loop ? 'Loop on' : 'Loop off';
      const ch = currentChapter();
      if (captionEl && ch) captionEl.textContent = ch.caption;
      chapterBtns.forEach((btn, idx) => {
        const isCurrent = spec.chapters[idx] === ch;
        if (isCurrent) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });
    }

    function resize() {
      if (failed) return;
      let rect = wrap.getBoundingClientRect();
      if (rect.height < 120) {
        const fallbackH = clamp(Math.round((rect.width || wrap.clientWidth || 640) * 9 / 16), 240, 460);
        wrap.style.height = fallbackH + 'px';
        rect = wrap.getBoundingClientRect();
      }
      const nw = clamp(Math.round(rect.width || wrap.clientWidth || 640), 240, 1400);
      const nh = clamp(Math.round(rect.height || 360), 200, 640);
      const dpr = Math.min(window.devicePixelRatio || 1, isLowPower() ? 1.5 : 2);
      width = nw;
      height = nh;
      const bw = Math.round(nw * dpr);
      const bh = Math.round(nh * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame();
    }

    function drawFrame() {
      if (failed) return;
      try {
        spec.render(ctx, width, height, progress, mode, isLowPower());
      } catch (_err) {
        stopLoop();
        playing = false;
        showFallback('Render error');
      }
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function startLoop() {
      if (failed || rafId !== null) return;
      lastTs = performance.now();
      lastDrawTs = 0;
      function tick(now) {
        if (failed || !playing) {
          rafId = null;
          return;
        }
        if (document.hidden || (!visible && !isStageInViewport())) {
          autoPaused = true;
          playing = false;
          rafId = null;
          syncUI();
          return;
        }
        const dt = Math.min(0.1, (now - lastTs) / 1000);
        lastTs = now;
        const minFrameMs = isLowPower() ? 33 : 16;
        progress += dt / spec.duration;
        if (progress >= 1) {
          if (loop) {
            progress = progress % 1;
            ended = false;
          } else {
            progress = 1;
            ended = true;
            playing = false;
            autoPaused = false;
          }
        }
        if (now - lastDrawTs >= minFrameMs || !playing) {
          lastDrawTs = now;
          drawFrame();
          syncUI();
        }
        if (playing) {
          rafId = requestAnimationFrame(tick);
        } else {
          rafId = null;
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    function play(fromUser) {
      if (failed) return;
      if (fromUser) {
        userPaused = false;
        autoPaused = false;
      }
      if (ended || progress >= 0.999) {
        progress = 0;
        ended = false;
      }
      visible = isStageInViewport() || Boolean(fromUser);
      playing = true;
      syncUI();
      drawFrame();
      startLoop();
    }

    function pause(fromUser) {
      if (failed) return;
      if (fromUser) {
        userPaused = true;
        autoPaused = false;
      }
      playing = false;
      stopLoop();
      syncUI();
    }

    function seek(u) {
      if (failed) return;
      progress = clamp(Number(u), 0, 1);
      ended = progress >= 0.999;
      drawFrame();
      syncUI();
    }

    function setMode(nextMode) {
      if (failed) return;
      mode = nextMode;
      if (modeSel && modeSel.value !== nextMode) modeSel.value = nextMode;
      drawFrame();
      syncUI();
    }

    canvas.addEventListener('click', () => {
      if (playing) pause(true);
      else play(true);
    });
    playBtn.addEventListener('click', () => {
      if (playing) pause(true);
      else play(true);
    });
    replayBtn.addEventListener('click', () => {
      progress = 0;
      ended = false;
      play(true);
    });
    loopBtn.addEventListener('click', () => {
      loop = !loop;
      syncUI();
    });
    scrubber.addEventListener('input', () => {
      seek(scrubber.value);
    });
    if (modeSel) {
      modeSel.addEventListener('change', () => {
        setMode(modeSel.value);
      });
    }
    chapterBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        seek(spec.chapters[idx].u);
      });
    });

    // Viewport gating: pause only when truly off-screen; never autoplay on initial scroll-in
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        const ent = entries[entries.length - 1];
        const inView = ent.isIntersecting || isStageInViewport();
        visible = inView;
        if (!inView) {
          if (playing) {
            autoPaused = true;
            playing = false;
            stopLoop();
            syncUI();
          }
        } else if (autoPaused && !userPaused && !ended && !playing && !reducedMotionQuery.matches) {
          autoPaused = false;
          playing = true;
          syncUI();
          startLoop();
        }
      }, { threshold: [0, 0.01] });
      io.observe(fig);
    } else {
      visible = true;
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (playing) {
          autoPaused = true;
          playing = false;
          stopLoop();
          syncUI();
        }
      } else if (autoPaused && !userPaused && !ended && !playing && !reducedMotionQuery.matches && isStageInViewport()) {
        autoPaused = false;
        playing = true;
        syncUI();
        startLoop();
      }
    });

    reducedMotionQuery.addEventListener('change', () => {
      if (reducedMotionQuery.matches && playing) {
        pause(false);
      }
    });

    // Observe the wrapper (never <canvas>) so HiDPI backing-store resizing cannot loop
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(resize);
      ro.observe(wrap);
    } else {
      window.addEventListener('resize', resize);
    }

    // Initial paused render
    visible = isStageInViewport();
    resize();
    syncUI();

    return {
      play: () => play(true),
      pause: () => pause(true),
      replay: () => { progress = 0; ended = false; play(true); },
      seek,
      setMode,
      setLoop: v => { loop = Boolean(v); syncUI(); },
      getState: () => ({ id: spec.id, progress, timeSec: progress * spec.duration, duration: spec.duration, playing, autoPaused, ended, loop, mode, visible, width, height, fallback: false })
    };
  }

  const registry = {
    fluid: createFluidScene(),
    gravity: createGravityScene(),
    cosmic: createCosmicScene(),
    vaidya: createVaidyaScene()
  };

  window.__physicsFilms = {};
  document.querySelectorAll('.film-stage[data-film]').forEach(fig => {
    const id = fig.getAttribute('data-film');
    if (registry[id]) {
      window.__physicsFilms[id] = mountFilm(fig, registry[id]);
    }
  });
})();
