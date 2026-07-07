import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';

const { width: W } = Dimensions.get('window');
const FILL = '#2A1470';

/*
 * Mercury blob background with metaball bridges.
 *
 * Uses SVG circles + bezier bridge paths (same solid color)
 * so overlapping shapes merge seamlessly with smooth corners.
 * Physics simulation drives magnetic attract → merge → repel
 * cycles between large "anchor" blobs and small "satellites".
 *
 * Zero blur anywhere — all edges are crisp geometric shapes.
 */

/* ── blob definitions ─────────────────────────────── */

const DEFS = [
  // Anchors — large, mostly stationary attractors
  { x: 0.26, y: 0.26, r: 70, anchor: true },
  { x: 0.66, y: 0.50, r: 62, anchor: true },
  { x: 0.42, y: 0.74, r: 66, anchor: true },
  // Medium satellites
  { x: 0.78, y: 0.20, r: 36, anchor: false },
  { x: 0.14, y: 0.50, r: 32, anchor: false },
  { x: 0.82, y: 0.72, r: 30, anchor: false },
  // Small droplets — break off, merge, disappear, respawn
  { x: 0.50, y: 0.14, r: 16, anchor: false },
  { x: 0.32, y: 0.44, r: 14, anchor: false },
  { x: 0.86, y: 0.38, r: 12, anchor: false },
  { x: 0.20, y: 0.82, r: 15, anchor: false },
  { x: 0.60, y: 0.30, r: 11, anchor: false },
  { x: 0.38, y: 0.60, r: 13, anchor: false },
  { x: 0.75, y: 0.85, r: 10, anchor: false },
  { x: 0.10, y: 0.35, r: 12, anchor: false },
  { x: 0.55, y: 0.70, r: 11, anchor: false },
  { x: 0.90, y: 0.55, r: 14, anchor: false },
];

/* ── live state per blob ──────────────────────────── */

interface Blob {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  baseR: number;
  displayR: number;
  mass: number;           // F = ma — heavier blobs accelerate slower
  homeX: number; homeY: number;
  anchor: boolean;
  wa: number;
  phase: number;
  period: number;
  absorbed: boolean;
  cooldown: number;
  bulge: number;          // current radial overshoot (positive = swollen)
  bulgeV: number;         // velocity of bulge oscillation
}

function init(w: number, h: number): Blob[] {
  return DEFS.map(d => {
    // Mass proportional to area (πr²) — Newton's 2nd law
    const mass = Math.PI * d.r * d.r;
    return {
      x: d.x * w, y: d.y * h,
      vx: 0, vy: 0,
      r: d.r,
      baseR: d.r,
      displayR: d.r,
      mass,
      homeX: d.x * w, homeY: d.y * h,
      anchor: d.anchor,
      wa: Math.random() * Math.PI * 2,
      phase: Math.random(),
      period: 500 + Math.random() * 500, // longer cycles — slower merge/split
      absorbed: false,
      cooldown: 0,
      bulge: 0,
      bulgeV: 0,
    };
  });
}

/* ── physics tick ─────────────────────────────────── */

function tick(bs: Blob[], bw: number, bh: number) {
  const anchors = bs.filter(b => b.anchor);

  for (const b of bs) {
    // ── Respawn cooldown for absorbed blobs ──
    if (b.absorbed) {
      // Very slow melt — takes ~3s to fully vanish
      b.displayR = Math.max(0, b.displayR - b.baseR * 0.005);
      if (b.displayR < 0.3) {
        b.cooldown--;
        if (b.cooldown <= 0) {
          // Respawn at a random edge position, away from anchors
          b.absorbed = false;
          b.displayR = 0.3; // start tiny, not zero — no pop
          b.x = Math.random() * bw;
          b.y = Math.random() < 0.5 ? b.baseR : bh - b.baseR;
          b.vx = 0; b.vy = 0;
          b.phase = 0;
          b.wa = Math.random() * Math.PI * 2;
          b.period = 350 + Math.random() * 400;
        }
      }
      continue;
    }

    // Grow back to full size smoothly after respawn (non-anchors only)
    if (!b.anchor && b.displayR < b.baseR) {
      const gap = b.baseR - b.displayR;
      b.displayR += Math.max(0.15, gap * 0.02);
      if (b.displayR > b.baseR) b.displayR = b.baseR;
    }

    // ── Rubbery bulge spring (anchors & medium blobs) ──
    // Spring-damper: pulls bulge back to 0 with overshoot (bounce)
    // stiffness controls speed, damping controls how quickly bounce settles
    const stiffness = 0.04;
    const damping = 0.88;
    b.bulgeV += -b.bulge * stiffness;
    b.bulgeV *= damping;
    b.bulge += b.bulgeV;
    // Clamp tiny residual
    if (Math.abs(b.bulge) < 0.05 && Math.abs(b.bulgeV) < 0.01) {
      b.bulge = 0; b.bulgeV = 0;
    }
    // Apply bulge to displayR for anchors/medium blobs
    if (b.anchor || b.baseR > 20) {
      b.displayR = b.baseR + b.bulge;
    }

    if (!b.anchor) b.phase = (b.phase + 1 / b.period) % 1;

    // a = F / m  (Newton's 2nd law — heavier blobs respond slower)
    const invM = 1 / b.mass;

    // Random wander force (same magnitude for all, but a = F/m)
    if (Math.random() < 0.03) b.wa += (Math.random() - 0.5) * (b.anchor ? 0.6 : 2);
    const wF = b.anchor ? 12 : 18;
    b.vx += Math.cos(b.wa) * wF * invM;
    b.vy += Math.sin(b.wa) * wF * invM;

    // Spring back toward home  (force, then / mass)
    const springK = b.anchor ? 0.06 : 0.02;
    b.vx += (b.homeX - b.x) * springK * invM;
    b.vy += (b.homeY - b.y) * springK * invM;

    // Magnetic cycle for satellites
    if (!b.anchor) {
      let nearA: Blob | null = null;
      let nearD2 = Infinity;
      for (const a of anchors) {
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < nearD2) { nearD2 = d2; nearA = a; }
      }
      if (nearA) {
        const dx = nearA.x - b.x, dy = nearA.y - b.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = dx / d, ny = dy / d;
        let f = 0;

        // Slower merge/separate — gentle forces, divided by mass
        if (b.phase < 0.40) {
          // Attract — slow pull that strengthens as gap closes
          f = 4.0 * (1 + 15 / Math.max(d, nearA.r * 0.5));
        } else if (b.phase < 0.55) {
          // Hold near anchor
          f = (d - nearA.r * 0.5) * 0.15;
        } else if (b.phase < 0.82) {
          // Repel — gentle push so filament stretches slowly
          f = -3.0 * (1 + nearA.r * 0.3 / Math.max(d, 30));
        }
        // 0.82–1.0: free drift

        b.vx += nx * f * invM;
        b.vy += ny * f * invM;

        // ── Absorb: small blob deep inside anchor during hold phase ──
        // Gradually shrink displayR when deep inside → no visible snap.
        // When fully absorbed, kick the anchor's bulge for rubbery swell.
        if (b.baseR <= 20 && d < nearA.r * 0.5 && b.phase >= 0.40 && b.phase <= 0.55) {
          const depth = 1 - d / (nearA.r * 0.5); // 0 at edge, 1 at center
          b.displayR -= depth * 0.3;
          if (b.displayR < 1) {
            b.absorbed = true;
            b.cooldown = 120 + Math.floor(Math.random() * 200);
            // Kick the anchor — swell proportional to absorbed blob's area
            // then spring-damper will bounce it back to round
            const areaRatio = (b.baseR * b.baseR) / (nearA.baseR * nearA.baseR);
            nearA.bulge += nearA.baseR * areaRatio * 1.2;
            nearA.bulgeV += nearA.baseR * areaRatio * 0.3;
          }
        }
      }
    }

    // Soft same-tier repulsion to avoid permanent stacking
    for (const o of bs) {
      if (o === b || o.anchor !== b.anchor) continue;
      const dx = o.x - b.x, dy = o.y - b.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const minD = (b.r + o.r) * 0.9;
      if (d < minD) {
        const pushF = 0.3 * (1 - d / minD);
        b.vx -= (dx / d) * pushF * invM;
        b.vy -= (dy / d) * pushF * invM;
      }
    }

    // Integrate — viscous drag (heavier blobs coast further: Newton's 1st law)
    const drag = 0.96;
    b.vx *= drag;
    b.vy *= drag;
    b.x += b.vx;
    b.y += b.vy;

    // Soft bounds
    const m = b.r * 0.3;
    if (b.x < m) { b.x = m; b.vx *= -0.3; }
    if (b.x > bw - m) { b.x = bw - m; b.vx *= -0.3; }
    if (b.y < m) { b.y = m; b.vy *= -0.3; }
    if (b.y > bh - m) { b.y = bh - m; b.vy *= -0.3; }
  }
}

/* ── metaball bridge (interpolated circles) ───────────
 *
 * Instead of bezier paths (which can spike), we place
 * a chain of circles along the axis between two close
 * blobs. Since every element is a circle and they all
 * share the same fill color, overlapping ones merge
 * seamlessly. This is physically impossible to spike.
 *
 * The chain follows a smooth "hourglass" profile:
 * large at each blob, pinching to a narrow neck in the
 * middle — like surface tension pulling liquid together.
 */

interface BridgeDot { cx: number; cy: number; r: number }
const BRIDGE_STEPS = 30;

function bridgeCircles(
  x1: number, y1: number, r1: number,
  x2: number, y2: number, r2: number,
): BridgeDot[] {
  const dx = x2 - x1, dy = y2 - y1;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1) return [];

  const gap = d - r1 - r2;
  // Wide range so bridge fades in/out very gradually — never snaps
  const maxGap = Math.min(r1, r2) * 2.0;
  if (gap > maxGap) return [];
  if (d < Math.abs(r1 - r2) * 0.2) return [];

  // Quartic ease-in: bridge fades in extremely slowly, preventing pop-in
  const raw = Math.min(1, 1 - Math.max(0, gap) / maxGap);
  const t = raw * raw * raw * raw;

  // When close (t→1): neck is FAT — nearly the full size of smaller blob
  //   → looks like two blobs merging into one continuous mass
  // When far (t→0): neck is a tiny dot → thin filament
  const minR = Math.min(r1, r2);
  const neckR = minR * (0.02 + 0.88 * t);

  const dots: BridgeDot[] = [];
  for (let i = 0; i <= BRIDGE_STEPS; i++) {
    // Start from slightly INSIDE each blob (negative fracs) for
    // shoulder overlap — this rounds the corners where bridge meets blob
    const frac = -0.08 + (i / BRIDGE_STEPS) * 1.16;

    // Position along axis
    const cx = x1 + dx * frac;
    const cy = y1 + dy * frac;

    // Smooth radius profile using smoothstep-based blending.
    // Near each blob edge: radius matches the blob → seamless round corner.
    // At midpoint: drops to neckR when far, stays fat when close.
    const edgeR = r1 * (1 - frac) + r2 * frac;

    // Smoothstep blend: gentle S-curve from each edge to the neck
    // This avoids sharp radius transitions → smooth round silhouette
    const s = Math.min(frac / 0.35, (1 - frac) / 0.35, 1);
    const smooth = s * s * (3 - 2 * s); // smoothstep
    const r = edgeR + (neckR - edgeR) * smooth;

    if (r > 0.2) dots.push({ cx, cy, r });
  }
  return dots;
}

/* ── component ────────────────────────────────────── */

interface Props { children: React.ReactNode; minHeight?: number }

export function MercuryBlobs({ children, minHeight = 420 }: Props) {
  const bs = useRef<Blob[]>([]);
  const raf = useRef(0);
  const [, bump] = useState(0);

  useEffect(() => {
    bs.current = init(W, minHeight);
    const loop = () => {
      tick(bs.current, W, minHeight);
      bump(n => 1 - n);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [minHeight]);

  const blobs = bs.current;

  // Collect all bridge dots (use displayR for bridges too)
  const bridgeDots: BridgeDot[] = [];
  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      const bi = blobs[i], bj = blobs[j];
      if (bi.displayR < 0.5 || bj.displayR < 0.5) continue;
      const dots = bridgeCircles(bi.x, bi.y, bi.displayR, bj.x, bj.y, bj.displayR);
      for (const d of dots) bridgeDots.push(d);
    }
  }

  return (
    <View style={[styles.wrap, { minHeight }]}>
      <LinearGradient
        colors={['#0D0628', '#160B3C', '#0D0628']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${minHeight}`}>
        {/* Bridge dots first (underneath) */}
        {bridgeDots.map((dot, i) => (
          <Circle key={`bd${i}`} cx={dot.cx} cy={dot.cy} r={dot.r} fill={FILL} />
        ))}
        {/* Main blobs on top — use displayR so absorbed ones shrink */}
        {blobs.map((b, i) =>
          b.displayR > 0.2 ? (
            <Circle key={`c${i}`} cx={b.x} cy={b.y} r={b.displayR} fill={FILL} />
          ) : null,
        )}
      </Svg>

      <LinearGradient
        colors={['transparent', 'rgba(13,6,40,0.15)', 'rgba(32,18,77,0.92)']}
        locations={[0, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', position: 'relative' },
});

export default MercuryBlobs;
