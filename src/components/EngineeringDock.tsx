import React, { useState } from 'react';
import { ChevronRight, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { VacuumFinish } from './xiaomiVacuumModel';

export type InspectionMode = 'studio' | 'lidar' | 'xray' | 'exploded';

interface EngineeringDockProps {
  visible: boolean;
  evening?: boolean;
  mode: InspectionMode;
  onModeChange: (mode: InspectionMode) => void;
  finish: VacuumFinish;
  onFinishChange: (finish: VacuumFinish) => void;
  mopLifted: boolean;
  onToggleMopLift: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
}

const MODES: { id: InspectionMode; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'lidar', label: 'LiDAR Scan' },
  { id: 'xray', label: 'Optical X-Ray' },
  { id: 'exploded', label: 'Exploded' },
];

export const EngineeringDock: React.FC<EngineeringDockProps> = ({
  visible,
  evening = false,
  mode,
  onModeChange,
  finish,
  onFinishChange,
  mopLifted,
  onToggleMopLift,
  audioEnabled,
  onToggleAudio,
}) => {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  return (
    <aside
      aria-label="Hardware customization sidebar"
      className={`fixed right-4 sm:right-6 bottom-5 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-30 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        visible
          ? 'opacity-100 translate-x-0 pointer-events-auto'
          : 'opacity-0 translate-x-6 pointer-events-none'
      }`}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Open customization sidebar"
          className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border shadow-soft text-[12px] font-semibold transition-colors duration-300 cursor-pointer whitespace-nowrap shrink-0 ${
            evening
              ? 'bg-[#121318] border-white/[0.14] text-[#F4F4F5] hover:text-white'
              : 'bg-white border-[#000000]/[0.1] text-[#18181B] hover:text-[#000000]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Customize</span>
        </button>
      ) : (
        <div
          className={`w-[184px] rounded-xl border shadow-soft p-3 flex flex-col gap-3 transition-colors duration-300 ${
            evening
              ? 'bg-[#121318] border-white/[0.14]'
              : 'bg-white border-[#000000]/[0.1]'
          }`}
        >
          {/* Sidebar Header */}
          <div
            className={`flex items-center justify-between gap-2 pb-2 border-b ${
              evening ? 'border-white/[0.1]' : 'border-[#000000]/[0.08]'
            }`}
          >
            <span
              className={`text-[11.5px] font-semibold tracking-[-0.01em] whitespace-nowrap ${
                evening ? 'text-[#E4E4E7]' : 'text-[#3F3F46]'
              }`}
            >
              Customize
            </span>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse customization sidebar"
              title="Collapse sidebar"
              className={`h-6 w-6 rounded-md inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                evening
                  ? 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.08]'
                  : 'text-[#52525B] hover:text-[#000000] hover:bg-[#F4F4F5]'
              }`}
            >
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          </div>

          {/* Inspection View Modes */}
          <div className="flex flex-col gap-1.5">
            <span
              className={`text-[11px] font-medium px-1 ${
                evening ? 'text-[#A1A1AA]' : 'text-[#71717A]'
              }`}
            >
              View
            </span>
            <div
              role="tablist"
              aria-label="Inspection view mode"
              className={`flex flex-col gap-0.5 p-1 rounded-lg ${
                evening ? 'bg-[#1B1D24]' : 'bg-[#F4F4F5]'
              }`}
            >
              {MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => onModeChange(m.id)}
                    className={`w-full text-left h-8 px-2.5 rounded-md text-[12px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? evening
                          ? 'bg-white text-[#09090B] shadow-xs'
                          : 'bg-[#09090B] text-white shadow-xs'
                        : evening
                        ? 'text-[#A1A1AA] hover:text-white'
                        : 'text-[#52525B] hover:text-[#000000]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hardware Finish Swatches */}
          <div
            className={`flex flex-col gap-1.5 pt-2.5 border-t ${
              evening ? 'border-white/[0.1]' : 'border-[#000000]/[0.08]'
            }`}
          >
            <span
              className={`text-[11px] font-medium px-1 ${
                evening ? 'text-[#A1A1AA]' : 'text-[#71717A]'
              }`}
            >
              Hardware Finish
            </span>
            <div role="group" aria-label="Hardware finish" className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => onFinishChange('obsidian')}
                aria-pressed={finish === 'obsidian'}
                className={`w-full h-8 px-2.5 rounded-lg inline-flex items-center gap-2 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  finish === 'obsidian'
                    ? evening
                      ? 'bg-white/[0.12] text-white font-semibold'
                      : 'bg-[#F4F4F5] text-[#09090B] font-semibold'
                    : evening
                    ? 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
                    : 'text-[#52525B] hover:text-[#000000] hover:bg-[#FAFAFA]'
                }`}
              >
                <span
                  className={`w-3 h-3 rounded-full bg-[#222328] border shrink-0 ${
                    evening ? 'border-white/30' : 'border-black/30'
                  }`}
                />
                <span>Matte Obsidian</span>
              </button>
              <button
                type="button"
                onClick={() => onFinishChange('titanium')}
                aria-pressed={finish === 'titanium'}
                className={`w-full h-8 px-2.5 rounded-lg inline-flex items-center gap-2 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  finish === 'titanium'
                    ? evening
                      ? 'bg-white/[0.12] text-white font-semibold'
                      : 'bg-[#F4F4F5] text-[#09090B] font-semibold'
                    : evening
                    ? 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
                    : 'text-[#52525B] hover:text-[#000000] hover:bg-[#FAFAFA]'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-[#C8CAD2] border border-black/25 shrink-0" />
                <span>Satin Titanium</span>
              </button>
            </div>
          </div>

          {/* Actuators & Acoustics */}
          <div
            className={`flex flex-col gap-1.5 pt-2.5 border-t ${
              evening ? 'border-white/[0.1]' : 'border-[#000000]/[0.08]'
            }`}
          >
            <span
              className={`text-[11px] font-medium px-1 ${
                evening ? 'text-[#A1A1AA]' : 'text-[#71717A]'
              }`}
            >
              Actuators
            </span>
            <button
              type="button"
              onClick={onToggleMopLift}
              aria-pressed={mopLifted}
              className={`w-full h-8 px-2.5 rounded-lg flex items-center justify-between text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mopLifted
                  ? evening
                    ? 'bg-white text-[#09090B]'
                    : 'bg-[#09090B] text-white'
                  : evening
                  ? 'bg-[#1B1D24] text-[#D4D4D8] hover:text-white'
                  : 'bg-[#F4F4F5] text-[#3F3F46] hover:text-[#000000]'
              }`}
            >
              <span className="font-mono-tech">12 mm Lift</span>
              <span className="font-mono-tech text-[10.5px] opacity-75">
                {mopLifted ? 'Up' : 'Down'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              aria-label={audioEnabled ? 'Mute 42 dB acoustic preview' : 'Play 42 dB acoustic preview'}
              className={`w-full h-8 px-2.5 rounded-lg flex items-center justify-between text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                audioEnabled
                  ? evening
                    ? 'bg-white text-[#09090B]'
                    : 'bg-[#09090B] text-white'
                  : evening
                  ? 'bg-[#1B1D24] text-[#D4D4D8] hover:text-white'
                  : 'bg-[#F4F4F5] text-[#3F3F46] hover:text-[#000000]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {audioEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" strokeWidth={2} />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" strokeWidth={2} />
                )}
                <span className="font-mono-tech">42 dB Audio</span>
              </span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
