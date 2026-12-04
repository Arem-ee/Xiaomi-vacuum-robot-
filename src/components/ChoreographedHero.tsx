import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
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
  XiaomiBaseStationRig,
} from './xiaomiBaseStationModel';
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

export const ChoreographedHero: React.FC<ChoreographedHeroProps> = ({
  finish = 'obsidian',
}) => {
  const containerRef = useRef<HTMLElement>(null);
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

  const particlesRef = useRef<Particle[]>([]);
  const trailRef = useRef<TrailPoint[]>([]);
  const phaseRef = useRef<HeroPhase>('intro');
  const forceIntroRef = useRef(false);
  const restartingToTopRef = useRef(false);
  const replayFallbackTimerRef = useRef<number | null>(null);
  const finishRef = useRef<VacuumFinish>(finish);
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
    finishRef.current = finish;
    rigRef.current?.setFinish(finish);
    baseStationRef.current?.setFinish(finish);
  }, [finish]);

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
    vacStateRef.current.visible = false;
    vacStateRef.current.distTraveled = 0;
    vacStateRef.current.currentSpeed = 0;
    vacStateRef.current.lastTrailDist = -100;
    vacStateRef.current.pitchDeg = CLEANING_PITCH_DEG;
    if (rigRef.current) rigRef.current.root.visible = false;
    if (baseStationRef.current) baseStationRef.current.root.visible = false;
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

  // Subtle interactive mouse tilt on the centered 3D product once revealed (desktop mouse only)
  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || phaseRef.current !== 'revealed') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerTiltRef.current.targetX = nx * 8;
    pointerTiltRef.current.targetY = ny * 4;
  }, []);

  const handlePointerLeave = useCallback(() => {
    pointerTiltRef.current.targetX = 0;
    pointerTiltRef.current.targetY = 0;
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
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Studio 3-point softbox & rim strip lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xdbe2ea, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffcf5, 2.15);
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

    const rimLight = new THREE.DirectionalLight(0xf8fafc, 1.55);
    rimLight.position.set(5.2, 4.8, -5.8);
    scene.add(rimLight);

    // Transparent floor shadow receiver
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.07 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const rig = createXiaomiVacuumModel(finishRef.current, maxAniso);
    rigRef.current = rig;
    rig.root.visible = false;
    scene.add(rig.root);

    const baseStation = createXiaomiBaseStationModel(finishRef.current, maxAniso);
    baseStationRef.current = baseStation;
    baseStation.root.visible = false;
    scene.add(baseStation.root);

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.1, 160);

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

        // Spin 3D side brush & internal LiDAR emitter
        rig.sideBrushGroup.rotation.y -= dt * 10.5;
        rig.lidarSpinner.rotation.y += dt * 7.5;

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
        const brushRadius = cleanDiamPx * 0.44;

        const intakeX = vac.x;
        const intakeY = vac.y;
        const suctionRadius = Math.max(vacDiameter * 0.96, laneSpacing * 0.62);
        const airflowRadius = suctionRadius * 1.45;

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
            p.vx += ((dx / (dist || 1)) * 42 + (Math.random() - 0.5) * 28) * edgeFactor * dt * 5;
            p.vy += ((dy / (dist || 1)) * 42 + (Math.random() - 0.5) * 28) * edgeFactor * dt * 5;
          }

          if (p.sucked) {
            const norm = 1 - Math.min(1, dist / suctionRadius);
            const pull = 7.5 + norm * 18;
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
          (3.55 * vHeight) /
          (Math.max(190, dockRect.height * 0.94) * 2 * Math.tan(fovHalfRad));
        const widthFitDist =
          (3.45 * vHeight) /
          (Math.max(200, Math.min(dockRect.width, vWidth * 0.9) * 0.94) *
            2 *
            Math.tan(fovHalfRad));
        const dockCamDist = Math.max(heroCamDist * 1.38, heightFitDist, widthFitDist);

        const floorTravelZ = Math.max(FLOOR_TRAVEL_Z, heroCamDist * 1.15);

        // Solve Base Station exact world floor rest position aligned to dockTargetRef while pinning _dockRest.z = floorTravelZ
        const dockPitchRad = (DOCK_PITCH_DEG * Math.PI) / 180;
        camera.position.set(
          0,
          Math.cos(dockPitchRad) * dockCamDist,
          floorTravelZ + Math.sin(dockPitchRad) * dockCamDist
        );
        camera.lookAt(0, 1.15, floorTravelZ);
        camera.updateMatrixWorld();

        // Solve settled screen coordinates at desiredDockScroll so floor raycast never hits the sky horizon
        const overscrollPx = Math.max(0, window.scrollY - desiredDockScroll);
        const dockTopAtSettle = dockDocTop - desiredDockScroll;
        const dockScreenXAtEnd = dockRect.left + dockRect.width * 0.5;
        const dockScreenYAtEnd = dockTopAtSettle + dockRect.height * 0.78;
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
        _entryPos.copy(_dockRest).addScaledVector(_dockForward, 2.76);
        const dockAlignedYawDeg = 180 - DOCK_YAW_DEG; // 146° -> rear (+Z) enters bay (-dockForward)
        const tiltFade = THREE.MathUtils.clamp(1 - p * 4.5, 0, 1);
        const heroYaw = REST_YAW_DEG + pt.currX * tiltFade;

        let activeYaw = heroYaw;
        let activeY = 0;

        if (p <= 0.0005) {
          _activePos.set(0, 0, 0);
          activeYaw = heroYaw;
          activeY = 0;
          baseStation.setDockGlow(0);
        } else if (p <= 0.58) {
          // Stage A: Drive smoothly down floor via wide front-corridor Bezier entering dead-on tray centerline
          const u = smoothstep01(0, 0.58, p);
          _c1.set(_dockRest.x < -0.5 ? 0.35 : 0.0, 0, floorTravelZ * 0.35);
          _c2.copy(_entryPos).addScaledVector(_dockForward, 0.95);

          evalCubicBezier(_zeroVec, _c1, _c2, _entryPos, u, _activePos, _curveTan);

          const curveHeadingDeg =
            (Math.atan2(_curveTan.x, -_curveTan.z) * 180) / Math.PI;
          const leaveBlend = smoothstep01(0, 0.22, u);
          const heroDiff = ((curveHeadingDeg - heroYaw + 540) % 360) - 180;
          activeYaw = heroYaw + heroDiff * leaveBlend;
          activeY = 0;
          baseStation.setDockGlow(0);
        } else if (p <= 0.75) {
          // Stage B: Crisp 180° autonomous pivot strictly ahead of ramp nose so rear contacts align cleanly
          const u = smoothstep01(0.58, 0.75, p);
          _activePos
            .copy(_dockRest)
            .addScaledVector(_dockForward, THREE.MathUtils.lerp(2.76, 2.54, u));

          activeYaw = -DOCK_YAW_DEG + 180 * u; // -34° -> +146°
          activeY = 0;
          baseStation.setDockGlow(0);
        } else {
          // Stage C: Reverse steadily along centerline up tapered ramp & tuck beneath cantilever overhang
          const u = smoothstep01(0.75, 0.94, p);
          _activePos
            .copy(_dockRest)
            .addScaledVector(_dockForward, THREE.MathUtils.lerp(2.54, 0.64, u));

          const rampClimb = smoothstep01(0.24, 0.72, u);
          activeY = 0.042 * rampClimb;
          activeYaw = dockAlignedYawDeg;
          baseStation.setDockGlow(smoothstep01(0.65, 1.0, u));
        }

        // Camera smoothly tracks vacuum down the floor and settles onto Base Station rest frame
        const camEase = smoothstep01(0, 0.88, p);
        const settleBlend = smoothstep01(0.52, 0.94, p);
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
          THREE.MathUtils.lerp(HERO_PITCH_DEG, DOCK_PITCH_DEG, camEase) +
          pt.currY * tiltFade;
        const activeCamDist = THREE.MathUtils.lerp(heroCamDist, dockCamDist, camEase);
        const activeLookY = THREE.MathUtils.lerp(0.38, 1.15, camEase);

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
        baseStation.root.position.copy(_dockRest);
        baseStation.root.rotation.y = dockYawRad;
        baseStation.root.visible =
          isStageInView && camera.position.z - _dockRest.z > 1.25 && p > 0.04;

        rig.root.position.set(_activePos.x, activeY, _activePos.z);
        rig.root.rotation.y = -(activeYaw * Math.PI) / 180;
        rig.root.visible = isStageInView;

        // Subtle sensor/brush spin proportional to scroll velocity
        const driveSpin = Math.min(2.8, scrollSpeed * 2.2);
        rig.lidarSpinner.rotation.y += dt * (1.8 + driveSpin * 4.5);
        rig.sideBrushGroup.rotation.y -= dt * (p < 0.75 ? 1.2 + driveSpin * 8.5 : 0.25);

        // Keep shadow camera frustum tracking hero -> dock cleanly along floor
        const desiredExtent = THREE.MathUtils.lerp(2.6, 3.9, camEase);
        if (Math.abs(keyLight.shadow.camera.right - desiredExtent) > 0.05) {
          keyLight.shadow.camera.left = -desiredExtent;
          keyLight.shadow.camera.right = desiredExtent;
          keyLight.shadow.camera.top = desiredExtent;
          keyLight.shadow.camera.bottom = -desiredExtent;
          keyLight.shadow.camera.updateProjectionMatrix();
        }
        keyLight.target.position.lerpVectors(_zeroVec, _dockRest, settleBlend);
        keyLight.position.set(
          keyLight.target.position.x - 4.8,
          9.8,
          keyLight.target.position.z + 5.8
        );
      } else {
        rig.root.visible = false;
        baseStation.root.visible = false;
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
      rig.dispose();
      baseStation.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      envTexture.dispose();
      renderer.dispose();
    };
  }, []);

  const currentWord = INTRO_WORDS[wordIndex] ?? '';
  const isMenuVisible = phase === 'revealed';
  const showSkip = phase === 'intro' || phase === 'littered' || phase === 'cleaning';

  return (
    <div id="top" className="relative w-full bg-[#FAFAFA] select-none">
      {/* Subtle architectural radial floor illumination spanning hero & dock stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #FAFAFA 56%, #F3F3F6 100%)',
        }}
      />

      {/* Viewport-locked WebGL 3D Stage unifying Hero Vacuum & Section 2 Base Station */}
      <div
        ref={webglMountRef}
        className="pointer-events-none fixed inset-0 z-[15] w-full h-[100dvh]"
      />

      {/* SECTION 1: MINIMALIST CHOREOGRAPHED HERO (no z-index on section so canvas2d z-10 stays beneath WebGL z-15) */}
      <section
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative w-full h-[100svh] min-h-[360px] flex flex-col bg-transparent overflow-hidden"
      >
        {/* Top Minimal Header */}
        <header
          className={`relative z-30 w-full shrink-0 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isMenuVisible
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-3 pointer-events-none'
          }`}
        >
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8 md:px-10 h-[52px] sm:h-16 flex items-center justify-between gap-8">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-[19px] sm:text-[21px] font-bold tracking-tight text-[#000000] whitespace-nowrap shrink-0"
            >
              Xiaomi
            </a>
            <button
              type="button"
              onClick={restartIntro}
              aria-label="Replay intro animation"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] hover:text-[#000000] transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Replay intro</span>
            </button>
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

      {/* SECTION 2: AUTONOMOUS DOCKING BASE STATION & VALUE STATEMENT */}
      <section
        id="dock-section"
        className="relative w-full min-h-[72svh] md:min-h-[78svh] bg-transparent flex items-center py-10 sm:py-12 md:py-16 lg:py-24"
      >
        <div className="relative z-20 mx-auto w-full max-w-[1200px] px-5 sm:px-8 md:px-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 md:gap-10 lg:gap-16 items-center">
            {/* Left Column: Spatial 3D Base Station Anchor */}
            <div className="md:col-span-5 flex items-center justify-center">
              <div
                ref={dockTargetRef}
                aria-hidden="true"
                className="w-full max-w-[360px] md:max-w-[440px] h-[230px] sm:h-[260px] md:h-[360px] lg:h-[420px] pointer-events-none"
              />
            </div>

            {/* Right Column: Architectural Value Statement */}
            <div className="md:col-span-7 max-w-xl mx-auto md:mx-0">
              <motion.p
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#18181B] mb-3 md:mb-5"
              >
                Autonomous Architecture
              </motion.p>
              <motion.h2
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.8, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="text-[clamp(2rem,4.2vw,3.35rem)] font-semibold tracking-[-0.028em] leading-[1.08] text-[#000000] mb-4 md:mb-6"
                style={{ textWrap: 'balance' }}
              >
                Silent autonomy shaped for modern architecture.
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.8, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="text-[15px] md:text-[17px] leading-[1.6] md:leading-[1.68] font-medium text-[#18181B] mb-7 md:mb-12"
              >
                Engineered around solid-state 3D Time-of-Flight optics and an acoustic-damped
                brushless drivetrain, the 6 Max maps rooms in silence—then backs cleanly into
                its monolithic dock to seal debris, refresh its mop pad, and recharge without
                intervention.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.8, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-3 gap-4 sm:gap-6 lg:gap-10 pt-6 md:pt-8 border-t border-[#000000]/[0.12]"
              >
                <div>
                  <div className="text-[clamp(1.25rem,2.4vw,2.15rem)] font-semibold tracking-[-0.025em] text-[#000000] tabular-nums">
                    18,000 Pa
                  </div>
                  <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-[12px] md:text-[13px] font-medium leading-snug text-[#3F3F46]">
                    Peak brushless suction
                  </div>
                </div>
                <div>
                  <div className="text-[clamp(1.25rem,2.4vw,2.15rem)] font-semibold tracking-[-0.025em] text-[#000000] tabular-nums">
                    42 dB
                  </div>
                  <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-[12px] md:text-[13px] font-medium leading-snug text-[#3F3F46]">
                    Whisper acoustic floor
                  </div>
                </div>
                <div>
                  <div className="text-[clamp(1.25rem,2.4vw,2.15rem)] font-semibold tracking-[-0.025em] text-[#000000] tabular-nums">
                    88 mm
                  </div>
                  <div className="mt-1 sm:mt-1.5 text-[11px] sm:text-[12px] md:text-[13px] font-medium leading-snug text-[#3F3F46]">
                    Low-profile chassis
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: AUTONOMOUS IN-RESIDENCE SCENARIO STACK */}
      <ScenarioStackSection />

      {/* SECTION 4: OMNI BASE STATION ARCHITECTURE */}
      <BaseStationArchitectureSection />

      {/* SECTION 5 & 6: TECHNICAL SPECIFICATIONS, RESERVATION & FOOTER */}
      <SpecsAndReserveSection onReplayIntro={restartIntro} />
    </div>
  );
};
