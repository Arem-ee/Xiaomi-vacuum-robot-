import React from 'react';
import { ChevronLeft, ChevronRight, Layers, X } from 'lucide-react';
import {
  VACUUM_COMPONENTS,
  VACUUM_COMPONENT_MAP,
  VacuumComponentId,
} from './vacuumComponentsData';

interface ExplodedInspectorPanelProps {
  visible: boolean;
  selectedId: VacuumComponentId | null;
  hoveredId: VacuumComponentId | null;
  onSelect: (id: VacuumComponentId | null) => void;
}

export const ExplodedInspectorPanel: React.FC<ExplodedInspectorPanelProps> = ({
  visible,
  selectedId,
  hoveredId,
  onSelect,
}) => {
  const activeSpec = selectedId ? VACUUM_COMPONENT_MAP[selectedId] : null;
  const activeIndex = selectedId
    ? VACUUM_COMPONENTS.findIndex((c) => c.id === selectedId)
    : -1;

  const handleStep = (dir: -1 | 1) => {
    const len = VACUUM_COMPONENTS.length;
    const nextIdx =
      activeIndex < 0
        ? dir > 0
          ? 0
          : len - 1
        : (activeIndex + dir + len) % len;
    onSelect(VACUUM_COMPONENTS[nextIdx].id);
  };

  return (
    <div
      data-inspector-ui="true"
      aria-label="Exploded component inspector"
      className={`fixed left-4 right-4 bottom-16 sm:bottom-auto sm:left-6 sm:right-auto sm:top-1/2 sm:-translate-y-1/2 sm:w-[296px] z-30 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        visible
          ? 'opacity-100 translate-x-0 pointer-events-auto'
          : 'opacity-0 -translate-x-6 pointer-events-none'
      }`}
    >
      <div className="rounded-xl bg-white border border-[#000000]/[0.1] shadow-soft overflow-hidden">
        {activeSpec ? (
          <div className="p-3.5 sm:p-4 flex flex-col gap-3">
            {/* Header & Navigation */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#000000]/[0.08]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-[#09090B] text-white font-mono-tech text-[10.5px] font-medium shrink-0">
                  {activeSpec.code}
                </span>
                <span className="text-[11px] font-medium text-[#52525B] truncate">
                  {activeSpec.category}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="Previous component"
                  className="h-6 w-6 rounded-md inline-flex items-center justify-center text-[#52525B] hover:text-[#000000] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="Next component"
                  className="h-6 w-6 rounded-md inline-flex items-center justify-center text-[#52525B] hover:text-[#000000] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(null)}
                  aria-label="Back to component index"
                  title="All components"
                  className="h-6 w-6 rounded-md inline-flex items-center justify-center text-[#52525B] hover:text-[#000000] hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Component Title & Spec */}
            <div>
              <h3 className="font-display text-[15.5px] font-semibold tracking-[-0.015em] leading-snug text-[#09090B]">
                {activeSpec.name}
              </h3>
              <p className="mt-1 font-mono-tech text-[11px] font-medium text-[#0284C7]">
                {activeSpec.spec}
              </p>
            </div>

            {/* What It Is */}
            <div className="pt-2.5 border-t border-[#000000]/[0.06]">
              <div className="text-[11px] font-semibold text-[#71717A] mb-1">
                Component
              </div>
              <p className="text-[12.5px] leading-[1.55] text-[#3F3F46]">
                {activeSpec.whatItIs}
              </p>
            </div>

            {/* Function Performed */}
            <div className="pt-2.5 border-t border-[#000000]/[0.06]">
              <div className="text-[11px] font-semibold text-[#71717A] mb-1">
                Function
              </div>
              <p className="text-[12.5px] leading-[1.55] text-[#3F3F46]">
                {activeSpec.functionPerforms}
              </p>
            </div>

            {/* Quick Component Index Bar */}
            <div className="pt-2.5 border-t border-[#000000]/[0.06] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelect(null)}
                className="text-[11.5px] font-semibold text-[#52525B] hover:text-[#000000] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                All {VACUUM_COMPONENTS.length} parts
              </button>
              <span className="font-mono-tech text-[11px] font-medium text-[#71717A]">
                {String(activeIndex + 1).padStart(2, '0')} / {VACUUM_COMPONENTS.length}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#000000]/[0.08]">
              <div className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#09090B]" strokeWidth={2} />
                <span className="text-[11.5px] font-semibold text-[#09090B]">
                  16 Assemblies Expanded
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelect(VACUUM_COMPONENTS[0].id)}
                className="text-[11.5px] font-semibold text-[#0284C7] hover:text-[#0369A1] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Start tour
              </button>
            </div>

            <p className="text-[12px] leading-relaxed text-[#52525B]">
              Click any 3D part on the vacuum or select an assembly below to inspect its architecture and function.
            </p>

            <div className="max-h-[168px] sm:max-h-[252px] overflow-y-auto pr-1 grid grid-cols-1 gap-1">
              {VACUUM_COMPONENTS.map((comp) => {
                const isHovered = hoveredId === comp.id;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => onSelect(comp.id)}
                    className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center gap-2 transition-colors cursor-pointer ${
                      isHovered
                        ? 'bg-[#E0F2FE] text-[#09090B]'
                        : 'hover:bg-[#F4F4F5] text-[#18181B]'
                    }`}
                  >
                    <span className="font-mono-tech text-[10.5px] font-medium text-[#71717A] w-4 shrink-0">
                      {comp.code}
                    </span>
                    <span className="text-[11.5px] font-medium truncate">
                      {comp.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
