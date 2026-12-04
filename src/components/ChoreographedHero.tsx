import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useScroll, useTransform } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createXiaomiVacuumModel,
  VacuumFinish,
  XiaomiVacuumRig,
} from './xiaomiVacuumModel';
import {
  createXiaomiBaseStationModel,
  DockCycleMode,
  XiaomiBaseStationRig,
} from './xiaomiBaseStationModel';
import { createEveningRoomStage } from './eveningRoomStage';
import { createSpatialLidarRig } from './spatialLidarShader';
import { EngineeringDock, InspectionMode } from './EngineeringDock';
import { ExplodedInspectorPanel } from './ExplodedInspectorPanel';
import {
  VACUUM_COMPONENT_MAP,
  VacuumComponentId,
} from './vacuumComponentsData';
import { VacuumAcousticEngine } from '../utils/acousticEngine';
import { ScenarioStackSection } from './ScenarioStackSection';
import { BaseStationArchitectureSection } from './BaseStationArchitectureSection';
import { SpecsAndReserveSection } from './SpecsAndReserveSection';

type HeroPhase = 'intro' | 'littered' | 'cleaning' | 'centering' | 'revealed';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  angle: number;
  vAngle: number;
  color: string;
  alpha: number;
  sucked: boolean;
  scale: number;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface PathSample {
  x: number;
  y: number;
  angle: number;
  dist: number;
  curvature: number;
}

const INTRO_WORDS = ['Silence.', 'Precision.', 'Autonomy.', 'Perfected.'];

const PARTICLE_COLORS = [
  '#000000',
  '#050507',
  '#09090B',
  '#111113',
  '#18181B',
  '#27272A',
];

// Reusable module-scope Three.js math objects (zero GC per frame)
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _brushWorld = new THREE.Vector3();
const _brushProj = new THREE.Vector3();
const _zeroVec = new THREE.Vector3(0, 0, 0);
const _dockRest = new THREE.Vector3();
const _dockForward = new THREE.Vector3();
const _entryPos = new THREE.Vector3();
const _c1 = new THREE.Vector3();
const _c2 = new THREE.Vector3();
const _curveTan = new THREE.Vector3();
const _activePos = new THREE.Vector3();
const _lidarWorld = new THREE.Vector3();
const _calloutWorld = new THREE.Vector3();
const _calloutProj = new THREE.Vector3();
const _roomQuat = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _keyLightDayPos = new THREE.Vector3();
const _keyLightNightPos = new THREE.Vector3();
const _hemiSkyDay = new THREE.Color(0xf8fafc);
const _hemiSkyNight = new THREE.Color(0x364a68);
const _hemiGndDay = new THREE.Color(0xdbe2ea);
const _hemiGndNight = new THREE.Color(0x281e18);
const _keyDay = new THREE.Color(0xfffdf8);
const _keyNight = new THREE.Color(0x8cb4ef);
const _rimDay = new THREE.Color(0xf4f7fb);
const _rimNight = new THREE.Color(0xa6c4f2);
const _bayGlowIdle = new THREE.Color(0xfbd38d);
const _bayGlowEmpty = new THREE.Color(0x38bdf8);
const _bayGlowWash = new THREE.Color(0xf97316);
const _bayGlowXray = new THREE.Color(0x7dd3fc);
const _bayGlowLerp = new THREE.Color();

function isObjectVisibleInHierarchy(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function getCleaningDiameter(width: number, height: number): number {
  return THREE.MathUtils.clamp(Math.min(width * 0.115, height * 0.145), 68, 148);
}

function evalCubicBezier(
  p0: THREE.Vector3,
  c1: THREE.Vector3,
  c2: THREE.Vector3,
  p1: THREE.Vector3,
  u: number,
  outPos: THREE.Vector3,
  outTan: THREE.Vector3
) {
  const mu = 1 - u;
  const mu2 = mu * mu;
  const u2 = u * u;

  outPos
    .set(0, 0, 0)
    .addScaledVector(p0, mu2 * mu)
    .addScaledVector(c1, 3 * mu2 * u)
    .addScaledVector(c2, 3 * mu * u2)
    .addScaledVector(p1, u2 * u);

  outTan
    .set(0, 0, 0)
    .addScaledVector(c1, 3 * mu2)
    .addScaledVector(p0, -3 * mu2)
    .addScaledVector(c2, 6 * mu * u)
    .addScaledVector(c1, -6 * mu * u)
    .addScaledVector(p1, 3 * u2)
    .addScaledVector(c2, -3 * u2);
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createStudioFloorScaleTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    // Outer boundary fade gradient stroke mask via crisp geometric rings
    const rings = [
      { r: size * 0.21, lw: 1.3, alpha: 0.14 },
      { r: size * 0.30, lw: 1.0, alpha: 0.09 },
      { r: size * 0.40, lw: 1.1, alpha: 0.11 },
      { r: size * 0.47, lw: 0.85, alpha: 0.05 },
    ];
    for (const ring of rings) {
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(9, 9, 11, ${ring.alpha})`;
      ctx.lineWidth = ring.lw;
      ctx.stroke();
    }

    // 24 precision perimeter calibration ticks
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const isMajor = i % 6 === 0;
      const rIn = size * (isMajor ? 0.375 : 0.39);
      const rOut = size * 0.405;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.strokeStyle = `rgba(9, 9, 11, ${isMajor ? 0.18 : 0.09})`;
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.stroke();
    }

    // Fine cardinal datum hairlines stopping outside robot radius
    const gapIn = size * 0.22;
    const gapOut = size * 0.44;
    ctx.strokeStyle = 'rgba(9, 9, 11, 0.08)';
    ctx.lineWidth = 1;
    const axes: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [ax, ay] of axes) {
      ctx.beginPath();
      ctx.moveTo(cx + ax * gapIn, cy + ay * gapIn);
      ctx.lineTo(cx + ax * gapOut, cy + ay * gapOut);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildRealisticCleaningPath(
  width: number,
  height: number,
  vacDiameter: number
): { samples: PathSample[]; totalLength: number; laneSpacing: number } {
  const topY = Math.max(40, vacDiameter * 0.52);
  const bottomY = Math.min(height - 40, height - vacDiameter * 0.52);

  const spanY = Math.max(180, bottomY - topY);
  const idealSpacing = Math.max(76, vacDiameter * 0.92);
  const lanes = Math.max(4, Math.min(9, Math.round(spanY / idealSpacing) + 1));
  const stepY = spanY / (lanes - 1);
  const turnRadius = stepY / 2;
  const marginX = Math.min(
    width * 0.34,
    Math.max(44, vacDiameter * 0.52, turnRadius + vacDiameter * 0.34)
  );

  const rawPoints: { x: number; y: number }[] = [];

  const pushLine = (x1: number, y1: number, x2: number, y2: number) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(4, Math.ceil(len / 8));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      rawPoints.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t });
    }
  };

  const pushArc = (
    cx: number,
    cy: number,
    r: number,
    startRad: number,
    endRad: number
  ) => {
    const arcLen = Math.abs(endRad - startRad) * r;
    const steps = Math.max(16, Math.ceil(arcLen / 5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const rad = startRad + (endRad - startRad) * t;
      rawPoints.push({ x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r });
    }
  };

  pushLine(width + vacDiameter * 0.95, topY, width - marginX, topY);

  for (let i = 0; i < lanes; i++) {
    const y = topY + i * stepY;
    const goingRightToLeft = i % 2 === 0;
    const startX = goingRightToLeft ? width - marginX : marginX;
    const endX = goingRightToLeft ? marginX : width - marginX;

    pushLine(startX, y, endX, y);

    if (i < lanes - 1) {
      const cy = y + turnRadius;
      if (goingRightToLeft) {
        pushArc(marginX, cy, turnRadius, -Math.PI / 2, -Math.PI * 1.5);
      } else {
        pushArc(width - marginX, cy, turnRadius, -Math.PI / 2, Math.PI / 2);
      }
    }
  }

  const lastEnd = rawPoints[rawPoints.length - 1];
  const lastWasRightToLeft = (lanes - 1) % 2 === 0;
  const centerX = width / 2;
  const centerY = height / 2;
  const p0 = { x: lastEnd.x, y: lastEnd.y };
  const p1 = {
    x: lastWasRightToLeft ? marginX - 24 : width - marginX + 24,
    y: Math.min(height - 34, lastEnd.y - 28),
  };
  const p2 = { x: centerX, y: centerY + 130 };
  const p3 = { x: centerX, y: centerY };

  const bezSteps = 56;
  for (let s = 0; s <= bezSteps; s++) {
    const t = s / bezSteps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0.x +
      3 * mt * mt * t * p1.x +
      3 * mt * t * t * p2.x +
      t * t * t * p3.x;
    const y =
      mt * mt * mt * p0.y +
      3 * mt * mt * t * p1.y +
      3 * mt * t * t * p2.y +
      t * t * t * p3.y;
    rawPoints.push({ x, y });
  }

  const samples: PathSample[] = [];
  let totalLength = 0;

  for (let i = 0; i < rawPoints.length; i++) {
    const curr = rawPoints[i];
    const prev = rawPoints[Math.max(0, i - 1)];
    const next = rawPoints[Math.min(rawPoints.length - 1, i + 1)];

    if (i > 0) {
      totalLength += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    }

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

    samples.push({ x: curr.x, y: curr.y, angle, dist: totalLength, curvature: 0 });
  }

  for (let i = 0; i < samples.length; i++) {
    const a = samples[Math.max(0, i - 5)];
    const b = samples[Math.min(samples.length - 1, i + 5)];
    const dDist = Math.max(1, b.dist - a.dist);
    const dAng = Math.abs(((b.angle - a.angle + 540) % 360) - 180);
    samples[i].curvature = dAng / dDist;
  }

  return { samples, totalLength, laneSpacing: stepY };
}

function samplePathAtDistance(
  samples: PathSample[],
  targetDist: number
): { x: number; y: number; angle: number; curvature: number } {
  if (samples.length === 0) return { x: 0, y: 0, angle: 0, curvature: 0 };
  if (targetDist <= 0) return samples[0];
  const last = samples[samples.length - 1];
  if (targetDist >= last.dist) return last;

  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].dist <= targetDist) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.dist - a.dist || 1;
  const t = (targetDist - a.dist) / span;
  const diff = ((b.angle - a.angle + 540) % 360) - 180;

  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle + diff * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
  };
}

interface ChoreographedHeroProps {
  finish?: VacuumFinish;
}

const REST_YAW_DEG = 42;
const DOCK_YAW_DEG = 34;
const FLOOR_TRAVEL_Z = 14.0;
const CLEANING_PITCH_DEG = 24;
const HERO_PITCH_DEG = 64;
const DOCK_PITCH_DEG = 68;
const CAMERA_FOV_DEG = 28;

interface DockCycleMeta {
  id: DockCycleMode;
  label: string;
  telemetry: string;
  headline: string;
  detail: string;
}

const DOCK_CYCLES: readonly DockCycleMeta[] = [
  {
    id: 'idle',
    label: 'Standby',
    telemetry: 'Docked · Sealed Bay',
    headline: 'Seamless monolith at rest',
    detail: 'Magnetic rear contacts maintain peak charge under the cantilevered overhang.',
  },
  {
    id: 'empty',
    label: '18k Pa Empty',
    telemetry: '10 s Cyclone · 2.5 L Bag',
    headline: 'Dual-channel dust evacuation',
    detail: 'High-velocity suction clears the robot bin upward into a sealed antimicrobial bag.',
  },
  {
    id: 'wash',
    label: '75 °C Wash',
    telemetry: '75 °C Jets · 45 °C Dry',
    headline: 'Pressurized thermal pad care',
    detail: 'Heated water jets scrub both rotary microfiber pads clean inside the sculpted tray.',
  },
  {
    id: 'xray',
    label: 'Cutaway',
    telemetry: '4.0 L Dual Tanks · Internal',
    headline: 'Hinged top reservoir access',
    detail: 'Twin 4.0 L clean and recovery tanks sit suspended above the cyclone manifold.',
  },
] as const;

const AnimatedMetric: React.FC<{
  target: number;
  suffix: string;
  formatComma?: boolean;
}> = ({ target, suffix, formatComma = false }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const duration = 1150;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(target * eased));
      if (t < 1) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inView, target]);

  const formatted = formatComma ? display.toLocaleString('en-US') : String(display);
  return (
    <span ref={ref}>
      {formatted} {suffix}
    </span>
  );
};

export const ChoreographedHero: React.FC<ChoreographedHeroProps> = ({
  finish = 'obsidian',
}) => {
  const containerRef = useRef<HTMLElement>(null);
  const dockSectionRef = useRef<HTMLElement>(null);
  const headlineBoxRef = useRef<HTMLDivElement>(null);
  const dockTargetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const webglMountRef = useRef<HTMLDivElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const [phase, setPhase] = useState<HeroPhase>('intro');
  const [wordIndex, setWordIndex] = useState(0);
  const [introRunId, setIntroRunId] = useState(0);
  const [lettersVisible, setLettersVisible] = useState(false);
  const [wordPopped, setWordPopped] = useState(false);
  const [activeFinish, setActiveFinish] = useState<VacuumFinish>(finish);
  const [inspectionMode, setInspectionMode] = useState<InspectionMode>('studio');
  const [dockCycle, setDockCycle] = useState<DockCycleMode>('idle');
  const [mopLifted, setMopLifted] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [dockOverlayVisible, setDockOverlayVisible] = useState(true);
  const [inspectorVisible, setInspectorVisible] = useState(true);
  const [selectedComponentId, setSelectedComponentId] = useState<VacuumComponentId | null>(null);
  const [hoveredComponentId, setHoveredComponentId] = useState<VacuumComponentId | null>(null);
  const [showFloorHint, setShowFloorHint] = useState(true);
  const [inEveningRoom, setInEveningRoom] = useState(false);

  const particlesRef = useRef<Particle[]>([]);
  const trailRef = useRef<TrailPoint[]>([]);
  const phaseRef = useRef<HeroPhase>('intro');
  const forceIntroRef = useRef(false);
  const restartingToTopRef = useRef(false);
  const replayFallbackTimerRef = useRef<number | null>(null);
  const finishRef = useRef<VacuumFinish>(finish);
  const inspectionModeRef = useRef<InspectionMode>('studio');
  const dockCycleRef = useRef<DockCycleMode>('idle');
  const mopLiftedRef = useRef(false);
  const lastDockOverlayVisibleRef = useRef(true);
  const lastInspectorVisibleRef = useRef(true);
  const lastEveningRoomRef = useRef(false);
  const selectedComponentRef = useRef<VacuumComponentId | null>(null);
  const hoveredComponentRef = useRef<VacuumComponentId | null>(null);
  const pointerClientRef = useRef<{ x: number; y: number } | null>(null);
  const clickPickQueueRef = useRef<{ x: number; y: number } | null>(null);
  const selectedPinRef = useRef<HTMLDivElement>(null);
  const hoverPinRef = useRef<HTMLDivElement>(null);
  const heroDimRef = useRef<HTMLDivElement>(null);
  const heroSeamBridgeRef = useRef<HTMLDivElement>(null);
  const heroHintRef = useRef<HTMLParagraphElement>(null);
  const acousticEngineRef = useRef<VacuumAcousticEngine | null>(null);
  const animParamsRef = useRef({
    explode: 0,
    xray: 0,
    lidar: 0,
    tof: 0,
    mopLift: 0,
    dockZoom: 0,
  });
  const floorClickQueueRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const sandboxRef = useRef({
    active: false,
    state: 'returning' as 'to_target' | 'returning',
    worldX: 0,
    worldZ: 0,
    targetX: 0,
    targetZ: 0,
    yawDeg: REST_YAW_DEG,
    waitSec: 0,
  });
  const rigRef = useRef<XiaomiVacuumRig | null>(null);
  const baseStationRef = useRef<XiaomiBaseStationRig | null>(null);
  const pointerTiltRef = useRef({ targetX: 0, targetY: 0, currX: 0, currY: 0 });
  const scrollDockRef = useRef({ curr: 0, target: 0 });

  const vacStateRef = useRef({
    x: 0,
    y: 0,
    smoothedAngle: -90,
    cleaningDiameter: 118,
    visible: false,
    distTraveled: 0,
    currentSpeed: 0,
    lastTrailDist: -100,
    centerStartTime: 0,
    startAngleAtCenter: 0,
    startWorldX: 0,
    startWorldZ: 0,
    pitchDeg: CLEANING_PITCH_DEG,
    camDist: 18,
  });

  const pathDataRef = useRef<{
    samples: PathSample[];
    totalLength: number;
    vacDiameter: number;
    laneSpacing: number;
  }>({ samples: [], totalLength: 0, vacDiameter: 118, laneSpacing: 130 });

  useEffect(() => {
    phaseRef.current = phase;
    if (phase === 'revealed') {
      forceIntroRef.current = false;
    }
  }, [phase]);

  useEffect(() => {
    setActiveFinish(finish);
  }, [finish]);

  useEffect(() => {
    finishRef.current = activeFinish;
    rigRef.current?.setFinish(activeFinish);
    baseStationRef.current?.setFinish(activeFinish);
  }, [activeFinish]);

  useEffect(() => {
    inspectionModeRef.current = inspectionMode;
    if (inspectionMode !== 'exploded') {
      selectedComponentRef.current = null;
      hoveredComponentRef.current = null;
      clickPickQueueRef.current = null;
      setSelectedComponentId(null);
      setHoveredComponentId(null);
    }
  }, [inspectionMode]);

  useEffect(() => {
    selectedComponentRef.current = selectedComponentId;
  }, [selectedComponentId]);

  useEffect(() => {
    dockCycleRef.current = dockCycle;
  }, [dockCycle]);

  useEffect(() => {
    mopLiftedRef.current = mopLifted;
  }, [mopLifted]);

  const { scrollYProgress: dockScrollProgress } = useScroll({
    target: dockSectionRef,
    offset: ['start end', 'end start'],
  });
  const dockContentY = useTransform(dockScrollProgress, [0, 0.45, 1], ['22px', '0px', '-14px']);

  useEffect(() => {
    const engine = new VacuumAcousticEngine();
    acousticEngineRef.current = engine;
    return () => {
      engine.dispose();
      acousticEngineRef.current = null;
    };
  }, []);

  const spawnBlastFromLetters = useCallback((letterCount: number) => {
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const centerX = containerRect.width / 2;
    const centerY = containerRect.height / 2;

    const minDim = Math.min(containerRect.width, containerRect.height);
    const diagDim = Math.hypot(containerRect.width, containerRect.height);
    const dimScale = THREE.MathUtils.clamp(minDim / 860, 0.46, 1.32);
    const spreadScale = THREE.MathUtils.clamp(diagDim / 1100, 0.68, 1.55);

    const newParticles: Particle[] = [];

    letterRefs.current.slice(0, letterCount).forEach((el) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const lx = rect.left - containerRect.left + rect.width / 2;
      const ly = rect.top - containerRect.top + rect.height / 2;

      const count = Math.round(34 + 14 * dimScale);
      for (let i = 0; i < count; i++) {
        const px = rect.left - containerRect.left + Math.random() * Math.max(8, rect.width);
        const py = rect.top - containerRect.top + Math.random() * Math.max(12, rect.height);

        const baseAngle = Math.atan2(ly - centerY, lx - centerX);
        const angle = baseAngle + (Math.random() - 0.5) * Math.PI * 1.85;
        const speed = (380 + Math.pow(Math.random(), 0.68) * 1750) * spreadScale;

        newParticles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: (2.8 + Math.random() * 4.4) * THREE.MathUtils.clamp(dimScale * 1.08, 0.78, 1.35),
          aspect: 0.78 + Math.random() * 0.95,
          angle: Math.random() * Math.PI * 2,
          vAngle: (Math.random() - 0.5) * 12,
          color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)],
          alpha: 0.62 + Math.random() * 0.36,
          sucked: false,
          scale: 1,
        });
      }
    });

    particlesRef.current.push(...newParticles);
  }, []);

  const skipToReveal = useCallback(() => {
    if (replayFallbackTimerRef.current !== null) {
      window.clearTimeout(replayFallbackTimerRef.current);
      replayFallbackTimerRef.current = null;
    }
    restartingToTopRef.current = false;
    forceIntroRef.current = false;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    particlesRef.current = [];
    trailRef.current = [];
    vacStateRef.current.x = rect.width / 2;
    vacStateRef.current.y = rect.height / 2;
    vacStateRef.current.smoothedAngle = REST_YAW_DEG;
    vacStateRef.current.visible = true;
    vacStateRef.current.pitchDeg = HERO_PITCH_DEG;
    if (webglMountRef.current) {
      webglMountRef.current.style.visibility = 'visible';
    }
    setLettersVisible(false);
    setWordPopped(false);
    setPhase('revealed');
  }, []);

  const beginFreshIntro = useCallback(() => {
    if (replayFallbackTimerRef.current !== null) {
      window.clearTimeout(replayFallbackTimerRef.current);
      replayFallbackTimerRef.current = null;
    }
    restartingToTopRef.current = false;
    forceIntroRef.current = true;
    if (window.scrollY > 4) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    particlesRef.current = [];
    trailRef.current = [];
    letterRefs.current = [];
    scrollDockRef.current = { curr: 0, target: 0 };
    pointerTiltRef.current = { targetX: 0, targetY: 0, currX: 0, currY: 0 };
    floorClickQueueRef.current = null;
    sandboxRef.current = {
      active: false,
      state: 'returning',
      worldX: 0,
      worldZ: 0,
      targetX: 0,
      targetZ: 0,
      yawDeg: REST_YAW_DEG,
      waitSec: 0,
    };
    animParamsRef.current = { explode: 0, xray: 0, lidar: 0, tof: 0, mopLift: 0, dockZoom: 0 };
    selectedComponentRef.current = null;
    hoveredComponentRef.current = null;
    pointerClientRef.current = null;
    clickPickQueueRef.current = null;
    if (selectedPinRef.current) selectedPinRef.current.style.opacity = '0';
    if (hoverPinRef.current) hoverPinRef.current.style.opacity = '0';
    setSelectedComponentId(null);
    setHoveredComponentId(null);
    setInspectionMode('studio');
    setDockCycle('idle');
    setMopLifted(false);
    lastEveningRoomRef.current = false;
    setInEveningRoom(false);
    vacStateRef.current.visible = false;
    vacStateRef.current.distTraveled = 0;
    vacStateRef.current.currentSpeed = 0;
    vacStateRef.current.lastTrailDist = -100;
    vacStateRef.current.pitchDeg = CLEANING_PITCH_DEG;
    if (rigRef.current) {
      rigRef.current.setExplode(0);
      rigRef.current.setXRay(0);
      rigRef.current.setMopLift(0);
      rigRef.current.root.visible = false;
    }
    if (baseStationRef.current) {
      baseStationRef.current.setEvening(0);
      baseStationRef.current.setCycle('idle', 0, 0, 0);
      baseStationRef.current.root.visible = false;
    }
    if (webglMountRef.current) {
      webglMountRef.current.style.visibility = 'visible';
    }
    setLettersVisible(false);
    setWordPopped(false);
    setWordIndex(0);
    setIntroRunId((n) => n + 1);
    setPhase('intro');
  }, []);

  const restartIntro = useCallback(() => {
    if (replayFallbackTimerRef.current !== null) {
      window.clearTimeout(replayFallbackTimerRef.current);
      replayFallbackTimerRef.current = null;
    }
    if (window.scrollY <= 24) {
      beginFreshIntro();
      return;
    }
    restartingToTopRef.current = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    replayFallbackTimerRef.current = window.setTimeout(() => {
      if (restartingToTopRef.current) {
        beginFreshIntro();
      }
    }, 1350);
  }, [beginFreshIntro]);

  useEffect(() => {
    return () => {
      if (replayFallbackTimerRef.current !== null) {
        window.clearTimeout(replayFallbackTimerRef.current);
        replayFallbackTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      skipToReveal();
    }
  }, [skipToReveal]);

  // If user starts scrolling down (or loads already scrolled), reveal immediately so docking responds
  useEffect(() => {
    const onScroll = () => {
      if (restartingToTopRef.current) {
        if (window.scrollY <= 24) {
          beginFreshIntro();
        }
        return;
      }
      if (phaseRef.current !== 'revealed' && window.scrollY > window.innerHeight * 0.14) {
        skipToReveal();
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [beginFreshIntro, skipToReveal]);

  // Intro word reveal -> pop -> scatter -> littered
  useEffect(() => {
    if (phase !== 'intro') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches && !forceIntroRef.current) return;

    const currentWord = INTRO_WORDS[wordIndex];
    if (!currentWord) return;

    const timers: number[] = [];

    setLettersVisible(false);
    setWordPopped(false);

    timers.push(
      window.setTimeout(() => {
        setLettersVisible(true);
      }, 90)
    );

    const staggerMs = 92;
    const fadeDurationMs = 640;
    const holdAfterFadeMs = 420;
    const popAt = 90 + (currentWord.length - 1) * staggerMs + fadeDurationMs + holdAfterFadeMs;

    timers.push(
      window.setTimeout(() => {
        spawnBlastFromLetters(currentWord.length);
        setWordPopped(true);
      }, popAt)
    );

    const nextWordDelay = popAt + 640;
    timers.push(
      window.setTimeout(() => {
        if (wordIndex < INTRO_WORDS.length - 1) {
          setWordIndex((idx) => idx + 1);
        } else {
          setPhase('littered');
        }
      }, nextWordDelay)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [phase, wordIndex, introRunId, spawnBlastFromLetters]);

  // Calm pause while littered before vacuum glides in from top-right corner
  useEffect(() => {
    if (phase !== 'littered') return;
    const t = window.setTimeout(() => {
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const cleaningDiameter = getCleaningDiameter(rect.width, rect.height);

        const table = buildRealisticCleaningPath(rect.width, rect.height, cleaningDiameter);
        pathDataRef.current = { ...table, vacDiameter: cleaningDiameter };

        const startSample = table.samples[0];
        vacStateRef.current.x = startSample.x;
        vacStateRef.current.y = startSample.y;
        vacStateRef.current.smoothedAngle = startSample.angle;
        vacStateRef.current.cleaningDiameter = cleaningDiameter;
        vacStateRef.current.visible = true;
        vacStateRef.current.distTraveled = 0;
        vacStateRef.current.currentSpeed = Math.max(140, cleaningDiameter * 1.55);
        vacStateRef.current.lastTrailDist = -100;
        vacStateRef.current.pitchDeg = CLEANING_PITCH_DEG;
      }
      setPhase('cleaning');
    }, 1150);

    return () => window.clearTimeout(t);
  }, [phase]);

  // Subtle interactive mouse tilt + 3D component hover raycast during Exploded mode
  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || phaseRef.current !== 'revealed') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerTiltRef.current.targetX = nx * 8;
    pointerTiltRef.current.targetY = ny * 4;

    if (inspectionModeRef.current === 'exploded') {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, header, input, aside, [data-inspector-ui]')) {
        pointerClientRef.current = null;
      } else {
        pointerClientRef.current = { x: e.clientX, y: e.clientY };
      }
    } else {
      pointerClientRef.current = null;
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    pointerTiltRef.current.targetX = 0;
    pointerTiltRef.current.targetY = 0;
    pointerClientRef.current = null;
  }, []);

  const handleDockSectionPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || phaseRef.current !== 'revealed') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerTiltRef.current.targetX = nx * 7.5;
    pointerTiltRef.current.targetY = ny * 3.5;
  }, []);

  const handleDockCycleChange = useCallback((nextCycle: DockCycleMode) => {
    setDockCycle(nextCycle);
    acousticEngineRef.current?.playMechanicalClick(nextCycle === 'idle' ? 420 : 620);
  }, []);

  const handleCycleNextDockMode = useCallback(() => {
    setDockCycle((prev) => {
      const idx = DOCK_CYCLES.findIndex((c) => c.id === prev);
      const next = DOCK_CYCLES[(idx + 1) % DOCK_CYCLES.length].id;
      acousticEngineRef.current?.playMechanicalClick(next === 'idle' ? 420 : 620);
      return next;
    });
  }, []);

  const handleModeChange = useCallback((nextMode: InspectionMode) => {
    setInspectionMode(nextMode);
    if (nextMode === 'exploded' && window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    acousticEngineRef.current?.playMechanicalClick(nextMode === 'studio' ? 420 : 640);
  }, []);

  const handleSelectComponent = useCallback((id: VacuumComponentId | null) => {
    selectedComponentRef.current = id;
    setSelectedComponentId(id);
    acousticEngineRef.current?.playMechanicalClick(id ? 620 : 440);
  }, []);

  const handleFinishChange = useCallback((nextFinish: VacuumFinish) => {
    setActiveFinish(nextFinish);
    acousticEngineRef.current?.playMechanicalClick(520);
  }, []);

  const handleToggleMopLift = useCallback(() => {
    setMopLifted((prev) => {
      acousticEngineRef.current?.playMechanicalClick(prev ? 380 : 720);
      return !prev;
    });
  }, []);

  const handleToggleAudio = useCallback(async () => {
    const engine = acousticEngineRef.current;
    if (!engine) return;
    const next = !audioEnabled;
    await engine.setEnabled(next);
    setAudioEnabled(next);
  }, [audioEnabled]);

  const handleHeroFloorClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    if (phaseRef.current !== 'revealed' || window.scrollY > 100) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, header, input, aside, [data-inspector-ui]')) return;

    // In Exploded view, clicks select & inspect 3D components instead of dropping litter
    if (inspectionModeRef.current === 'exploded') {
      clickPickQueueRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const clickX = THREE.MathUtils.clamp(e.clientX - rect.left, 28, Math.max(29, rect.width - 28));
    const clickY = THREE.MathUtils.clamp(e.clientY - rect.top, 28, Math.max(29, rect.height - 28));

    // Snap gentle trackpad nudge back to 0 so sandbox sweep runs unhindered
    if (window.scrollY > 2) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const burst: Particle[] = [];
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 190;
      burst.push({
        x: clickX + (Math.random() - 0.5) * 14,
        y: clickY + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.2 + Math.random() * 3.8,
        aspect: 0.78 + Math.random() * 0.9,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 10,
        color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)],
        alpha: 0.72 + Math.random() * 0.25,
        sucked: false,
        scale: 1,
      });
    }
    particlesRef.current.push(...burst);
    floorClickQueueRef.current = { clientX: rect.left + clickX, clientY: rect.top + clickY };
    setShowFloorHint(false);
    acousticEngineRef.current?.playMechanicalClick(490);
  }, []);

  // Unified 60fps 2D Particle + Three.js PBR WebGL Rendering Loop
  useEffect(() => {
    const canvas2d = canvasRef.current;
    const container = containerRef.current;
    const webglMount = webglMountRef.current;
    if (!canvas2d || !container || !webglMount) return;

    const ctx2d = canvas2d.getContext('2d');
    if (!ctx2d) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    webglMount.innerHTML = '';
    webglMount.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.pointerEvents = 'none';

    const scene = new THREE.Scene();
    const sceneFog = new THREE.FogExp2(0x09090b, 0);
    scene.fog = sceneFog;
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Studio 3-point softbox & rim strip lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xdbe2ea, 0.68);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffdf8, 2.45);
    keyLight.position.set(-4.2, 9.2, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -2.6;
    keyLight.shadow.camera.right = 2.6;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 6;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xf4f7fb, 1.9);
    rimLight.position.set(5.2, 4.8, -5.8);
    scene.add(rimLight);

    // Evening room warm 2700K architectural ceiling bounce spotlight (high & wide for sculptural shadows without floor hotspots)
    const eveningKeySpot = new THREE.SpotLight(0xffcb8c, 0, 18, Math.PI / 3.0, 1.0, 0.95);
    eveningKeySpot.castShadow = !isSoftwareGl;
    eveningKeySpot.shadow.mapSize.width = 1024;
    eveningKeySpot.shadow.mapSize.height = 1024;
    eveningKeySpot.shadow.camera.near = 0.8;
    eveningKeySpot.shadow.camera.far = 16;
    eveningKeySpot.shadow.bias = -0.0005;
    eveningKeySpot.shadow.normalBias = 0.025;
    eveningKeySpot.shadow.radius = 5;
    scene.add(eveningKeySpot);
    scene.add(eveningKeySpot.target);

    // Evening room atelier floor lamp warm bulb pool & wall-wash (positioned inside the spun shade)
    const eveningSconceLight = new THREE.PointLight(0xffb469, 0, 11, 1.5);
    scene.add(eveningSconceLight);

    // Cantilevered dock bay downlight illuminating docked robot & sculpted floor tray
    const dockBayGlowLight = new THREE.PointLight(0xfbd38d, 0, 4.5, 1.55);
    scene.add(dockBayGlowLight);

    // Transparent floor shadow receiver
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.08 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Architectural studio floor calibration scale ring beneath Hero vacuum
    const floorScaleTex = createStudioFloorScaleTexture();
    const floorScaleGeo = new THREE.PlaneGeometry(5.6, 5.6);
    floorScaleGeo.rotateX(-Math.PI / 2);
    const floorScaleMat = new THREE.MeshBasicMaterial({
      map: floorScaleTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const floorScaleMesh = new THREE.Mesh(floorScaleGeo, floorScaleMat);
    floorScaleMesh.position.set(0, 0.001, 0);
    floorScaleMesh.renderOrder = 1;
    scene.add(floorScaleMesh);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const rig = createXiaomiVacuumModel(finishRef.current, maxAniso);
    rigRef.current = rig;
    rig.root.visible = false;
    scene.add(rig.root);

    const baseStation = createXiaomiBaseStationModel(finishRef.current, maxAniso);
    baseStationRef.current = baseStation;
    baseStation.root.visible = false;
    scene.add(baseStation.root);

    const eveningRoom = createEveningRoomStage(maxAniso);
    scene.add(eveningRoom.group);

    const spatialLidar = createSpatialLidarRig();
    scene.add(spatialLidar.group);

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.1, 160);
    const onContextLost = (ev: Event) => ev.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const getCleaningCamDist = (heightPx: number, cleanDiamPx: number) => {
      const fovRad = (CAMERA_FOV_DEG * Math.PI) / 180;
      return (2.0 * heightPx) / (cleanDiamPx * 2 * Math.tan(fovRad / 2));
    };

    const getHeroStageMetrics = (widthPx: number, heightPx: number) => {
      const box = headlineBoxRef.current;
      const headlineBottom = box
        ? box.offsetTop + box.offsetHeight
        : heightPx * 0.25;
      const availTop = headlineBottom + Math.max(16, heightPx * 0.03);
      const availBottom = heightPx - Math.max(16, heightPx * 0.04);
      const availH = Math.max(130, availBottom - availTop);
      const heroCenterY = availTop + availH * 0.5;
      const targetHeroPx = THREE.MathUtils.clamp(
        Math.min(widthPx * 0.64, availH * 0.8),
        125,
        420
      );
      const fovRad = (CAMERA_FOV_DEG * Math.PI) / 180;
      const heroCamDist = (2.0 * heightPx) / (targetHeroPx * 2 * Math.tan(fovRad / 2));

      const heroPitchRad = (HERO_PITCH_DEG * Math.PI) / 180;
      camera.position.set(
        0,
        Math.cos(heroPitchRad) * heroCamDist,
        Math.sin(heroPitchRad) * heroCamDist
      );
      camera.lookAt(0, 0.38, 0);
      camera.updateMatrixWorld();

      _ndc.set(0, -(heroCenterY / heightPx) * 2 + 1);
      _raycaster.setFromCamera(_ndc, camera);
      let heroLookZ = 0;
      if (_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
        heroLookZ = -_hitPoint.z;
      }

      return { heroCamDist, heroLookZ };
    };

    const resize = () => {
      const heroRect = container.getBoundingClientRect();
      const vRect = webglMount.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas2d.width = Math.floor(heroRect.width * dpr);
      canvas2d.height = Math.floor(heroRect.height * dpr);
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (camera.view?.enabled) {
        camera.clearViewOffset();
      }
      camera.aspect = Math.max(0.1, vRect.width / Math.max(1, vRect.height));
      camera.updateProjectionMatrix();
      renderer.setSize(vRect.width, vRect.height, false);
      renderer.setPixelRatio(isSoftwareGl ? 1 : dpr);

      if (phaseRef.current === 'cleaning') {
        const prevTotal = Math.max(1, pathDataRef.current.totalLength);
        const ratio = THREE.MathUtils.clamp(vacStateRef.current.distTraveled / prevTotal, 0, 1);
        const nextDiameter = getCleaningDiameter(heroRect.width, heroRect.height);
        const table = buildRealisticCleaningPath(heroRect.width, heroRect.height, nextDiameter);
        pathDataRef.current = { ...table, vacDiameter: nextDiameter };
        vacStateRef.current.cleaningDiameter = nextDiameter;
        vacStateRef.current.distTraveled = ratio * table.totalLength;
      } else if (phaseRef.current === 'revealed') {
        vacStateRef.current.x = heroRect.width / 2;
        vacStateRef.current.y = heroRect.height / 2;
      }
    };

    resize();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    window.addEventListener('resize', resize);

    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              timeoutId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              timeoutId = window.setTimeout(cb, 50);
            }
          };
          timeoutId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // fallback below
      }
      timeoutId = window.setTimeout(cb, 50);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const rect = container.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      const vRect = webglMount.getBoundingClientRect();
      const vWidth = Math.max(1, vRect.width);
      const vHeight = Math.max(1, vRect.height);

      ctx2d.clearRect(0, 0, width, height);

      // 1. Ephemeral swept-floor polish wake
      const trails = trailRef.current;
      for (let i = trails.length - 1; i >= 0; i--) {
        trails[i].age += dt;
        if (trails[i].age > 2.6) {
          trails.splice(i, 1);
        }
      }
      if (trails.length > 1) {
        const wakeRadius = pathDataRef.current.vacDiameter * 0.36;
        for (let i = 1; i < trails.length; i++) {
          const prev = trails[i - 1];
          const curr = trails[i];
          if (Math.hypot(curr.x - prev.x, curr.y - prev.y) > 48) continue;
          const life = Math.max(0, 1 - curr.age / 2.6);
          ctx2d.beginPath();
          ctx2d.moveTo(prev.x, prev.y);
          ctx2d.lineTo(curr.x, curr.y);
          ctx2d.strokeStyle = `rgba(255, 255, 255, ${life * 0.72})`;
          ctx2d.lineWidth = wakeRadius * 2;
          ctx2d.lineCap = 'round';
          ctx2d.stroke();
        }
      }

      if (camera.view?.enabled) {
        camera.clearViewOffset();
      }

      // 3. Advance cleaning / centering / hero + scroll-to-dock 3D choreography
      const vac = vacStateRef.current;
      const currentPhase = phaseRef.current;
      const cleanDiamPx = getCleaningDiameter(width, height);
      const cleanCamDist = getCleaningCamDist(vHeight, cleanDiamPx);
      const { heroCamDist, heroLookZ } =
        currentPhase === 'cleaning' || currentPhase === 'centering' || currentPhase === 'revealed'
          ? getHeroStageMetrics(vWidth, vHeight)
          : { heroCamDist: 16, heroLookZ: 0 };

      if (currentPhase !== 'revealed' && webglMountRef.current) {
        webglMountRef.current.style.visibility = 'visible';
      }

      if (currentPhase === 'cleaning') {
        baseStation.root.visible = false;
        const { samples, totalLength, vacDiameter, laneSpacing } = pathDataRef.current;

        const lookahead = samplePathAtDistance(samples, vac.distTraveled + 42);
        const currentPose = samplePathAtDistance(samples, vac.distTraveled);
        const turnFactor = Math.min(1, Math.max(currentPose.curvature, lookahead.curvature) * 1.55);
        const remainingDist = totalLength - vac.distTraveled;
        const approachFactor = remainingDist < 240 ? Math.max(0.24, remainingDist / 240) : 1;

        const baseCruise = Math.min(540, Math.max(380, totalLength / 11.2));
        const targetSpeed = baseCruise * (1 - turnFactor * 0.58) * approachFactor;
        vac.currentSpeed += (targetSpeed - vac.currentSpeed) * Math.min(1, dt * 5.5);
        vac.distTraveled += vac.currentSpeed * dt;

        const pose = samplePathAtDistance(samples, vac.distTraveled);
        vac.x = pose.x;
        vac.y = pose.y;

        const angleDiff = ((pose.angle - vac.smoothedAngle + 540) % 360) - 180;
        vac.smoothedAngle += angleDiff * Math.min(1, dt * 8.5);
        vac.pitchDeg = CLEANING_PITCH_DEG;
        vac.camDist = cleanCamDist;

        // Spin 3D side brush, internal LiDAR emitter & brushless impeller
        rig.sideBrushGroup.rotation.y -= dt * 10.5;
        rig.lidarSpinner.rotation.y += dt * 7.5;
        rig.impellerSpinner.rotation.y += dt * 36;
        rig.setExplode(0);
        rig.setXRay(0);
        rig.setMopLift(0);
        baseStation.setXRay(0);
        acousticEngineRef.current?.setActivityLevel(0.85);

        // Place camera in cleaning overhead-pitch pose
        const pitchRad = (vac.pitchDeg * Math.PI) / 180;
        camera.position.set(0, Math.cos(pitchRad) * vac.camDist, Math.sin(pitchRad) * vac.camDist);
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();

        // Map screen pixel (vac.x, vac.y) onto exact y = 0 world floor plane
        const vacViewportX = rect.left + vac.x - vRect.left;
        const vacViewportY = rect.top + vac.y - vRect.top;
        _ndc.set((vacViewportX / vWidth) * 2 - 1, -(vacViewportY / vHeight) * 2 + 1);
        _raycaster.setFromCamera(_ndc, camera);
        if (_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
          rig.root.position.set(_hitPoint.x, 0, _hitPoint.z);
        }
        rig.root.rotation.y = -(vac.smoothedAngle * Math.PI) / 180;
        rig.root.visible = true;
        rig.root.updateMatrixWorld(true);

        rig.lidarSpinner.getWorldPosition(_lidarWorld);
        spatialLidar.update({
          turretX: _lidarWorld.x,
          turretZ: _lidarWorld.z,
          scanAngleRad: rig.lidarSpinner.rotation.y,
          robotYawRad: rig.root.rotation.y,
          intensity: 0.34,
          tofIntensity: 0.55,
          timeSec: now * 0.001,
        });

        // Keep shadow camera centered around moving robot
        keyLight.position.set(rig.root.position.x - 4.5, 9.5, rig.root.position.z + 5.5);
        keyLight.target.position.copy(rig.root.position);

        if (vac.distTraveled - vac.lastTrailDist >= 10) {
          vac.lastTrailDist = vac.distTraveled;
          trails.push({ x: vac.x, y: vac.y, age: 0 });
        }

        // Exact screen-space coordinates of the 3D side brush for realistic particle flicking
        rig.sideBrushGroup.getWorldPosition(_brushWorld);
        _brushProj.copy(_brushWorld).project(camera);
        const brushX = vRect.left + (_brushProj.x * 0.5 + 0.5) * vWidth - rect.left;
        const brushY = vRect.top + (-_brushProj.y * 0.5 + 0.5) * vHeight - rect.top;
        const brushRadius = cleanDiamPx * 0.46;

        const intakeX = vac.x;
        const intakeY = vac.y;
        const suctionRadius = Math.max(vacDiameter * 1.06, laneSpacing * 0.72);
        const airflowRadius = suctionRadius * 1.65;
        const sweepRatio = vac.distTraveled / Math.max(1, totalLength);

        const particles = particlesRef.current;
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];

          const bdx = p.x - brushX;
          const bdy = p.y - brushY;
          const bDist = Math.hypot(bdx, bdy);
          if (!p.sucked && bDist < brushRadius) {
            const toIntakeX = intakeX - p.x;
            const toIntakeY = intakeY - p.y;
            const toIntakeLen = Math.hypot(toIntakeX, toIntakeY) || 1;
            const flickStrength = 320 * (1 - bDist / brushRadius);
            p.vx += (toIntakeX / toIntakeLen) * flickStrength * dt * 7;
            p.vy += (toIntakeY / toIntakeLen) * flickStrength * dt * 7;
            p.vAngle += (Math.random() - 0.5) * 18 * dt * 7;
          }

          const dx = intakeX - p.x;
          const dy = intakeY - p.y;
          const dist = Math.hypot(dx, dy);

          if (dist < suctionRadius) {
            p.sucked = true;
          } else if (!p.sucked && dist < airflowRadius) {
            const edgeFactor = 1 - (dist - suctionRadius) / (airflowRadius - suctionRadius);
            p.vx += ((dx / (dist || 1)) * 54 + (Math.random() - 0.5) * 24) * edgeFactor * dt * 5;
            p.vy += ((dy / (dist || 1)) * 54 + (Math.random() - 0.5) * 24) * edgeFactor * dt * 5;
          } else if (!p.sucked && sweepRatio > 0.76) {
            const endPull = ((sweepRatio - 0.76) / 0.24) * 260;
            p.vx += (dx / (dist || 1)) * endPull * dt;
            p.vy += (dy / (dist || 1)) * endPull * dt;
          }

          if (p.sucked) {
            const norm = Math.max(0, 1 - Math.min(1, dist / suctionRadius));
            const pull = 8.5 + norm * 19;
            const invDist = 1 / (dist || 1);
            const tx = -dy * invDist;
            const ty = dx * invDist;

            p.x += dx * Math.min(1, dt * pull) + tx * norm * 52 * dt;
            p.y += dy * Math.min(1, dt * pull) + ty * norm * 52 * dt;
            p.angle += 11 * dt;

            const chassisEdge = cleanDiamPx * 0.44;
            if (dist < chassisEdge) {
              p.scale = Math.max(0.18, dist / chassisEdge);
              p.alpha *= Math.pow(0.04, dt);
            }

            if (dist < cleanDiamPx * 0.22 || p.alpha < 0.03) {
              particles.splice(i, 1);
            }
          }
        }

        if (vac.distTraveled >= totalLength) {
          particlesRef.current = [];
          vac.centerStartTime = now;
          vac.startAngleAtCenter = vac.smoothedAngle;
          vac.startWorldX = rig.root.position.x;
          vac.startWorldZ = rig.root.position.z;
          setPhase('centering');
        }
      } else if (currentPhase === 'centering') {
        baseStation.root.visible = false;
        spatialLidar.update({
          turretX: 0,
          turretZ: 0,
          scanAngleRad: rig.lidarSpinner.rotation.y,
          robotYawRad: rig.root.rotation.y,
          intensity: 0,
          tofIntensity: 0,
          timeSec: now * 0.001,
        });
        acousticEngineRef.current?.setActivityLevel(0.25);

        const elapsed = (now - vac.centerStartTime) / 1000;
        const duration = 1.65;
        const t = Math.min(1, elapsed / duration);
        const ease = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);

        vac.pitchDeg = CLEANING_PITCH_DEG + (HERO_PITCH_DEG - CLEANING_PITCH_DEG) * ease;
        vac.camDist = cleanCamDist + (heroCamDist - cleanCamDist) * ease;

        const angleDiff = ((REST_YAW_DEG - vac.startAngleAtCenter + 540) % 360) - 180;
        vac.smoothedAngle = vac.startAngleAtCenter + angleDiff * ease;

        rig.root.position.set(
          vac.startWorldX * (1 - ease),
          0,
          vac.startWorldZ * (1 - ease)
        );
        rig.root.rotation.y = -(vac.smoothedAngle * Math.PI) / 180;
        rig.root.visible = true;

        const pitchRad = (vac.pitchDeg * Math.PI) / 180;
        const centerLookZ = heroLookZ * ease;
        camera.position.set(
          0,
          Math.cos(pitchRad) * vac.camDist,
          centerLookZ + Math.sin(pitchRad) * vac.camDist
        );
        camera.lookAt(0, 0.38 * ease, centerLookZ);

        keyLight.position.set(-4.5, 9.5, 5.5);
        keyLight.target.position.set(0, 0, 0);

        if (t >= 1) {
          vac.smoothedAngle = REST_YAW_DEG;
          vac.pitchDeg = HERO_PITCH_DEG;
          setPhase('revealed');
        }
      } else if (currentPhase === 'revealed') {
        const pt = pointerTiltRef.current;
        pt.currX = THREE.MathUtils.damp(pt.currX, pt.targetX, 5, dt);
        pt.currY = THREE.MathUtils.damp(pt.currY, pt.targetY, 5, dt);

        const dockEl = dockTargetRef.current;
        const dockRect = dockEl
          ? dockEl.getBoundingClientRect()
          : {
              left: vWidth * 0.25,
              top: vHeight * 1.15,
              bottom: vHeight * 1.15 + 360,
              width: 380,
              height: 360,
            };

        // Ensure docking finishes while dockTargetRef is still cleanly visible inside short phone/landscape viewports
        const docMaxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const dockDocTop = window.scrollY + dockRect.top;
        const maxVisibleScrollForDock = Math.max(
          1,
          dockDocTop - Math.max(16, vHeight * 0.06)
        );
        const desiredDockScroll = Math.min(docMaxScroll, maxVisibleScrollForDock);
        const rawScrollP = THREE.MathUtils.clamp(window.scrollY / desiredDockScroll, 0, 1);
        const prevP = scrollDockRef.current.curr;
        scrollDockRef.current.target = rawScrollP;
        scrollDockRef.current.curr = THREE.MathUtils.damp(prevP, rawScrollP, 7.2, dt);
        const p = scrollDockRef.current.curr;
        const scrollSpeed = Math.abs(p - prevP) / Math.max(dt, 0.001);

        const fovHalfRad = (CAMERA_FOV_DEG * Math.PI) / 360;
        const heightFitDist =
          (4.35 * vHeight) /
          (Math.max(200, dockRect.height * 0.92) * 2 * Math.tan(fovHalfRad));
        const widthFitDist =
          (4.25 * vHeight) /
          (Math.max(220, Math.min(dockRect.width, vWidth * 0.9) * 0.92) *
            2 *
            Math.tan(fovHalfRad));
        const dockCamDist = Math.max(heroCamDist * 1.54, heightFitDist, widthFitDist);

        const floorTravelZ = Math.max(FLOOR_TRAVEL_Z, heroCamDist * 1.15);

        // Smoothly damp high-tech inspection states (LiDAR, X-Ray, Exploded, Mop Lift)
        const ap = animParamsRef.current;
        const mode = inspectionModeRef.current;
        const explodeScrollFade = 1 - smoothstep01(0.04, 0.35, p);
        ap.explode = THREE.MathUtils.damp(ap.explode, (mode === 'exploded' ? 1 : 0) * explodeScrollFade, 6.2, dt);
        ap.xray = THREE.MathUtils.damp(ap.xray, mode === 'xray' ? 1 : 0, 6.8, dt);
        ap.lidar = THREE.MathUtils.damp(ap.lidar, mode === 'lidar' ? 1 : 0, 6.2, dt);
        ap.mopLift = THREE.MathUtils.damp(ap.mopLift, mopLiftedRef.current ? 1 : 0, 8.5, dt);
        ap.dockZoom = THREE.MathUtils.damp(
          ap.dockZoom,
          dockCycleRef.current !== 'idle' && p > 0.6 ? 1 : 0,
          4.5,
          dt
        );

        rig.setExplode(ap.explode);
        const dockCombinedXRay = Math.max(
          ap.xray,
          dockCycleRef.current === 'xray' ? smoothstep01(0.62, 0.94, p) : 0
        );
        rig.setXRay(dockCombinedXRay);
        rig.setMopLift(ap.mopLift);

        const sb = sandboxRef.current;
        const tiltFade = THREE.MathUtils.clamp(1 - p * 4.5, 0, 1);
        const heroYaw = REST_YAW_DEG + pt.currX * tiltFade;
        const heroExplodePitch = HERO_PITCH_DEG - ap.explode * 11;
        const heroPitchDegNow = heroExplodePitch + pt.currY * tiltFade;
        const heroCamDistNow = heroCamDist * (1 + ap.explode * 0.28);
        const heroLookYNow = 0.38 + ap.explode * 0.44;

        const sandboxParticles = particlesRef.current;
        const isSandboxEligible = p <= 0.018;

        // Place Hero camera temporarily to solve click / particle-cluster floor raycasts cleanly
        if (
          (floorClickQueueRef.current && p <= 0.03) ||
          (isSandboxEligible && (sb.active || sandboxParticles.length > 0))
        ) {
          const heroPitchRad = (heroPitchDegNow * Math.PI) / 180;
          camera.position.set(
            0,
            Math.cos(heroPitchRad) * heroCamDistNow,
            heroLookZ + Math.sin(heroPitchRad) * heroCamDistNow
          );
          camera.lookAt(0, heroLookYNow, heroLookZ);
          camera.updateMatrixWorld();

          const raycastViewportToHeroFloor = (vpX: number, vpY: number) => {
            _ndc.set((vpX / vWidth) * 2 - 1, -(vpY / vHeight) * 2 + 1);
            _raycaster.setFromCamera(_ndc, camera);
            if (!_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
              const xEst = _raycaster.ray.origin.x + _raycaster.ray.direction.x * 16;
              _hitPoint.set(xEst, 0, -12);
            }
            return {
              x: THREE.MathUtils.clamp(_hitPoint.x, -9.5, 9.5),
              z: THREE.MathUtils.clamp(_hitPoint.z, -14.0, 5.0),
            };
          };

          if (floorClickQueueRef.current && p <= 0.03) {
            const { clientX, clientY } = floorClickQueueRef.current;
            const dest = raycastViewportToHeroFloor(clientX - vRect.left, clientY - vRect.top);
            sb.active = true;
            sb.state = 'to_target';
            sb.targetX = dest.x;
            sb.targetZ = dest.z;
            sb.waitSec = 0;
            floorClickQueueRef.current = null;
          } else if (isSandboxEligible && sandboxParticles.length > 0) {
            if (!sb.active || sb.state === 'returning') {
              sb.active = true;
              sb.state = 'to_target';
              sb.waitSec = 999; // pick nearest particle right away
            }
            const distToTarget = Math.hypot(sb.targetX - sb.worldX, sb.targetZ - sb.worldZ);
            if (distToTarget <= 0.22 || sb.waitSec > 0.14) {
              _activePos.set(sb.worldX, 0, sb.worldZ);
              _calloutProj.copy(_activePos).project(camera);
              const vacScreenX = vRect.left + (_calloutProj.x * 0.5 + 0.5) * vWidth - rect.left;
              const vacScreenY = vRect.top + (-_calloutProj.y * 0.5 + 0.5) * vHeight - rect.top;

              let bestUnsucked: Particle | null = null;
              let bestUnsuckedDist = Infinity;
              let bestAny: Particle | null = null;
              let bestAnyDist = Infinity;
              for (let i = 0; i < sandboxParticles.length; i++) {
                const sp = sandboxParticles[i];
                const d = Math.hypot(sp.x - vacScreenX, sp.y - vacScreenY);
                if (!sp.sucked && d < bestUnsuckedDist) {
                  bestUnsuckedDist = d;
                  bestUnsucked = sp;
                }
                if (d < bestAnyDist) {
                  bestAnyDist = d;
                  bestAny = sp;
                }
              }
              const chosen = bestUnsucked ?? bestAny;
              if (chosen) {
                const dest = raycastViewportToHeroFloor(
                  rect.left + chosen.x - vRect.left,
                  rect.top + chosen.y - vRect.top
                );
                sb.targetX = dest.x;
                sb.targetZ = dest.z;
                sb.waitSec = 0;
              }
            }
          }
        } else if (p > 0.03) {
          floorClickQueueRef.current = null;
        }

        // Solve Base Station exact world floor rest position aligned to dockTargetRef while pinning _dockRest.z = floorTravelZ
        const dockPitchRad = (DOCK_PITCH_DEG * Math.PI) / 180;
        camera.position.set(
          0,
          Math.cos(dockPitchRad) * dockCamDist,
          floorTravelZ + Math.sin(dockPitchRad) * dockCamDist
        );
        camera.lookAt(0, 1.24, floorTravelZ);
        camera.updateMatrixWorld();

        // Solve settled screen coordinates at desiredDockScroll so floor raycast never hits the sky horizon
        const overscrollPx = Math.max(0, window.scrollY - desiredDockScroll);
        const dockTopAtSettle = dockDocTop - desiredDockScroll;
        const dockScreenXAtEnd = dockRect.left + dockRect.width * 0.5;
        const dockScreenYAtEnd = dockTopAtSettle + dockRect.height * 0.65;
        _ndc.set(
          ((dockScreenXAtEnd - vRect.left) / vWidth) * 2 - 1,
          THREE.MathUtils.clamp(
            -((dockScreenYAtEnd - vRect.top) / vHeight) * 2 + 1,
            -1.5,
            1.5
          )
        );
        _raycaster.setFromCamera(_ndc, camera);
        let dockLookZ = floorTravelZ;
        if (_raycaster.ray.intersectPlane(_floorPlane, _hitPoint)) {
          _dockRest.set(_hitPoint.x, 0, floorTravelZ);
          dockLookZ = 2 * floorTravelZ - _hitPoint.z;
        } else {
          _dockRest.set(-1.8, 0, floorTravelZ);
        }

        // Dock forward vector (+Z local of Base Station) & front-corridor staging point (100% clear of tray nose z=1.70)
        const dockYawRad = (DOCK_YAW_DEG * Math.PI) / 180;
        _dockForward.set(Math.sin(dockYawRad), 0, Math.cos(dockYawRad));
        _entryPos.copy(_dockRest).addScaledVector(_dockForward, 2.92);
        const dockAlignedYawDeg = 180 - DOCK_YAW_DEG; // 146° -> rear (+Z) enters bay (-dockForward)

        let activeYaw = heroYaw;
        let activeY = 0;

        if (isSandboxEligible) {
          // Advance interactive floor dust sweep sandbox until all particles are vacuumed
          if (sb.active) {
            const hasDebris = sandboxParticles.length > 0;
            const destX = sb.state === 'to_target' ? sb.targetX : 0;
            const destZ = sb.state === 'to_target' ? sb.targetZ : 0;
            const dx = destX - sb.worldX;
            const dz = destZ - sb.worldZ;
            const dist = Math.hypot(dx, dz);

            if (dist > 0.08) {
              const desiredYaw = (Math.atan2(dx, -dz) * 180) / Math.PI;
              const yawDiff = ((desiredYaw - sb.yawDeg + 540) % 360) - 180;
              sb.yawDeg += yawDiff * Math.min(1, dt * 9.5);
              const step = Math.min(dist, THREE.MathUtils.clamp(dist * 2.6, 1.65, 4.2) * dt);
              sb.worldX += (dx / dist) * step;
              sb.worldZ += (dz / dist) * step;
            } else if (sb.state === 'to_target') {
              sb.waitSec += dt;
              if (!hasDebris && sb.waitSec > 0.16) {
                sb.state = 'returning';
              }
            } else {
              sb.worldX = 0;
              sb.worldZ = 0;
              const restDiff = ((heroYaw - sb.yawDeg + 540) % 360) - 180;
              sb.yawDeg += restDiff * Math.min(1, dt * 6.5);
              if (Math.abs(restDiff) < 0.45 && !hasDebris) {
                sb.active = false;
                sb.yawDeg = heroYaw;
              }
            }

            _activePos.set(sb.worldX, 0, sb.worldZ);
            activeYaw = sb.yawDeg;
          } else {
            sb.worldX = 0;
            sb.worldZ = 0;
            sb.yawDeg = heroYaw;
            _activePos.set(0, 0, 0);
            activeYaw = heroYaw;
          }
          activeY = 0;
          baseStation.setDockGlow(0);
        } else {
          // Smoothly yield sandbox back into centered scroll-to-dock trajectory when scrolling down
          if (sb.active) {
            sb.worldX = THREE.MathUtils.damp(sb.worldX, 0, 9, dt);
            sb.worldZ = THREE.MathUtils.damp(sb.worldZ, 0, 9, dt);
            if (p > 0.06) sb.active = false;
          }
          if (p <= 0.58) {
            // Stage A: Sweep wide along open front-right corridor so vacuum never passes beside/inside Base Station body
            const u = smoothstep01(0, 0.58, p);
            const corridorX = Math.max(2.8, _dockRest.x + 5.2);
            _c1.set(corridorX, 0, floorTravelZ * 0.44);
            _c2.copy(_entryPos).addScaledVector(_dockForward, 2.35);

            evalCubicBezier(_zeroVec, _c1, _c2, _entryPos, u, _activePos, _curveTan);

            const curveHeadingDeg =
              (Math.atan2(_curveTan.x, -_curveTan.z) * 180) / Math.PI;
            const leaveBlend = smoothstep01(0, 0.22, u);
            const heroDiff = ((curveHeadingDeg - heroYaw + 540) % 360) - 180;
            activeYaw = heroYaw + heroDiff * leaveBlend;
            activeY = 0;
            baseStation.setCycle(dockCycleRef.current, now * 0.001, ap.xray, 0);
          } else if (p <= 0.75) {
            // Stage B: Crisp 180° autonomous pivot strictly ahead of tray nose (z_local >= 2.74, robot radius 1.01 -> clear of 1.70)
            const u = smoothstep01(0.58, 0.75, p);
            _activePos
              .copy(_dockRest)
              .addScaledVector(_dockForward, THREE.MathUtils.lerp(2.92, 2.74, u));

            activeYaw = -DOCK_YAW_DEG + 180 * u; // -34° -> +146°
            activeY = 0;
            baseStation.setCycle(dockCycleRef.current, now * 0.001, ap.xray, 0);
          } else {
            // Stage C: Reverse steadily along centerline up tapered ramp & tuck cleanly beneath cantilever overhang
            const u = smoothstep01(0.75, 0.94, p);
            _activePos
              .copy(_dockRest)
              .addScaledVector(_dockForward, THREE.MathUtils.lerp(2.74, 0.64, u));

            const rampClimb = smoothstep01(0.45, 0.92, u);
            activeY = 0.042 * rampClimb;
            activeYaw = dockAlignedYawDeg;
            baseStation.setCycle(
              dockCycleRef.current,
              now * 0.001,
              ap.xray,
              smoothstep01(0.65, 1.0, u)
            );
          }
        }

        // Camera smoothly tracks vacuum down the floor and settles onto Base Station rest frame
        const camEase = smoothstep01(0, 0.88, p);
        const settleBlend = smoothstep01(0.52, 0.94, p);
        const dockTiltFade = smoothstep01(0.55, 0.95, p);
        const dockTurnRad = ((pt.currX * dockTiltFade * 0.75) * Math.PI) / 180;
        const followBaseZ = Math.min(
          dockLookZ + 1.2,
          Math.max(heroLookZ, _activePos.z - 0.6)
        );
        const followZ = THREE.MathUtils.lerp(
          heroLookZ,
          followBaseZ,
          smoothstep01(0, 0.14, p)
        );
        const activeLookZ = THREE.MathUtils.lerp(followZ, dockLookZ, settleBlend);

        const activePitchDeg =
          THREE.MathUtils.lerp(heroExplodePitch, DOCK_PITCH_DEG - ap.dockZoom * 3.5, camEase) +
          pt.currY * Math.max(tiltFade, dockTiltFade * 0.7);
        const targetDockDist = dockCamDist * (1 - ap.dockZoom * 0.085);
        const activeCamDist = THREE.MathUtils.lerp(heroCamDistNow, targetDockDist, camEase);
        const activeLookY = THREE.MathUtils.lerp(heroLookYNow, 1.24 + ap.dockZoom * 0.14, camEase);

        const pitchRad = (activePitchDeg * Math.PI) / 180;
        camera.position.set(
          0,
          Math.cos(pitchRad) * activeCamDist,
          activeLookZ + Math.sin(pitchRad) * activeCamDist
        );
        camera.lookAt(0, activeLookY, activeLookZ);
        camera.updateMatrixWorld();

        // Scroll 3D camera frustum pixel-for-pixel past Section 2 without translating or clipping the 100dvh canvas
        if (overscrollPx > 0.25) {
          camera.setViewOffset(vWidth, vHeight, 0, overscrollPx, vWidth, vHeight);
        }

        const isOffscreenAbove = overscrollPx > 0 && dockRect.bottom <= -140;
        const isStageInView = !isOffscreenAbove;
        if (webglMountRef.current) {
          webglMountRef.current.style.visibility = isOffscreenAbove ? 'hidden' : 'visible';
        }
        // Keep Hero customization sidebar scoped strictly to the Hero section
        const shouldShowDockUi = isStageInView && p < 0.14;
        if (shouldShowDockUi !== lastDockOverlayVisibleRef.current) {
          lastDockOverlayVisibleRef.current = shouldShowDockUi;
          setDockOverlayVisible(shouldShowDockUi);
        }

        const roomRotY = dockYawRad + dockTurnRad;
        baseStation.root.position.copy(_dockRest);
        baseStation.root.rotation.y = roomRotY;
        baseStation.root.visible =
          isStageInView && camera.position.z - _dockRest.z > 1.25 && p > 0.04;

        eveningRoom.group.position.copy(_dockRest);
        eveningRoom.group.rotation.y = roomRotY;

        // Lock docked vacuum smoothly to subtle Section 2 station pointer swivel around _dockRest
        if (dockTurnRad !== 0 && p > 0.55) {
          const offX = _activePos.x - _dockRest.x;
          const offZ = _activePos.z - _dockRest.z;
          const cosT = Math.cos(dockTurnRad);
          const sinT = Math.sin(dockTurnRad);
          _activePos.x = _dockRest.x + offX * cosT + offZ * sinT;
          _activePos.z = _dockRest.z - offX * sinT + offZ * cosT;
        }

        rig.root.position.set(_activePos.x, activeY, _activePos.z);
        rig.root.rotation.y = -(activeYaw * Math.PI) / 180 + (p > 0.55 ? dockTurnRad : 0);
        rig.root.visible = isStageInView;
        rig.root.updateMatrixWorld(true);

        const targetScaleDisc =
          isStageInView && phaseRef.current === 'revealed'
            ? (1 - smoothstep01(0.0, 0.24, p)) * (mode === 'lidar' ? 0.35 : 1)
            : 0;
        floorScaleMat.opacity = THREE.MathUtils.damp(
          floorScaleMat.opacity,
          targetScaleDisc,
          7,
          dt
        );
        floorScaleMesh.visible = floorScaleMat.opacity > 0.01;

        // Smoothly dim Hero white daylight studio into #09090B dusk before revealing 3D evening room walls/floor
        const heroSeamOpacity = smoothstep01(0.015, 0.12, p);
        const heroDimOpacity = smoothstep01(0.04, 0.34, p);
        if (heroSeamBridgeRef.current) {
          heroSeamBridgeRef.current.style.opacity = heroSeamOpacity.toFixed(3);
        }
        if (heroDimRef.current) {
          heroDimRef.current.style.opacity = heroDimOpacity.toFixed(3);
        }
        if (heroHintRef.current) {
          const hintOpacity = 1 - smoothstep01(0.01, 0.075, p);
          heroHintRef.current.style.opacity = hintOpacity.toFixed(3);
        }
        if (headlineBoxRef.current) {
          const headlineOpacity = 1 - smoothstep01(0.02, 0.16, p);
          headlineBoxRef.current.style.opacity = headlineOpacity.toFixed(3);
        }

        // Reveal 3D evening room architecture once backdrop has transitioned into dusk
        const eveningBlend = smoothstep01(0.28, 0.74, p);
        const shouldBeEveningRoom = eveningBlend > 0.45 && isStageInView;
        if (shouldBeEveningRoom !== lastEveningRoomRef.current) {
          lastEveningRoomRef.current = shouldBeEveningRoom;
          setInEveningRoom(shouldBeEveningRoom);
        }

        scene.environmentIntensity = THREE.MathUtils.lerp(1.0, 0.52, eveningBlend);
        renderer.toneMappingExposure = THREE.MathUtils.lerp(1.16, 1.12, eveningBlend);
        sceneFog.density = isStageInView
          ? (0.36 / Math.max(8, dockCamDist)) * eveningBlend
          : 0;

        hemiLight.color.lerpColors(_hemiSkyDay, _hemiSkyNight, eveningBlend);
        hemiLight.groundColor.lerpColors(_hemiGndDay, _hemiGndNight, eveningBlend);
        hemiLight.intensity = THREE.MathUtils.lerp(0.68, 0.52, eveningBlend);

        keyLight.color.lerpColors(_keyDay, _keyNight, eveningBlend);
        keyLight.intensity = THREE.MathUtils.lerp(2.45, 1.05, eveningBlend);

        rimLight.color.lerpColors(_rimDay, _rimNight, eveningBlend);
        rimLight.intensity = THREE.MathUtils.lerp(1.9, 1.75, eveningBlend);

        floorMat.opacity = THREE.MathUtils.lerp(0.08, 0.0, eveningBlend);
        baseStation.setEvening(eveningBlend);
        eveningRoom.setEvening(isStageInView ? eveningBlend : 0, dockCycleRef.current, now * 0.001);

        _roomQuat.setFromAxisAngle(_yAxis, roomRotY);
        eveningKeySpot.position.set(-3.2, 5.4, 2.8).applyQuaternion(_roomQuat).add(_dockRest);
        eveningKeySpot.target.position.set(0.15, 0.9, 0.25).applyQuaternion(_roomQuat).add(_dockRest);
        eveningKeySpot.intensity = isStageInView ? 18 * eveningBlend : 0;

        eveningSconceLight.position.set(-1.96, 2.26, -0.52).applyQuaternion(_roomQuat).add(_dockRest);
        eveningSconceLight.intensity = isStageInView ? 11 * eveningBlend : 0;

        const dockGlowReveal = smoothstep01(0.42, 0.88, p);
        const activeDockCycle = dockCycleRef.current;
        const targetBayColor =
          activeDockCycle === 'empty'
            ? _bayGlowEmpty
            : activeDockCycle === 'wash'
            ? _bayGlowWash
            : activeDockCycle === 'xray'
            ? _bayGlowXray
            : _bayGlowIdle;
        const targetBayIntensity =
          activeDockCycle === 'empty'
            ? 3.4
            : activeDockCycle === 'wash'
            ? 3.8
            : activeDockCycle === 'xray'
            ? 2.8
            : 2.1;
        _bayGlowLerp.copy(targetBayColor);
        dockBayGlowLight.color.copy(_bayGlowLerp);
        dockBayGlowLight.position.set(0, 0.58, 0.34).applyQuaternion(_roomQuat).add(_dockRest);
        dockBayGlowLight.intensity =
          isStageInView && baseStation.root.visible
            ? targetBayIntensity * dockGlowReveal * (0.28 + 0.72 * eveningBlend)
            : 0;

        // Process sandbox floor particle suction using exact perspective chassis scale & floor aspect
        if (sandboxParticles.length > 0 && p <= 0.05 && isStageInView) {
          const distToCam = Math.max(1.5, camera.position.distanceTo(rig.root.position));
          const heroDiamPx =
            (2.0 * vHeight) / (distToCam * 2 * Math.tan((CAMERA_FOV_DEG * Math.PI) / 360));
          const floorYScale = 1 / Math.max(0.38, Math.cos(pitchRad));
          const floorYInv = Math.max(0.38, Math.cos(pitchRad));

          _calloutProj.copy(rig.root.position).project(camera);
          const vacScreenX = vRect.left + (_calloutProj.x * 0.5 + 0.5) * vWidth - rect.left;
          const vacScreenY = vRect.top + (-_calloutProj.y * 0.5 + 0.5) * vHeight - rect.top;

          rig.sideBrushGroup.getWorldPosition(_brushWorld);
          _brushProj.copy(_brushWorld).project(camera);
          const brushX = vRect.left + (_brushProj.x * 0.5 + 0.5) * vWidth - rect.left;
          const brushY = vRect.top + (-_brushProj.y * 0.5 + 0.5) * vHeight - rect.top;

          const brushRadius = heroDiamPx * 0.45;
          const suctionRadius = heroDiamPx * 0.62;
          const airflowRadius = heroDiamPx * 1.12;
          const swallowRadius = heroDiamPx * 0.16;

          for (let i = sandboxParticles.length - 1; i >= 0; i--) {
            const sp = sandboxParticles[i];
            const bDist = Math.hypot(sp.x - brushX, (sp.y - brushY) * floorYScale);
            if (!sp.sucked && bDist < brushRadius) {
              const toX = vacScreenX - sp.x;
              const toY = vacScreenY - sp.y;
              const len = Math.hypot(toX, toY) || 1;
              const flick = 340 * (1 - bDist / brushRadius);
              sp.vx += (toX / len) * flick * dt * 7;
              sp.vy += (toY / len) * flick * dt * 7;
              sp.vAngle += (Math.random() - 0.5) * 18 * dt * 7;
            }

            const dx = vacScreenX - sp.x;
            const dy = vacScreenY - sp.y;
            const floorDist = Math.hypot(dx, dy * floorYScale);

            if (floorDist < suctionRadius) {
              sp.sucked = true;
            } else if (!sp.sucked && floorDist < airflowRadius) {
              const edgeFactor =
                1 - (floorDist - suctionRadius) / (airflowRadius - suctionRadius);
              const invD = 1 / (Math.hypot(dx, dy) || 1);
              sp.vx += (dx * invD * 58 + (Math.random() - 0.5) * 26) * edgeFactor * dt * 5;
              sp.vy += (dy * invD * 58 + (Math.random() - 0.5) * 26) * edgeFactor * dt * 5;
            }

            if (sp.sucked) {
              const norm = Math.max(0, 1 - Math.min(1, floorDist / suctionRadius));
              const pull = 10.5 + norm * 20;
              const invScreenD = 1 / (Math.hypot(dx, dy) || 1);
              const tx = -dy * invScreenD;
              const ty = dx * invScreenD * floorYInv;

              sp.x += dx * Math.min(1, dt * pull) + tx * norm * 46 * dt;
              sp.y += dy * Math.min(1, dt * pull) + ty * norm * 46 * dt;
              sp.angle += 12 * dt;

              const chassisEdge = heroDiamPx * 0.46;
              if (floorDist < chassisEdge) {
                sp.scale = Math.max(0.18, floorDist / chassisEdge);
                sp.alpha *= Math.pow(0.03, dt);
              }
              if (floorDist < swallowRadius || sp.alpha < 0.04) {
                sandboxParticles.splice(i, 1);
              }
            }
          }
        }

        // Sensor, side brush & internal cyclone impeller spin
        const driveSpin = Math.min(2.8, scrollSpeed * 2.2) + (sb.active ? 1.45 : 0);
        rig.lidarSpinner.rotation.y += dt * (1.8 + ap.lidar * 6.5 + driveSpin * 4.5);
        rig.sideBrushGroup.rotation.y -= dt * (p < 0.75 ? 1.2 + driveSpin * 7.5 : 0.25);
        rig.impellerSpinner.rotation.y +=
          dt * (18 + ap.xray * 26 + ap.explode * 22 + (sb.active ? 24 : 0));

        // Volumetric GLSL LiDAR & front 3D ToF depth fan update
        rig.lidarSpinner.getWorldPosition(_lidarWorld);
        ap.tof = THREE.MathUtils.damp(
          ap.tof,
          sb.active || mode === 'lidar' ? 1 : 0,
          7,
          dt
        );
        spatialLidar.update({
          turretX: _lidarWorld.x,
          turretZ: _lidarWorld.z,
          scanAngleRad: rig.lidarSpinner.rotation.y,
          robotYawRad: rig.root.rotation.y,
          intensity: isStageInView && p < 0.3 ? ap.lidar : 0,
          tofIntensity: isStageInView && p < 0.35 ? ap.tof : 0,
          timeSec: now * 0.001,
        });

        // Acoustic preview modulation
        acousticEngineRef.current?.setActivityLevel(
          sb.active ? 0.85 : Math.min(1, scrollSpeed * 1.8 + ap.xray * 0.35 + ap.explode * 0.25)
        );

        // Exploded 3D component picking, hovering & projected architectural anchor pins
        const isExplodedHero = mode === 'exploded' && p < 0.08 && isStageInView;
        const shouldShowInspector = p < 0.08 && isStageInView;
        if (shouldShowInspector !== lastInspectorVisibleRef.current) {
          lastInspectorVisibleRef.current = shouldShowInspector;
          setInspectorVisible(shouldShowInspector);
        }

        if (isExplodedHero) {
          const raycastPick = (clientX: number, clientY: number): VacuumComponentId | null => {
            _ndc.set(
              ((clientX - vRect.left) / vWidth) * 2 - 1,
              -((clientY - vRect.top) / vHeight) * 2 + 1
            );
            _raycaster.setFromCamera(_ndc, camera);
            const hits = _raycaster.intersectObjects(rig.selectableMeshes, false);
            for (let h = 0; h < hits.length; h++) {
              if (isObjectVisibleInHierarchy(hits[h].object)) {
                const cid = hits[h].object.userData.componentId as VacuumComponentId | undefined;
                if (cid) return cid;
              }
            }
            return null;
          };

          if (clickPickQueueRef.current) {
            const picked = raycastPick(
              clickPickQueueRef.current.x,
              clickPickQueueRef.current.y
            );
            clickPickQueueRef.current = null;
            selectedComponentRef.current = picked;
            setSelectedComponentId(picked);
            acousticEngineRef.current?.playMechanicalClick(picked ? 620 : 440);
          }

          const nextHover = pointerClientRef.current
            ? raycastPick(pointerClientRef.current.x, pointerClientRef.current.y)
            : null;
          if (nextHover !== hoveredComponentRef.current) {
            hoveredComponentRef.current = nextHover;
            setHoveredComponentId(nextHover);
          }

          rig.setHighlightedComponent(
            selectedComponentRef.current,
            hoveredComponentRef.current
          );

          const pinAlpha = smoothstep01(0.45, 0.9, ap.explode);
          const positionPinEl = (
            el: HTMLDivElement | null,
            id: VacuumComponentId | null
          ) => {
            if (!el) return;
            if (!id || pinAlpha <= 0.02 || !rig.getComponentAnchor(id, _calloutWorld)) {
              el.style.opacity = '0';
              return;
            }
            _calloutProj.copy(_calloutWorld).project(camera);
            const sx = THREE.MathUtils.clamp(
              vRect.left + (_calloutProj.x * 0.5 + 0.5) * vWidth,
              24,
              vWidth - 24
            );
            const sy = THREE.MathUtils.clamp(
              vRect.top + (-_calloutProj.y * 0.5 + 0.5) * vHeight,
              24,
              vHeight - 24
            );
            el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            el.style.opacity = pinAlpha.toFixed(2);
          };

          positionPinEl(selectedPinRef.current, selectedComponentRef.current);
          positionPinEl(
            hoverPinRef.current,
            hoveredComponentRef.current !== selectedComponentRef.current
              ? hoveredComponentRef.current
              : null
          );
        } else {
          clickPickQueueRef.current = null;
          rig.setHighlightedComponent(null, null);
          if (hoveredComponentRef.current !== null) {
            hoveredComponentRef.current = null;
            setHoveredComponentId(null);
          }
          if (selectedPinRef.current) selectedPinRef.current.style.opacity = '0';
          if (hoverPinRef.current) hoverPinRef.current.style.opacity = '0';
        }

        // Keep shadow camera frustum tracking hero -> evening room cleanly along floor
        const desiredExtent = THREE.MathUtils.lerp(
          sb.active ? 3.2 : 2.6 + ap.explode * 0.9,
          5.6,
          camEase
        );
        if (Math.abs(keyLight.shadow.camera.right - desiredExtent) > 0.05) {
          keyLight.shadow.camera.left = -desiredExtent;
          keyLight.shadow.camera.right = desiredExtent;
          keyLight.shadow.camera.top = desiredExtent;
          keyLight.shadow.camera.bottom = -desiredExtent;
          keyLight.shadow.camera.updateProjectionMatrix();
        }
        const shadowOrigin = sb.active ? _activePos : _zeroVec;
        keyLight.target.position.lerpVectors(shadowOrigin, _dockRest, settleBlend);
        _keyLightDayPos.set(
          keyLight.target.position.x - 4.8,
          9.8,
          keyLight.target.position.z + 5.8
        );
        _keyLightNightPos.set(
          keyLight.target.position.x + 5.4,
          6.8,
          keyLight.target.position.z + 4.4
        );
        keyLight.position.lerpVectors(_keyLightDayPos, _keyLightNightPos, eveningBlend);
      } else {
        rig.root.visible = false;
        baseStation.root.visible = false;
        floorScaleMesh.visible = false;
        rig.setHighlightedComponent(null, null);
        if (heroSeamBridgeRef.current) heroSeamBridgeRef.current.style.opacity = '0';
        if (heroDimRef.current) heroDimRef.current.style.opacity = '0';
        if (heroHintRef.current) heroHintRef.current.style.opacity = '1';
        if (headlineBoxRef.current) headlineBoxRef.current.style.opacity = '1';
        scene.environmentIntensity = 1.0;
        renderer.toneMappingExposure = 1.16;
        sceneFog.density = 0;
        hemiLight.color.copy(_hemiSkyDay);
        hemiLight.groundColor.copy(_hemiGndDay);
        hemiLight.intensity = 0.68;
        keyLight.color.copy(_keyDay);
        keyLight.intensity = 2.45;
        rimLight.color.copy(_rimDay);
        rimLight.intensity = 1.9;
        floorMat.opacity = 0.08;
        eveningKeySpot.intensity = 0;
        eveningSconceLight.intensity = 0;
        dockBayGlowLight.intensity = 0;
        baseStation.setEvening(0);
        eveningRoom.setEvening(0, 'idle', 0);
        if (lastEveningRoomRef.current) {
          lastEveningRoomRef.current = false;
          setInEveningRoom(false);
        }
        spatialLidar.update({
          turretX: 0,
          turretZ: 0,
          scanAngleRad: 0,
          robotYawRad: 0,
          intensity: 0,
          tofIntensity: 0,
          timeSec: now * 0.001,
        });
        if (selectedPinRef.current) selectedPinRef.current.style.opacity = '0';
        if (hoverPinRef.current) hoverPinRef.current.style.opacity = '0';
        acousticEngineRef.current?.setActivityLevel(0.08);
      }

      // 4. Draw floor particles on 2D canvas beneath the transparent WebGL layer
      const particles = particlesRef.current;
      const damping = Math.pow(0.08, dt);
      const margin = 24;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.sucked) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= damping;
          p.vy *= damping;
          p.angle += p.vAngle * dt;
          p.vAngle *= damping;

          if (p.x < margin) {
            p.x = margin;
            p.vx = Math.abs(p.vx) * 0.45;
          } else if (p.x > width - margin) {
            p.x = width - margin;
            p.vx = -Math.abs(p.vx) * 0.45;
          }
          if (p.y < margin) {
            p.y = margin;
            p.vy = Math.abs(p.vy) * 0.45;
          } else if (p.y > height - margin) {
            p.y = height - margin;
            p.vy = -Math.abs(p.vy) * 0.45;
          }
        }

        ctx2d.save();
        ctx2d.translate(p.x, p.y);
        ctx2d.rotate(p.angle);
        ctx2d.globalAlpha = p.alpha;

        const w = p.size * p.scale;
        const h = p.size * p.aspect * p.scale;

        ctx2d.fillStyle = 'rgba(17, 17, 19, 0.14)';
        ctx2d.fillRect(-w / 2 + 1.2, -h / 2 + 1.8, w, h);

        ctx2d.fillStyle = p.color;
        ctx2d.fillRect(-w / 2, -h / 2, w, h);
        ctx2d.restore();
      }

      // 5. Render 3D WebGL Vacuum Scene
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      spatialLidar.dispose();
      rig.dispose();
      baseStation.dispose();
      eveningRoom.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      floorScaleGeo.dispose();
      floorScaleMat.dispose();
      floorScaleTex.dispose();
      envTexture.dispose();
      renderer.dispose();
    };
  }, []);

  const currentWord = INTRO_WORDS[wordIndex] ?? '';
  const isMenuVisible = phase === 'revealed';
  const showSkip = phase === 'intro' || phase === 'littered' || phase === 'cleaning';
  const selectedSpec = selectedComponentId ? VACUUM_COMPONENT_MAP[selectedComponentId] : null;
  const hoveredSpec = hoveredComponentId ? VACUUM_COMPONENT_MAP[hoveredComponentId] : null;

  return (
    <div className="relative w-full bg-[#09090B] select-none">
      {/* Viewport-locked WebGL 3D Stage unifying Hero Vacuum & Section 2 Base Station */}
      <div
        ref={webglMountRef}
        className="pointer-events-none fixed inset-0 z-[15] w-full h-[100dvh]"
      />

      {/* Projected Target Pins for Selected & Hovered 3D Components in Exploded View */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        <div
          ref={selectedPinRef}
          style={{ opacity: 0 }}
          className="absolute top-0 left-0 flex flex-col items-center transition-opacity duration-150"
        >
          {selectedSpec && (
            <>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#09090B] text-white shadow-soft text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap">
                <span className="font-mono-tech text-[#38BDF8]">{selectedSpec.code}</span>
                <span>{selectedSpec.name}</span>
              </div>
              <div className="w-px h-5 bg-[#0284C7]" />
              <div className="w-2.5 h-2.5 rounded-full bg-[#0284C7] border-2 border-white shadow-xs" />
            </>
          )}
        </div>

        <div
          ref={hoverPinRef}
          style={{ opacity: 0 }}
          className="hidden sm:flex absolute top-0 left-0 flex-col items-center transition-opacity duration-150"
        >
          {hoveredSpec && (
            <>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-[#000000]/[0.15] text-[#18181B] shadow-xs text-[10.5px] font-semibold whitespace-nowrap">
                <span className="font-mono-tech text-[#0284C7]">{hoveredSpec.code}</span>
                <span>{hoveredSpec.name}</span>
              </div>
              <div className="w-px h-3.5 bg-[#000000]/[0.3]" />
              <div className="w-1.5 h-1.5 rounded-full bg-[#0284C7]" />
            </>
          )}
        </div>
      </div>

      {/* SECTION 1: MINIMALIST CHOREOGRAPHED HERO — sole white studio daylight backdrop */}
      <section
        ref={containerRef}
        onClick={handleHeroFloorClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          background:
            'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #FAFAFA 56%, #F3F3F6 100%)',
          cursor:
            isMenuVisible && inspectionMode === 'exploded' && hoveredComponentId
              ? 'pointer'
              : undefined,
        }}
        className="relative w-full h-[100svh] min-h-[360px] flex flex-col overflow-hidden"
      >
        {/* Scroll-synced dusk dim-out & feathered bottom bridge eliminating any white-to-dark horizon line */}
        <div
          ref={heroDimRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-[5] bg-[#09090B] will-change-[opacity]"
        />
        <div
          ref={heroSeamBridgeRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            background:
              'linear-gradient(to bottom, rgba(9, 9, 11, 0) 0%, rgba(9, 9, 11, 0.52) 55%, #09090B 100%)',
          }}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] h-[44vh] min-h-[260px] will-change-[opacity]"
        />

        {/* Top Minimal 3-Zone Architectural Header */}
        <header
          className={`relative z-30 w-full shrink-0 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isMenuVisible
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-3 pointer-events-none'
          }`}
        >
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8 md:px-10 h-[56px] sm:h-16 flex items-center justify-between gap-6">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="font-display text-[19px] sm:text-[21px] font-bold tracking-[-0.025em] text-[#09090B] whitespace-nowrap shrink-0"
            >
              Xiaomi
            </a>

            <nav
              aria-label="Primary sections"
              className="hidden md:flex items-center gap-8 text-[13px] font-medium text-[#52525B]"
            >
              <a
                href="#dock-section"
                className="hover:text-[#09090B] transition-colors whitespace-nowrap shrink-0"
              >
                Dock
              </a>
              <a
                href="#residence"
                className="hover:text-[#09090B] transition-colors whitespace-nowrap shrink-0"
              >
                In Residence
              </a>
              <a
                href="#station-architecture"
                className="hover:text-[#09090B] transition-colors whitespace-nowrap shrink-0"
              >
                Architecture
              </a>
              <a
                href="#specs"
                className="hover:text-[#09090B] transition-colors whitespace-nowrap shrink-0"
              >
                Specs
              </a>
            </nav>

            <div className="flex items-center gap-4 sm:gap-5 shrink-0">
              <button
                type="button"
                onClick={restartIntro}
                aria-label="Replay intro animation"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] hover:text-[#09090B] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
                <span className="hidden sm:inline">Replay intro</span>
                <span className="sm:hidden">Replay</span>
              </button>
              <a
                href="#reserve"
                className="inline-flex items-center justify-center h-8 px-3.5 rounded-lg bg-[#09090B] text-white text-[12.5px] font-semibold tracking-[-0.01em] hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0"
              >
                Reserve
              </a>
            </div>
          </div>
        </header>

        {/* 2D Particle & Floor Wake Canvas (strictly beneath WebGL z-15) */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 z-10 w-full h-full"
        />

        {/* Stage 1: Centered Staggered Letter Reveal & Pop */}
        {phase === 'intro' && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-6"
          >
            <div className="flex items-center justify-center">
              {currentWord.split('').map((char, idx) => (
                <span
                  key={`run-${introRunId}-${wordIndex}-${idx}`}
                  ref={(el) => {
                    letterRefs.current[idx] = el;
                  }}
                  style={{
                    transitionProperty: 'opacity, transform, filter',
                    transitionDuration: wordPopped ? '160ms' : '640ms',
                    transitionTimingFunction: wordPopped
                      ? 'cubic-bezier(0.2, 0.9, 0.3, 1)'
                      : 'cubic-bezier(0.16, 1, 0.3, 1)',
                    transitionDelay: wordPopped ? '0ms' : `${idx * 92}ms`,
                    opacity: wordPopped ? 0 : lettersVisible ? 1 : 0,
                    transform: wordPopped
                      ? 'translateY(-5px) scale(1.26)'
                      : lettersVisible
                      ? 'translateY(0px) scale(1)'
                      : 'translateY(16px) scale(0.96)',
                    filter: wordPopped
                      ? 'blur(4px)'
                      : lettersVisible
                      ? 'blur(0px)'
                      : 'blur(9px)',
                  }}
                  className="inline-block text-[clamp(1.85rem,7.2vw,5.75rem)] font-semibold tracking-[-0.03em] text-[#000000] leading-none whitespace-nowrap"
                >
                  {char === ' ' ? '\u00A0' : char}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Stage 4: Minimalist Product Headline strictly below Header and above the 3D Vacuum */}
        <div
          ref={headlineBoxRef}
          className="relative z-20 shrink-0 pt-2 sm:pt-4 md:pt-5 [@media(max-height:520px)]:pt-1 px-5 sm:px-8 pointer-events-none"
        >
          <div
            className={`text-center max-w-5xl mx-auto transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isMenuVisible
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-4 pointer-events-none'
            }`}
          >
            <h1
              className="text-[clamp(2.25rem,min(6.2vw,7.4svh),4.75rem)] [@media(max-height:520px)]:text-[clamp(1.6rem,4.6vw,2.4rem)] font-semibold tracking-[-0.032em] leading-[1.04] text-[#000000]"
              style={{ textWrap: 'balance' }}
            >
              Xiaomi Robot Vacuum 6 Max
            </h1>
          </div>
        </div>

        {isMenuVisible && showFloorHint && inspectionMode === 'studio' && (
          <p
            ref={heroHintRef}
            className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-20 text-[11.5px] font-medium tracking-[0.02em] text-[#52525B] whitespace-nowrap will-change-[opacity]"
          >
            Click anywhere on the studio floor to test autonomous sweep
          </p>
        )}

        {showSkip && (
          <button
            type="button"
            onClick={skipToReveal}
            className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-30 px-3.5 py-2 text-xs font-semibold text-[#18181B] hover:text-[#000000] bg-white rounded-lg shadow-soft transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            Skip intro
          </button>
        )}
      </section>

      {/* SECTION 2: EVENING ARCHITECTURAL ROOM & AUTONOMOUS DOCKING STAGE (no z-index on section so backdrop stays behind WebGL z-15) */}
      <section
        id="dock-section"
        ref={dockSectionRef}
        onPointerMove={handleDockSectionPointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative w-full min-h-[100svh] lg:min-h-[108svh] bg-[#09090B] text-white flex items-center py-20 sm:py-24 md:py-32 lg:py-36 overflow-hidden"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/55 to-transparent" />
        </div>

        <div className="relative z-20 mx-auto w-full max-w-[1260px] px-6 sm:px-10 md:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 sm:gap-14 lg:gap-16 xl:gap-24 items-center">
            {/* Left Column: Real 3D Room Stage & Interactive Dock Cycle Switcher */}
            <div className="lg:col-span-6 flex flex-col items-center">
              <div
                onClick={handleCycleNextDockMode}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCycleNextDockMode();
                  }
                }}
                aria-label="Inspect Omni Base Station cycle"
                className="relative w-full max-w-[420px] lg:max-w-[500px] h-[290px] sm:h-[360px] md:h-[430px] lg:h-[480px] flex items-center justify-center cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-xl"
              >
                <div
                  ref={dockTargetRef}
                  aria-hidden="true"
                  className="w-full h-full pointer-events-none"
                />
              </div>

              {/* Interactive Dock Cycle Controller synced directly to the 3D Base Station */}
              <div className="w-full max-w-[400px] lg:max-w-[440px] mt-6">
                <div
                  role="tablist"
                  aria-label="Omni Base Station operational cycles"
                  className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-white/[0.06] border border-white/[0.1]"
                >
                  {DOCK_CYCLES.map((cycleMeta) => {
                    const isSelected = dockCycle === cycleMeta.id;
                    return (
                      <button
                        key={cycleMeta.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => handleDockCycleChange(cycleMeta.id)}
                        className={`h-8 px-1.5 rounded-md text-[11.5px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap truncate ${
                          isSelected
                            ? 'bg-white text-[#09090B] shadow-xs'
                            : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {cycleMeta.label}
                      </button>
                    );
                  })}
                </div>

                {/* Single-line Synced Telemetry Status */}
                <div className="mt-2.5 px-1 flex items-center justify-between gap-3 text-[11.5px]">
                  <AnimatePresence mode="wait">
                    {(() => {
                      const activeCycleMeta =
                        DOCK_CYCLES.find((c) => c.id === dockCycle) ?? DOCK_CYCLES[0];
                      return (
                        <motion.span
                          key={activeCycleMeta.id}
                          initial={{ opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -3 }}
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="font-mono-tech text-[#A1A1AA]"
                        >
                          {activeCycleMeta.telemetry}
                        </motion.span>
                      );
                    })()}
                  </AnimatePresence>
                  <span className="text-[#71717A] whitespace-nowrap shrink-0">
                    Click station to cycle
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Concise Architectural Statement & Core Telemetry */}
            <motion.div
              style={{ y: dockContentY }}
              className="lg:col-span-6 max-w-lg mx-auto lg:mx-0 will-change-transform"
            >
              <motion.p
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#A1A1AA] mb-3 md:mb-4"
              >
                <span className="font-mono-tech text-white mr-2">01.</span>
                Omni Station
              </motion.p>
              <motion.h2
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.8, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="text-[clamp(2rem,4.1vw,3.35rem)] font-semibold tracking-[-0.03em] leading-[1.06] text-white mb-4 md:mb-5"
                style={{ textWrap: 'balance' }}
              >
                Silent autonomy, at rest.
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.8, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="text-[15.5px] md:text-[17px] leading-[1.58] font-normal text-[#D4D4D8] mb-8 md:mb-9"
              >
                Returns on its own to seal dust and wash mops in silence.
              </motion.p>

              {/* Animated Hairline Rule & Count-Up Performance Readouts */}
              <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.78, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: 'left center' }}
                className="h-px w-full bg-white/[0.14]"
              />
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.78, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-3 gap-4 sm:gap-6 lg:gap-10 py-6 border-b border-white/[0.1]"
              >
                <div
                  className={`transition-opacity duration-200 ${
                    dockCycle === 'wash' || dockCycle === 'xray' ? 'opacity-50' : 'opacity-100'
                  }`}
                >
                  <div className="font-mono-tech text-[clamp(1.2rem,2.3vw,2.05rem)] font-semibold tracking-[-0.025em] text-white">
                    <AnimatedMetric target={18000} suffix="Pa" formatComma />
                  </div>
                  <div className="mt-1 text-[11.5px] sm:text-[12.5px] font-medium text-[#A1A1AA]">
                    Suction
                  </div>
                </div>
                <div
                  className={`transition-opacity duration-200 ${
                    dockCycle === 'empty' || dockCycle === 'xray' ? 'opacity-50' : 'opacity-100'
                  }`}
                >
                  <div className="font-mono-tech text-[clamp(1.2rem,2.3vw,2.05rem)] font-semibold tracking-[-0.025em] text-white">
                    <AnimatedMetric target={42} suffix="dB" />
                  </div>
                  <div className="mt-1 text-[11.5px] sm:text-[12.5px] font-medium text-[#A1A1AA]">
                    Acoustic floor
                  </div>
                </div>
                <div
                  className={`transition-opacity duration-200 ${
                    dockCycle === 'empty' || dockCycle === 'wash' ? 'opacity-50' : 'opacity-100'
                  }`}
                >
                  <div className="font-mono-tech text-[clamp(1.2rem,2.3vw,2.05rem)] font-semibold tracking-[-0.025em] text-white">
                    <AnimatedMetric target={88} suffix="mm" />
                  </div>
                  <div className="mt-1 text-[11.5px] sm:text-[12.5px] font-medium text-[#A1A1AA]">
                    Profile
                  </div>
                </div>
              </motion.div>

              <div className="pt-5">
                <a
                  href="#station-architecture"
                  className="inline-flex items-center gap-2 text-[13px] font-semibold text-white hover:text-[#D4D4D8] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Station architecture</span>
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 3: AUTONOMOUS IN-RESIDENCE SCENARIO STACK */}
      <ScenarioStackSection />

      {/* SECTION 4: OMNI BASE STATION ARCHITECTURE */}
      <BaseStationArchitectureSection />

      {/* SECTION 5 & 6: TECHNICAL SPECIFICATIONS, RESERVATION & FOOTER */}
      <SpecsAndReserveSection
        finish={activeFinish}
        onFinishChange={handleFinishChange}
        onReplayIntro={restartIntro}
      />

      {/* EXPLODED COMPONENT SPECIFICATION INSPECTOR */}
      <ExplodedInspectorPanel
        visible={isMenuVisible && inspectionMode === 'exploded' && inspectorVisible}
        selectedId={selectedComponentId}
        hoveredId={hoveredComponentId}
        onSelect={handleSelectComponent}
      />

      {/* UNIFIED COLLAPSIBLE SIDEBAR FOR HARDWARE CUSTOMIZATION & INSPECTION */}
      <EngineeringDock
        visible={isMenuVisible && dockOverlayVisible}
        evening={inEveningRoom}
        mode={inspectionMode}
        onModeChange={handleModeChange}
        finish={activeFinish}
        onFinishChange={handleFinishChange}
        mopLifted={mopLifted}
        onToggleMopLift={handleToggleMopLift}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
      />
    </div>
  );
};
