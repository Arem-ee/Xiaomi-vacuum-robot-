import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import underSofaImg from '../assets/images/scenario_under_sofa_1796309315346.jpg';
import edgeSweepImg from '../assets/images/scenario_edge_sweep_1796309315172.jpg';
import surfaceTransitionImg from '../assets/images/scenario_surface_transition_1796309316089.jpg';
import obstacleAvoidanceImg from '../assets/images/scenario_obstacle_avoidance_1796314496121.jpg';
import kitchenMoppingImg from '../assets/images/scenario_kitchen_mopping_1796314496969.jpg';
import cliffDetectionImg from '../assets/images/scenario_cliff_detection_1796314497046.jpg';
import eveningPatrolImg from '../assets/images/scenario_evening_patrol_1796314496788.jpg';
import omniDockingImg from '../assets/images/scenario_omni_docking_1796309317515.jpg';

interface ScenarioItem {
  id: string;
  category: string;
  title: string;
  metric: string;
  objectPosition: string;
  imageSrc: string;
  imageAlt: string;
}

const SCENARIOS: readonly ScenarioItem[] = [
  {
    id: 'under-sofa',
    category: 'Low-Clearance Reach',
    title: 'Clears low furniture.',
    metric: '88 mm height',
    objectPosition: '50% 66%',
    imageSrc: underSofaImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max gliding cleanly beneath a low-clearance cream boucle sofa on natural oak flooring',
  },
  {
    id: 'edge-sweep',
    category: 'Edge & Corner Sweep',
    title: 'Tracks tight baseboards.',
    metric: '0 mm edge gap',
    objectPosition: '50% 54%',
    imageSrc: edgeSweepImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max extending its side brush tightly along a dark architectural baseboard corner on limestone tiles',
  },
  {
    id: 'surface-transition',
    category: 'Multi-Surface Lift',
    title: 'Hardwood to wool, dry.',
    metric: '12 mm auto-lift',
    objectPosition: '50% 60%',
    imageSrc: surfaceTransitionImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max crossing cleanly from natural matte oak parquet onto a light woven wool area rug',
  },
  {
    id: 'obstacle-avoidance',
    category: 'ToF Obstacle Bypass',
    title: 'Steers around stray items.',
    metric: '3D ToF optics',
    objectPosition: '50% 72%',
    imageSrc: obstacleAvoidanceImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max steering cleanly around a leather sneaker and coiled charging cable on pale concrete flooring',
  },
  {
    id: 'kitchen-mopping',
    category: 'Rotary Wet Mopping',
    title: 'Polishes kitchen stone.',
    metric: '180 rpm mop',
    objectPosition: '50% 82%',
    imageSrc: kitchenMoppingImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max wet mopping porcelain kitchen tiles beside a fluted oak island plinth',
  },
  {
    id: 'cliff-detection',
    category: 'Optical Cliff Guard',
    title: 'Locks at stair edges.',
    metric: 'Instant cliff lock',
    objectPosition: '50% 42%',
    imageSrc: cliffDetectionImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max executing a tight turnaround right at the edge of a floating white-oak staircase landing',
  },
  {
    id: 'evening-patrol',
    category: 'Quiet Evening Patrol',
    title: 'Whisper quiet after dusk.',
    metric: '42 dB floor',
    objectPosition: '50% 76%',
    imageSrc: eveningPatrolImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max gliding across dark walnut wood flooring beside linen bedroom curtains at dusk',
  },
  {
    id: 'omni-docking',
    category: 'Autonomous Return',
    title: 'Docks and seals hands-free.',
    metric: 'Auto empty & wash',
    objectPosition: '50% 56%',
    imageSrc: omniDockingImg,
    imageAlt:
      'Xiaomi Robot Vacuum 6 Max backing up the tapered floor tray into its cantilevered matte-obsidian Omni Base Station against a plaster wall',
  },
] as const;

interface LeavingCard {
  idx: number;
  dir: 'next' | 'prev';
  seq: number;
}

const FLIP_INTERVAL_MS = 3400;
const LEAVE_DURATION_MS = 680;

export const ScenarioStackSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [leavingCards, setLeavingCards] = useState<LeavingCard[]>([]);
  const [interactionTick, setInteractionTick] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const activeIndexRef = useRef(0);
  const leaveTimeoutsRef = useRef<number[]>([]);
  const seqRef = useRef(0);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const didDragRef = useRef(false);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const total = SCENARIOS.length;

  const jumpToIndex = useCallback(
    (targetIdx: number) => {
      const clamped = ((targetIdx % total) + total) % total;
      const prev = activeIndexRef.current;
      if (clamped === prev) return;
      setInteractionTick((n) => n + 1);
      const dir: 'next' | 'prev' = clamped > prev ? 'next' : 'prev';
      activeIndexRef.current = clamped;

      if (!prefersReducedMotion) {
        const seq = ++seqRef.current;
        setLeavingCards((list) => [
          ...list.filter((item) => item.idx !== prev),
          { idx: prev, dir, seq },
        ]);
        const tid = window.setTimeout(() => {
          setLeavingCards((list) => list.filter((item) => item.seq !== seq));
          leaveTimeoutsRef.current = leaveTimeoutsRef.current.filter((id) => id !== tid);
        }, LEAVE_DURATION_MS);
        leaveTimeoutsRef.current.push(tid);
      }

      setActiveIndex(clamped);
    },
    [prefersReducedMotion, total]
  );

  const triggerStep = useCallback(
    (dir: 'next' | 'prev', isManual = false) => {
      if (isManual) {
        setInteractionTick((n) => n + 1);
      }
      const prev = activeIndexRef.current;
      const next = dir === 'next' ? (prev + 1) % total : (prev - 1 + total) % total;
      activeIndexRef.current = next;

      if (!prefersReducedMotion) {
        const seq = ++seqRef.current;
        setLeavingCards((list) => [
          ...list.filter((item) => item.idx !== prev),
          { idx: prev, dir, seq },
        ]);
        const tid = window.setTimeout(() => {
          setLeavingCards((list) => list.filter((item) => item.seq !== seq));
          leaveTimeoutsRef.current = leaveTimeoutsRef.current.filter((id) => id !== tid);
        }, LEAVE_DURATION_MS);
        leaveTimeoutsRef.current.push(tid);
      }

      setActiveIndex(next);
    },
    [prefersReducedMotion, total]
  );

  useEffect(() => {
    if (!isVisible) return;

    const intervalId = window.setInterval(() => {
      if (document.hidden) return;
      triggerStep('next', false);
    }, FLIP_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isVisible, interactionTick, triggerStep]);

  useEffect(() => {
    return () => {
      leaveTimeoutsRef.current.forEach((tid) => window.clearTimeout(tid));
      leaveTimeoutsRef.current = [];
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      triggerStep('next', true);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      triggerStep('prev', true);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    didDragRef.current = false;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      didDragRef.current = true;
      triggerStep(dx < 0 ? 'next' : 'prev', true);
    }
  };

  const handleZoneClick = (dir: 'next' | 'prev') => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    triggerStep(dir, true);
  };

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const stageScale = useTransform(scrollYProgress, [0, 0.3, 0.72, 1], [0.94, 1, 1, 0.97]);
  const stageOpacity = useTransform(scrollYProgress, [0, 0.25, 0.8, 1], [0.75, 1, 1, 0.82]);
  const stageY = useTransform(scrollYProgress, [0, 0.3, 0.72, 1], ['4%', '0%', '0%', '6%']);

  return (
    <section
      id="residence"
      ref={sectionRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      aria-roledescription="autonomous full-screen image stack"
      aria-label="Xiaomi Robot Vacuum 6 Max real-world cleaning scenarios. Click left or right to switch scenes."
      className="relative z-20 w-full h-[100dvh] min-h-[380px] bg-[#09090B] overflow-hidden select-none touch-pan-y outline-none"
    >
      <motion.div
        style={prefersReducedMotion ? undefined : { scale: stageScale, opacity: stageOpacity, y: stageY }}
        className="relative w-full h-full will-change-transform"
      >
      {SCENARIOS.map((scenario, idx) => {
        const leavingEntry = leavingCards.find((item) => item.idx === idx);
        const isLeaving = Boolean(leavingEntry);
        const slot = (idx - activeIndex + total) % total;
        const isFront = slot === 0;
        const isAdjacentUnderneath = slot === 1 || slot === total - 1;

        const leaveTranslate = leavingEntry?.dir === 'prev' ? '102%' : '-102%';
        const transform = isLeaving
          ? `translate3d(${leaveTranslate}, 0, 0) scale(1)`
          : isFront
          ? 'translate3d(0, 0, 0) scale(1)'
          : isAdjacentUnderneath
          ? 'translate3d(0, 0, 0) scale(0.94)'
          : 'translate3d(0, 0, 0) scale(0.90)';

        const opacity = isLeaving || isFront || isAdjacentUnderneath ? 1 : 0;
        const zIndex = leavingEntry ? total + 5 + leavingEntry.seq : total - slot;

        return (
          <div
            key={scenario.id}
            aria-hidden={!isFront}
            style={{
              zIndex,
              opacity,
              transform,
              transition:
                !prefersReducedMotion && (isFront || isLeaving)
                  ? 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms ease'
                  : 'none',
              transformOrigin: 'center center',
            }}
            className={`absolute inset-0 w-full h-full overflow-hidden bg-[#18181B] ${
              isLeaving
                ? leavingEntry?.dir === 'prev'
                  ? 'shadow-[-24px_0_60px_rgba(0,0,0,0.45)]'
                  : 'shadow-[24px_0_60px_rgba(0,0,0,0.45)]'
                : ''
            }`}
          >
            {failedImages[scenario.id] ? (
              <div className="w-full h-full bg-gradient-to-br from-[#18181B] via-[#27272A] to-[#09090B]" />
            ) : (
              <img
                src={scenario.imageSrc}
                alt={scenario.imageAlt}
                referrerPolicy="no-referrer"
                draggable={false}
                loading={idx < 2 ? 'eager' : 'lazy'}
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [scenario.id]: true }))
                }
                style={{ objectPosition: scenario.objectPosition }}
                className="w-full h-full object-cover pointer-events-none select-none"
              />
            )}

            {/* Subtle Top-Left Section Kicker */}
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 pt-6 px-6 pb-16 sm:pt-9 sm:px-10 lg:pt-12 lg:px-14 bg-gradient-to-b from-black/52 to-transparent transition-opacity duration-300 ${
                isFront || isLeaving ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <p className="text-[12.5px] font-semibold tracking-[-0.01em] text-white/90">
                <span className="font-mono-tech text-white mr-2">02.</span>
                In Residence
              </p>
            </div>

            {/* Bottom-Left Minimal Metric & Single-Line Photo Caption */}
            <div
              className={`pointer-events-none absolute inset-x-0 bottom-0 pt-20 sm:pt-24 px-6 pb-11 sm:px-10 sm:pb-12 lg:px-14 lg:pb-14 bg-gradient-to-t from-black/72 via-black/26 to-transparent transition-opacity duration-300 ${
                isFront || isLeaving ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div className="max-w-xl">
                <div className="font-mono-tech text-[11.5px] sm:text-[12px] font-medium text-white/80 mb-1.5">
                  {scenario.metric}
                </div>

                <h3
                  className="text-[clamp(1.65rem,3.4vw,2.75rem)] font-semibold tracking-[-0.028em] leading-[1.08] text-white"
                  style={{ textWrap: 'balance' }}
                >
                  {scenario.title}
                </h3>
              </div>
            </div>
          </div>
        );
      })}

      {/* Minimal Top-Right Monospace Scene Counter */}
      <div
        aria-live="polite"
        className="pointer-events-none absolute top-6 right-6 sm:top-9 sm:right-10 lg:top-12 lg:right-14 z-[64] font-mono-tech text-[12px] font-medium text-white/90"
      >
        {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </div>

      {/* Full-Height Left/Right Click Zones with Subtle Hover Directional Cues */}
      <button
        type="button"
        onClick={() => handleZoneClick('prev')}
        aria-label="Previous scenario"
        className="group/zone absolute inset-y-0 left-0 w-1/2 z-[60] bg-transparent border-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
      >
        <span className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/35 border border-white/20 text-white opacity-0 group-hover/zone:opacity-100 transition-opacity duration-200 absolute left-6 lg:left-10 top-1/2 -translate-y-1/2">
          <ChevronLeft className="w-4 h-4" strokeWidth={2} />
        </span>
      </button>
      <button
        type="button"
        onClick={() => handleZoneClick('next')}
        aria-label="Next scenario"
        className="group/zone absolute inset-y-0 right-0 w-1/2 z-[60] bg-transparent border-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
      >
        <span className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/35 border border-white/20 text-white opacity-0 group-hover/zone:opacity-100 transition-opacity duration-200 absolute right-6 lg:right-10 top-1/2 -translate-y-1/2">
          <ChevronRight className="w-4 h-4" strokeWidth={2} />
        </span>
      </button>

      {/* Clickable Hairline Segmented Progress Bar */}
      <div
        role="tablist"
        aria-label="Select scenario scene"
        className="absolute inset-x-6 sm:inset-x-10 lg:inset-x-14 bottom-4 sm:bottom-5 z-[65] grid grid-cols-8 gap-1.5 sm:gap-2"
      >
        {SCENARIOS.map((scenario, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <button
              key={scenario.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              aria-label={`Scene ${idx + 1}: ${scenario.category}`}
              onClick={(e) => {
                e.stopPropagation();
                jumpToIndex(idx);
              }}
              className="group/seg py-2 cursor-pointer focus:outline-none"
            >
              <span
                className={`block w-full h-[2px] rounded-full transition-colors duration-200 ${
                  isCurrent
                    ? 'bg-white'
                    : 'bg-white/30 group-hover/seg:bg-white/65'
                }`}
              />
            </button>
          );
        })}
      </div>
      </motion.div>
    </section>
  );
};
