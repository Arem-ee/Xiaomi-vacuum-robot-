import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUp, Check, RotateCcw } from 'lucide-react';
import { VacuumFinish } from './xiaomiVacuumModel';

interface SpecRow {
  label: string;
  value: string;
  detail: string;
}

const SPECIFICATIONS: readonly SpecRow[] = [
  {
    label: 'Navigation & Optics',
    value: '3D ToF + dToF LiDAR',
    detail: 'Solid-state front depth sensing paired with 360° laser mapping.',
  },
  {
    label: 'Peak Suction',
    value: '18,000 Pa',
    detail: 'High-efficiency brushless fan tuned for deep-pile fibers and crevices.',
  },
  {
    label: 'Acoustic Output',
    value: '42 dB Whisper',
    detail: 'Multi-layer acoustic ducting for quiet evening operation.',
  },
  {
    label: 'Robot Dimensions',
    value: '350 × 350 × 88 mm',
    detail: 'Low-clearance silhouette designed for tight under-furniture reach.',
  },
  {
    label: 'Rotary Mopping',
    value: '180 rpm · 12 mm Lift',
    detail: 'Dual counter-rotating microfiber pads with ultrasonic carpet lift.',
  },
  {
    label: 'Station Wash & Dry',
    value: '75 °C Wash · 45 °C Dry',
    detail: 'Automated hot-water tray scrub followed by warm closed-hood drying.',
  },
  {
    label: 'Station Reservoirs',
    value: '4.0 L Tanks · 2.5 L Bag',
    detail: 'Sealed clean/dirty water tanks and antimicrobial dust evacuation.',
  },
  {
    label: 'Battery Endurance',
    value: '5,200 mAh · 180 min',
    detail: 'Automatic recharge-and-resume coverage for large multi-room layouts.',
  },
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EASE_ARCHITECTURAL = [0.16, 1, 0.3, 1] as const;

interface SpecsAndReserveSectionProps {
  finish?: VacuumFinish;
  onFinishChange?: (finish: VacuumFinish) => void;
  onReplayIntro?: () => void;
}

export const SpecsAndReserveSection: React.FC<SpecsAndReserveSectionProps> = ({
  finish = 'obsidian',
  onFinishChange,
  onReplayIntro,
}) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [confirmedEmail, setConfirmedEmail] = useState<string | null>(null);

  const finishLabel = finish === 'titanium' ? 'Satin Titanium' : 'Matte Obsidian';

  const manifestItems = [
    { item: 'Robot Vacuum 6 Max', spec: finishLabel },
    { item: 'Omni Base Station', spec: 'Cantilevered Dock' },
    { item: '2× Sealed Dust Bags', spec: '2.5 L Antimicrobial' },
    { item: '4× Microfiber Pads', spec: 'Rotary Washable' },
  ];

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_REGEX.test(trimmed)) {
      setError('Enter a valid email address to reserve.');
      return;
    }
    setError('');
    setConfirmedEmail(trimmed);
  };

  const scrollToTop = (e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* SECTION 5: ASYMMETRIC TECHNICAL SPECIFICATIONS */}
      <section
        id="specs"
        aria-label="Technical specifications"
        className="relative z-20 w-full bg-[#09090B] text-white py-20 sm:py-24 lg:py-32 border-t border-white/[0.08]"
      >
        <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-12 lg:gap-16 items-start">
            {/* Sticky Left Editorial Header */}
            <div className="lg:col-span-4 lg:sticky lg:top-16">
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.65, ease: EASE_ARCHITECTURAL }}
                className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#A1A1AA] mb-3.5"
              >
                <span className="font-mono-tech text-white mr-2">04.</span>
                Specifications
              </motion.p>
              <motion.h2
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.78, delay: 0.08, ease: EASE_ARCHITECTURAL }}
                className="text-[clamp(2.1rem,3.8vw,3.15rem)] font-semibold tracking-[-0.032em] leading-[1.05] text-white mb-5"
                style={{ textWrap: 'balance' }}
              >
                Precision down to the millimeter.
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.78, delay: 0.16, ease: EASE_ARCHITECTURAL }}
                className="text-[15.5px] sm:text-[17px] leading-[1.65] font-normal text-[#D4D4D8]"
              >
                Every optical sensor, brushless motor, and dock mechanism calibrated as one quiet
                architectural instrument.
              </motion.p>
            </div>

            {/* Right 2-Column Hairline Spec Matrix */}
            <div className="lg:col-span-8 w-full">
              <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.8, ease: EASE_ARCHITECTURAL }}
                style={{ transformOrigin: 'left center' }}
                className="h-px w-full bg-white/[0.14]"
              />
              <dl className="grid grid-cols-1 sm:grid-cols-2 border-b border-white/[0.1]">
                {SPECIFICATIONS.map((spec, idx) => (
                  <motion.div
                    key={spec.label}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.65,
                      delay: (idx % 2) * 0.06 + Math.floor(idx / 2) * 0.04,
                      ease: EASE_ARCHITECTURAL,
                    }}
                    className="py-6 sm:py-7 sm:odd:pr-8 sm:even:pl-8 sm:odd:border-r border-b border-white/[0.1] flex flex-col justify-between gap-2"
                  >
                    <dt className="text-[12px] font-semibold tracking-[-0.01em] text-[#A1A1AA]">
                      {spec.label}
                    </dt>
                    <dd className="flex flex-col gap-1.5">
                      <span className="font-mono-tech text-[clamp(1.2rem,1.9vw,1.5rem)] font-semibold tracking-[-0.024em] leading-tight text-white">
                        {spec.value}
                      </span>
                      <span className="text-[14px] leading-[1.58] font-normal text-[#D4D4D8]">
                        {spec.detail}
                      </span>
                    </dd>
                  </motion.div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: RESERVATION RELEASE WITH LIVE SYNCED FINISH */}
      <section
        id="reserve"
        aria-label="Reserve Xiaomi Robot Vacuum 6 Max"
        className="relative z-20 w-full bg-[#09090B] text-white pb-20 sm:pb-24 lg:pb-32"
      >
        <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 md:px-10">
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.985 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.85, ease: EASE_ARCHITECTURAL }}
            className="rounded-2xl bg-[#121318] border border-white/[0.12] shadow-soft p-7 sm:p-12 lg:p-16"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-end">
              <div className="lg:col-span-7">
                <p className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#A1A1AA] mb-3.5">
                  <span className="font-mono-tech text-white mr-2">05.</span>
                  First Production Release
                </p>
                <h2
                  className="text-[clamp(2rem,4vw,3.15rem)] font-semibold tracking-[-0.03em] leading-[1.05] text-white mb-6"
                  style={{ textWrap: 'balance' }}
                >
                  Xiaomi Robot Vacuum 6 Max
                </h2>

                {/* Included Hardware Manifest */}
                <div className="border-t border-white/[0.1]">
                  <div className="py-2.5 text-[11.5px] font-medium text-[#A1A1AA]">
                    Included in box
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-white/[0.08]">
                    {manifestItems.map((entry) => (
                      <div
                        key={entry.item}
                        className="py-3 sm:odd:pr-6 sm:even:pl-6 sm:odd:border-r border-b border-white/[0.08] flex items-baseline justify-between gap-3"
                      >
                        <span className="text-[13.5px] font-semibold text-white">
                          {entry.item}
                        </span>
                        <span className="font-mono-tech text-[11.5px] font-medium text-[#A1A1AA] whitespace-nowrap">
                          {entry.spec}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                {/* Live-Synced Hardware Finish Selector */}
                {onFinishChange && (
                  <div className="mb-5 pb-5 border-b border-white/[0.1]">
                    <span className="block text-[12px] font-medium text-[#A1A1AA] mb-2">
                      Select Hardware Finish
                    </span>
                    <div
                      role="group"
                      aria-label="Select finish for reservation"
                      className="grid grid-cols-2 gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onFinishChange('obsidian')}
                        aria-pressed={finish === 'obsidian'}
                        className={`h-10 px-3 rounded-lg border inline-flex items-center justify-center gap-2 text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          finish === 'obsidian'
                            ? 'border-white bg-white text-[#09090B]'
                            : 'border-white/[0.14] bg-[#181A22] text-[#D4D4D8] hover:text-white hover:border-white/30'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-[#222328] border border-white/30 shrink-0" />
                        <span>Matte Obsidian</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onFinishChange('titanium')}
                        aria-pressed={finish === 'titanium'}
                        className={`h-10 px-3 rounded-lg border inline-flex items-center justify-center gap-2 text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          finish === 'titanium'
                            ? 'border-white bg-white text-[#09090B]'
                            : 'border-white/[0.14] bg-[#181A22] text-[#D4D4D8] hover:text-white hover:border-white/30'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-[#C8CAD2] border border-black/25 shrink-0" />
                        <span>Satin Titanium</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-baseline justify-between gap-4 pb-5 mb-6 border-b border-white/[0.1]">
                  <div>
                    <span className="block text-[12px] font-medium text-[#A1A1AA] mb-1">
                      Release Price
                    </span>
                    <span className="font-mono-tech text-[clamp(2.1rem,3.4vw,2.85rem)] font-semibold tracking-[-0.035em] leading-none text-white">
                      $1,099
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[12px] font-medium text-[#A1A1AA] mb-1">
                      Configuration & Dispatch
                    </span>
                    <span className="font-mono-tech text-[13px] font-medium text-white whitespace-nowrap">
                      {finishLabel} · Q2 2026
                    </span>
                  </div>
                </div>

                {confirmedEmail ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: EASE_ARCHITECTURAL }}
                    className="flex flex-col gap-3"
                  >
                    <div className="flex items-start gap-2.5 text-white">
                      <span className="mt-0.5 w-5 h-5 rounded-full bg-white text-[#09090B] inline-flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" strokeWidth={2.5} />
                      </span>
                      <p className="text-[14.5px] font-normal leading-relaxed text-[#D4D4D8]">
                        Priority <span className="font-semibold text-white">{finishLabel}</span>{' '}
                        reservation recorded for{' '}
                        <span className="font-semibold text-white">{confirmedEmail}</span>.
                        Dispatch timing will arrive ahead of launch.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmedEmail(null);
                        setEmail('');
                      }}
                      className="self-start text-[12.5px] font-semibold text-[#A1A1AA] hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Use a different email
                    </button>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2.5">
                    <label htmlFor="reserve-email" className="sr-only">
                      Email address for reservation
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="reserve-email"
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="Enter your email address"
                        autoComplete="email"
                        aria-invalid={error ? 'true' : 'false'}
                        className="flex-1 min-w-0 h-12 px-4 rounded-lg border border-white/[0.18] bg-[#181A22] text-[14px] font-normal text-white placeholder:text-[#71717A] focus:outline-none focus:border-white focus:bg-[#1E2029] transition-colors"
                      />
                      <button
                        type="submit"
                        className="h-12 px-6 rounded-lg bg-white text-[#09090B] text-[13.5px] font-semibold tracking-[-0.01em] hover:bg-[#E4E4E7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Reserve 6 Max
                      </button>
                    </div>
                    {error && (
                      <p role="alert" className="text-[12.5px] font-medium text-[#FCA5A5]">
                        {error}
                      </p>
                    )}
                  </form>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* MONOLITHIC ARCHITECTURAL FOOTER */}
      <footer className="relative z-20 w-full bg-[#09090B] border-t border-white/[0.08] text-white overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.8, ease: EASE_ARCHITECTURAL }}
          className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 md:px-10 pt-16 sm:pt-20 lg:pt-24 pb-10 sm:pb-12"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 lg:gap-16 pb-14 sm:pb-16 border-b border-white/[0.12]">
            {/* Brand Lockup & Editorial Summary */}
            <div className="md:col-span-5">
              <a
                href="#top"
                onClick={scrollToTop}
                className="font-display inline-block text-[22px] font-bold tracking-[-0.025em] text-white mb-4"
              >
                Xiaomi
              </a>
              <p className="text-[14.5px] leading-[1.65] font-normal text-white/65 max-w-sm">
                Xiaomi Robot Vacuum 6 Max. Flagship autonomous floor care engineered around silent
                3D Time-of-Flight optics and a cantilevered self-maintaining dock.
              </p>
            </div>

            {/* Structured Multi-Column Navigation */}
            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
              <div>
                <h3 className="text-[12px] font-semibold tracking-[-0.01em] text-white/45 mb-4">
                  Experience
                </h3>
                <ul className="space-y-3 text-[13.5px] font-medium text-white/80">
                  <li>
                    <a
                      href="#top"
                      onClick={scrollToTop}
                      className="hover:text-white transition-colors"
                    >
                      Overview
                    </a>
                  </li>
                  <li>
                    <a href="#dock-section" className="hover:text-white transition-colors">
                      Autonomous Dock
                    </a>
                  </li>
                  <li>
                    <a href="#residence" className="hover:text-white transition-colors">
                      In Residence
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-[12px] font-semibold tracking-[-0.01em] text-white/45 mb-4">
                  Hardware
                </h3>
                <ul className="space-y-3 text-[13.5px] font-medium text-white/80">
                  <li>
                    <a
                      href="#station-architecture"
                      className="hover:text-white transition-colors"
                    >
                      Omni Base Station
                    </a>
                  </li>
                  <li>
                    <a href="#specs" className="hover:text-white transition-colors">
                      Technical Specs
                    </a>
                  </li>
                  <li>
                    <a href="#reserve" className="hover:text-white transition-colors">
                      Reserve 6 Max
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-[12px] font-semibold tracking-[-0.01em] text-white/45 mb-4">
                  Release
                </h3>
                <ul className="space-y-3 text-[13.5px] font-normal text-white/65">
                  <li>{finishLabel} Finish</li>
                  <li className="font-mono-tech text-[12.5px]">Dispatch Q2 2026</li>
                  <li>2-Year Hardware Warranty</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Legal & Subtle Controls Row */}
          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="text-[12.5px] font-normal text-white/50">
              © 2026 Xiaomi Robot Vacuum 6 Max. Architectural Floor Care.
            </p>
            <div className="flex items-center gap-6 shrink-0">
              {onReplayIntro && (
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-white/55 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Replay intro</span>
                </button>
              )}
              <button
                type="button"
                onClick={scrollToTop}
                className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-white/75 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Back to top</span>
                <ArrowUp className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        </motion.div>
      </footer>
    </>
  );
};
