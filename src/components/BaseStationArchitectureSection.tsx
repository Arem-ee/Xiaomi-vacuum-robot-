import React, { useState } from 'react';
import stationArchImg from '../assets/images/station_omni_architecture_1796327834838.jpg';

interface MaintenanceStage {
  id: string;
  metric: string;
  title: string;
  description: string;
}

const STAGES: readonly MaintenanceStage[] = [
  {
    id: 'hot-wash',
    metric: '75 °C',
    title: 'Hot-Water Pad Washing',
    description:
      'Pressurized warm jets soak and scrub both rotary microfiber pads inside the sculpted tray to break down kitchen grease.',
  },
  {
    id: 'cyclone-empty',
    metric: '18,000 Pa',
    title: 'Sealed Cyclone Emptying',
    description:
      'Dual-channel suction clears the robot dustbin into a 2.5 L antimicrobial bag in ten seconds with zero airborne escape.',
  },
  {
    id: 'thermal-dry',
    metric: '45 °C',
    title: 'Whisper Thermal Drying',
    description:
      'Gentle warm airflow circulates beneath the cantilevered hood after every wash cycle to prevent moisture and odor.',
  },
  {
    id: 'dual-tanks',
    metric: '4.0 L',
    title: 'Dual-Tank Autonomy',
    description:
      'Flush top access conceals twin 4.0 L clean and recovery water reservoirs for weeks of uninterrupted floor care.',
  },
] as const;

export const BaseStationArchitectureSection: React.FC = () => {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <section
      id="station-architecture"
      aria-label="Omni Base Station Architecture"
      className="relative z-20 w-full bg-transparent py-20 sm:py-24 lg:py-32 border-t border-[#000000]/[0.08]"
    >
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 md:px-10">
        {/* Level 1: Commanding Section Header */}
        <div className="max-w-2xl mb-12 sm:mb-16 lg:mb-20">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#71717A] mb-3.5">
            Omni Base Station
          </p>
          <h2
            className="text-[clamp(2.25rem,4.6vw,3.75rem)] font-semibold tracking-[-0.032em] leading-[1.04] text-[#000000] mb-5"
            style={{ textWrap: 'balance' }}
          >
            Self-care between every run.
          </h2>
          <p className="text-[16px] sm:text-[18px] leading-[1.6] font-normal text-[#52525B]">
            Designed to disappear against the wall while handling every dirty stage of floor care
            automatically—washing, emptying, drying, and refilling on schedule.
          </p>
        </div>

        {/* Two-Column Architectural Studio Display & Hierarchical Maintenance List */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-12 lg:gap-16 items-start">
          {/* Museum-Lit Omni Base Station Studio Photograph */}
          <div className="lg:col-span-5 w-full lg:sticky lg:top-12">
            <div className="relative w-full aspect-[4/3] lg:aspect-[4/4.4] overflow-hidden rounded-xl sm:rounded-2xl bg-[#18181B] border border-[#000000]/[0.12] shadow-soft">
              {imageFailed ? (
                <div className="w-full h-full flex flex-col justify-between p-8 bg-gradient-to-br from-[#18181B] via-[#27272A] to-[#09090B] text-white">
                  <span className="text-xs font-semibold tracking-[0.16em] uppercase text-white/70">
                    Omni Base Station
                  </span>
                  <p className="text-2xl font-semibold tracking-tight">
                    Cantilevered Self-Maintenance Dock
                  </p>
                </div>
              ) : (
                <img
                  src={stationArchImg}
                  alt="Xiaomi Omni Base Station cantilevered dark obsidian tower on a micro-cement architectural plinth"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover object-center select-none"
                />
              )}
            </div>
          </div>

          {/* 4-Stage Maintenance Cycle Breakdown with Strong Numeric -> Title -> Body Contrast */}
          <div className="lg:col-span-7 w-full">
            <div className="divide-y divide-[#000000]/[0.1] border-t border-b border-[#000000]/[0.1]">
              {STAGES.map((stage) => (
                <div
                  key={stage.id}
                  className="py-7 sm:py-9 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-8 items-baseline"
                >
                  <div className="sm:col-span-4 text-[clamp(1.75rem,2.8vw,2.45rem)] font-semibold tracking-[-0.03em] leading-none text-[#000000] tabular-nums whitespace-nowrap">
                    {stage.metric}
                  </div>
                  <div className="sm:col-span-8">
                    <h3 className="text-[17px] sm:text-[19px] font-semibold tracking-[-0.018em] leading-snug text-[#000000] mb-2">
                      {stage.title}
                    </h3>
                    <p className="text-[14.5px] sm:text-[15.5px] leading-[1.62] font-normal text-[#52525B]">
                      {stage.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
