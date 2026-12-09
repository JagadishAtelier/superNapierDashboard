import React, { useMemo, useState } from "react";
import { INDIA_MAP_VIEWBOX, INDIA_STATES_PATHS } from "../data/indiaStatesPaths";

const ACTIVE_FILL_SCALE = ["#d1fae5", "#a7f3d0", "#6ee7b7", "#34d399", "#10b981"];

export default function IndiaStatesMap({
  regionData = {},
  mapLayout = {},
  hoverComponent: HoverComponent,
  onClick,
  activeState,
}) {
  const [hoveredState, setHoveredState] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const {
    noDataColor = "#f8fafc",
    borderColor = "#e2e8f0",
    hoverColor = "#d1fae5",
    hoverBorderColor = "#10b981",
  } = mapLayout;

  const { normalizedLookup, maxSales } = useMemo(() => {
    const lookup = {};
    let maxVal = 0;
    Object.entries(regionData).forEach(([key, val]) => {
      const normalized = key.trim().toLowerCase();
      lookup[normalized] = val;
      const numeric = typeof val === "object" ? Number(val?.value || 0) : Number(val || 0);
      if (numeric > maxVal) maxVal = numeric;
    });
    return { normalizedLookup: lookup, maxSales: maxVal };
  }, [regionData]);

  const getStateFill = (stateName, isHovered, isSelected) => {
    if (isSelected) return "#10b981";
    if (isHovered) return hoverColor;

    const entry = normalizedLookup[stateName.toLowerCase()];
    const sales = typeof entry === "object" ? Number(entry?.value || 0) : Number(entry || 0);
    const orders = typeof entry === "object" ? Number(entry?.orders || 0) : 0;

    if (sales <= 0 && orders <= 0) return noDataColor;
    if (maxSales <= 0) return ACTIVE_FILL_SCALE[1];

    const ratio = sales / maxSales;
    const bucket = Math.min(
      ACTIVE_FILL_SCALE.length - 1,
      Math.max(0, Math.floor(ratio * ACTIVE_FILL_SCALE.length))
    );
    return ACTIVE_FILL_SCALE[bucket];
  };

  const activeNameLower = activeState?.name?.trim().toLowerCase() || null;

  return (
    <div
      className="relative w-full h-full flex items-center justify-center"
      onMouseMove={(e) => setTooltipPos({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => setHoveredState(null)}
    >
      <svg
        viewBox={INDIA_MAP_VIEWBOX}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-h-[540px]"
        role="img"
        aria-label="India Order Distribution Map"
      >
        <g>
          {INDIA_STATES_PATHS.map((state) => {
            const isHovered = hoveredState === state.name;
            const isSelected = activeNameLower === state.name.toLowerCase();
            const stateEntry = normalizedLookup[state.name.toLowerCase()];

            return (
              <path
                key={state.id}
                d={state.d}
                fill={getStateFill(state.name, isHovered, isSelected)}
                stroke={isHovered || isSelected ? hoverBorderColor : borderColor}
                strokeWidth={isHovered || isSelected ? 1.4 : 0.7}
                className="cursor-pointer transition-colors duration-150"
                onMouseEnter={() => setHoveredState(state.name)}
                onClick={() => onClick?.(stateEntry, state.name)}
              />
            );
          })}
        </g>
      </svg>

      {hoveredState && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: tooltipPos.x + 14,
            top: tooltipPos.y - 14,
            transform: "translateY(-100%)",
          }}
        >
          {HoverComponent ? (
            <HoverComponent value={{ name: hoveredState }} />
          ) : (
            <div className="bg-gray-900 text-white text-xs rounded-lg px-2.5 py-1.5 shadow-lg">
              {hoveredState}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
