import React from 'react';
import type { FloorPlanElement } from '../types';

interface ArchitecturalShapeProps {
  el: Pick<
    FloorPlanElement,
    'id' | 'category' | 'kind' | 'labelAr' | 'labelEn' | 'widthM' | 'lengthM' | 'fillColor' | 'strokeColor' | 'opacity'
  >;
  x: number;
  y: number;
  w: number;
  h: number;
  isSelected?: boolean;
  isAr?: boolean;
  showDimensions?: boolean;
}

/**
 * Renders an authentic top-down architectural CAD symbol inside an SVG coordinate box (x, y, w, h).
 * Used both on the interactive blueprint canvas and scaled down inside the element palette cards.
 */
export const ArchitecturalCadShape: React.FC<ArchitecturalShapeProps> = ({
  el,
  x,
  y,
  w,
  h,
  isSelected = false,
  isAr = true,
  showDimensions = true,
}) => {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const areaM2 = Math.round(el.widthM * el.lengthM * 100) / 100;
  const safeId = el.id.replace(/[^a-zA-Z0-9_-]/g, '_');

  /* ==================== 1. ROOMS ==================== */
  if (el.category === 'room') {
    const tileStep = Math.max(12, Math.min(24, Math.min(w, h) / 6));
    return (
      <>
        <defs>
          <pattern
            id={`room-tile-${safeId}`}
            width={tileStep}
            height={tileStep}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${tileStep} 0 L 0 0 0 ${tileStep}`}
              fill="none"
              stroke={el.strokeColor}
              strokeOpacity="0.14"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={3}
          fill={el.fillColor}
          fillOpacity={el.opacity ?? 0.82}
          stroke={isSelected ? '#BA1A24' : el.strokeColor}
          strokeWidth={isSelected ? 3 : 1.5}
        />
        <rect x={x} y={y} width={w} height={h} rx={3} fill={`url(#room-tile-${safeId})`} pointerEvents="none" />
        {/* Architectural Room Corner Ticks */}
        <path
          d={`M ${x + 2} ${y + 10} L ${x + 2} ${y + 2} L ${x + 10} ${y + 2} M ${x + w - 10} ${y + 2} L ${x + w - 2} ${y + 2} L ${x + w - 2} ${y + 10}`}
          fill="none"
          stroke={el.strokeColor}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        {w >= 48 && h >= 28 && (
          <>
            <text
              x={cx}
              y={cy - (showDimensions ? 7 : 0)}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11.5"
              fontWeight="800"
              fill="#0b2242"
            >
              {isAr ? el.labelAr : el.labelEn}
            </text>
            {showDimensions && (
              <text
                x={cx}
                y={cy + 10}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9.5"
                fontWeight="700"
                fill="#1e293b"
              >
                {el.widthM.toFixed(1)}×{el.lengthM.toFixed(1)}م • {areaM2} م²
              </text>
            )}
          </>
        )}
      </>
    );
  }

  /* ==================== 2. WALLS & COLUMNS ==================== */
  if (el.category === 'wall') {
    if (el.kind === 'concrete_column') {
      return (
        <>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={el.fillColor}
            stroke={isSelected ? '#BA1A24' : el.strokeColor}
            strokeWidth={isSelected ? 2.5 : 1.5}
          />
          <line x1={x} y1={y} x2={x + w} y2={y + h} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.2" />
          <line x1={x + w} y1={y} x2={x} y2={y + h} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.2" />
        </>
      );
    }

    return (
      <>
        <defs>
          <pattern id={`wall-hatch-${safeId}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.6" />
          </pattern>
        </defs>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={1}
          fill={el.fillColor}
          stroke={isSelected ? '#BA1A24' : el.strokeColor}
          strokeWidth={isSelected ? 2.5 : 1.2}
        />
        <rect x={x} y={y} width={w} height={h} fill={`url(#wall-hatch-${safeId})`} pointerEvents="none" />
        {showDimensions && Math.max(w, h) > 65 && (
          <text
            x={cx}
            y={w >= h ? y - 4 : cy}
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#0f172a"
          >
            {Math.max(el.widthM, el.lengthM).toFixed(2)}م
          </text>
        )}
      </>
    );
  }

  /* ==================== 3. DOORS (REAL ARCHITECTURAL SYMBOLS) ==================== */
  if (el.category === 'door') {
    const jambW = Math.max(3, Math.min(6, w * 0.08));
    if (el.kind === 'sliding_door') {
      const trackH = Math.max(6, Math.min(14, h));
      const ty = cy - trackH / 2;
      return (
        <>
          <rect
            x={x}
            y={ty}
            width={w}
            height={trackH}
            rx={1.5}
            fill={el.fillColor}
            fillOpacity={0.6}
            stroke={isSelected ? '#BA1A24' : el.strokeColor}
            strokeWidth={isSelected ? 2.2 : 1.4}
          />
          <rect x={x + 2} y={ty + 1.5} width={w * 0.54} height={trackH * 0.36} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1.2" />
          <rect x={x + w * 0.44} y={ty + trackH * 0.5} width={w * 0.54} height={trackH * 0.36} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1.2" />
          {/* Slide direction arrowheads */}
          <line x1={cx - w * 0.22} y1={ty - 4} x2={cx + w * 0.22} y2={ty - 4} stroke={el.strokeColor} strokeWidth="1.2" />
          {showDimensions && (
            <text x={cx} y={ty - 7} textAnchor="middle" fontSize="9" fontWeight="800" fill={el.strokeColor}>
              {el.widthM.toFixed(2)}م
            </text>
          )}
        </>
      );
    }

    if (el.kind === 'main_double_door') {
      const halfW = (w - jambW * 2) / 2;
      const arcR = Math.min(halfW, h);
      return (
        <>
          {/* Selection hit-box */}
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill={el.fillColor}
            fillOpacity={0.18}
            stroke={isSelected ? '#BA1A24' : 'transparent'}
            strokeWidth={1.5}
            strokeDasharray="3 2"
          />
          {/* Threshold sill */}
          <line x1={x} y1={y} x2={x + w} y2={y} stroke={el.strokeColor} strokeOpacity="0.4" strokeWidth="2" />
          {/* Left & Right Door Jambs */}
          <rect x={x} y={y - 2} width={jambW} height={6} fill={el.strokeColor} rx={1} />
          <rect x={x + w - jambW} y={y - 2} width={jambW} height={6} fill={el.strokeColor} rx={1} />
          {/* Left Door Leaf + Brass Handle */}
          <rect x={x + jambW - 1} y={y} width={3.5} height={arcR} fill={el.strokeColor} rx={1} />
          <circle cx={x + jambW + 4.5} cy={y + arcR * 0.8} r={1.8} fill="#d97706" />
          {/* Right Door Leaf + Brass Handle */}
          <rect x={x + w - jambW - 2.5} y={y} width={3.5} height={arcR} fill={el.strokeColor} rx={1} />
          <circle cx={x + w - jambW - 4.5} cy={y + arcR * 0.8} r={1.8} fill="#d97706" />
          {/* Twin Quarter-Circle Swing Arcs */}
          <path
            d={`M ${x + jambW} ${y + arcR} A ${arcR} ${arcR} 0 0 0 ${cx} ${y}`}
            fill={el.fillColor}
            fillOpacity={0.35}
            stroke={el.strokeColor}
            strokeWidth="1.4"
            strokeDasharray="3 2"
          />
          <path
            d={`M ${x + w - jambW} ${y + arcR} A ${arcR} ${arcR} 0 0 1 ${cx} ${y}`}
            fill={el.fillColor}
            fillOpacity={0.35}
            stroke={el.strokeColor}
            strokeWidth="1.4"
            strokeDasharray="3 2"
          />
          {showDimensions && (
            <text x={cx} y={y - 5} textAnchor="middle" fontSize="9" fontWeight="800" fill={el.strokeColor}>
              {el.widthM.toFixed(2)}م
            </text>
          )}
        </>
      );
    }

    // Standard Single Swing Door
    const leafLen = Math.min(w - jambW * 1.5, h);
    return (
      <>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          fill={el.fillColor}
          fillOpacity={0.2}
          stroke={isSelected ? '#BA1A24' : 'transparent'}
          strokeWidth={1.5}
          strokeDasharray="3 2"
        />
        {/* Threshold line */}
        <line x1={x} y1={y} x2={x + w} y2={y} stroke={el.strokeColor} strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="2 2" />
        {/* Door Jambs */}
        <rect x={x} y={y - 2} width={jambW} height={6} fill={el.strokeColor} rx={1} />
        <rect x={x + w - jambW} y={y - 2} width={jambW} height={6} fill={el.strokeColor} rx={1} />
        {/* Solid Wood Door Leaf */}
        <rect x={x + jambW - 1} y={y} width={4} height={leafLen} fill={el.strokeColor} rx={1} />
        {/* Brass Handle */}
        <line x1={x + jambW + 3} y1={y + leafLen * 0.78} x2={x + jambW + 7} y2={y + leafLen * 0.78} stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
        {/* 90-degree Architectural Swing Arc */}
        <path
          d={`M ${x + jambW} ${y + leafLen} A ${leafLen} ${leafLen} 0 0 0 ${x + w - jambW} ${y}`}
          fill={el.fillColor}
          fillOpacity={0.42}
          stroke={el.strokeColor}
          strokeWidth="1.5"
          strokeDasharray="4 2"
        />
        {showDimensions && (
          <text x={cx} y={y - 5} textAnchor="middle" fontSize="9" fontWeight="800" fill={el.strokeColor}>
            {el.widthM.toFixed(2)}م
          </text>
        )}
      </>
    );
  }

  /* ==================== 4. WINDOWS & GLASS FACADES ==================== */
  if (el.category === 'window') {
    return (
      <>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={1}
          fill={el.fillColor}
          stroke={isSelected ? '#BA1A24' : el.strokeColor}
          strokeWidth={isSelected ? 2.4 : 1.5}
        />
        {/* Double Glazing Lines */}
        <line x1={x + 2} y1={y + h * 0.35} x2={x + w - 2} y2={y + h * 0.35} stroke={el.strokeColor} strokeWidth="1.2" />
        <line x1={x + 2} y1={y + h * 0.65} x2={x + w - 2} y2={y + h * 0.65} stroke={el.strokeColor} strokeWidth="1.2" />
        {/* End Frames & Center Mullion */}
        <rect x={x} y={y} width={4} height={h} fill={el.strokeColor} />
        <rect x={x + w - 4} y={y} width={4} height={h} fill={el.strokeColor} />
        {w > 36 && <rect x={cx - 1.5} y={y} width={3} height={h} fill={el.strokeColor} />}
        {showDimensions && (
          <text x={cx} y={y - 4} textAnchor="middle" fontSize="9" fontWeight="800" fill={el.strokeColor}>
            {el.widthM.toFixed(2)}م
          </text>
        )}
      </>
    );
  }

  /* ==================== 5. MEP NETWORKS ==================== */
  if (el.category === 'network') {
    const bandH = Math.max(10, h);
    const ty = cy - bandH / 2;
    return (
      <>
        <rect
          x={x}
          y={ty}
          width={w}
          height={bandH}
          rx={bandH / 2}
          fill={el.fillColor}
          fillOpacity={0.75}
          stroke={isSelected ? '#BA1A24' : el.strokeColor}
          strokeWidth={isSelected ? 2.5 : 1.5}
          strokeDasharray="6 3"
        />
        {/* Left Distribution Node */}
        <rect x={x + 2} y={ty + 1} width={Math.min(18, bandH)} height={bandH - 2} rx={3} fill={el.strokeColor} />
        {el.kind === 'electrical_network' && (
          <polygon
            points={`${x + 11},${ty + 2} ${x + 7},${cy} ${x + 10},${cy} ${x + 8},${ty + bandH - 2} ${x + 14},${cy - 1} ${x + 11},${cy - 1}`}
            fill="#FEF08A"
          />
        )}
        {el.kind === 'plumbing_water' && (
          <path
            d={`M ${x + 11} ${ty + 3} C ${x + 14} ${cy} ${x + 15} ${ty + bandH - 3} ${x + 11} ${ty + bandH - 3} C ${x + 7} ${ty + bandH - 3} ${x + 8} ${cy} ${x + 11} ${ty + 3} Z`}
            fill="#E0F2FE"
          />
        )}
        {el.kind === 'hvac_network' && (
          <g stroke="#ffffff" strokeWidth="1.2">
            <line x1={x + 6} y1={ty + 4} x2={x + 15} y2={ty + bandH - 4} />
            <line x1={x + 15} y1={ty + 4} x2={x + 6} y2={ty + bandH - 4} />
          </g>
        )}
        {el.kind === 'data_cctv_network' && (
          <circle cx={x + 11} cy={cy} r={3.5} fill="#ffffff" />
        )}
        {/* Right Termination Node */}
        <circle cx={x + w - 7} cy={cy} r={4.5} fill={el.strokeColor} />
        <circle cx={x + w - 7} cy={cy} r={2} fill="#ffffff" />
        {w > 60 && (
          <text
            x={cx}
            y={cy}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="9"
            fontWeight="800"
            fill="#0b2242"
          >
            {isAr ? el.labelAr : el.labelEn} ({el.widthM.toFixed(1)}م)
          </text>
        )}
      </>
    );
  }

  /* ==================== 6. REALISTIC TOP-DOWN FURNITURE SYMBOLS ==================== */
  const strokeW = isSelected ? 2.4 : 1.4;
  const strokeCol = isSelected ? '#BA1A24' : el.strokeColor;

  // A. DOUBLE BED (Headboard + Mattress + Two Pillows + Folded Duvet)
  if (el.kind === 'bed_double_item') {
    const headH = Math.max(4, h * 0.1);
    const pillowW = w * 0.36;
    const pillowH = Math.max(6, h * 0.18);
    return (
      <>
        {/* Wooden Bed Frame & Headboard */}
        <rect x={x} y={y} width={w} height={h} rx={4} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        <rect x={x} y={y} width={w} height={headH} rx={2} fill={el.strokeColor} />
        {/* Left & Right Pillows */}
        <rect x={x + w * 0.09} y={y + headH + 3} width={pillowW} height={pillowH} rx={3} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + w * 0.55} y={y + headH + 3} width={pillowW} height={pillowH} rx={3} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        {/* Folded Duvet / Blanket Line */}
        <path
          d={`M ${x + 2} ${y + headH + pillowH + 8} Q ${cx} ${y + headH + pillowH + 14} ${x + w - 2} ${y + headH + pillowH + 8} L ${x + w - 2} ${y + h - 3} L ${x + 2} ${y + h - 3} Z`}
          fill="#ffffff"
          fillOpacity="0.45"
          stroke={el.strokeColor}
          strokeOpacity="0.5"
          strokeWidth="1"
        />
        {w > 44 && (
          <text x={cx} y={y + h * 0.72} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0b2242">
            {el.widthM.toFixed(1)}×{el.lengthM.toFixed(1)}م
          </text>
        )}
      </>
    );
  }

  // B. LIVING ROOM SOFA (Backrest + Left/Right Armrests + 3 Cushions)
  if (el.kind === 'sofa_set') {
    const backD = Math.max(5, h * 0.24);
    const armW = Math.max(5, w * 0.11);
    const innerW = w - armW * 2;
    const cushionW = innerW / 3;
    return (
      <>
        <rect x={x} y={y} width={w} height={h} rx={6} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        {/* Backrest */}
        <rect x={x + 1} y={y + 1} width={w - 2} height={backD} rx={4} fill={el.strokeColor} fillOpacity="0.35" stroke={el.strokeColor} strokeWidth="1" />
        {/* Left & Right Armrests */}
        <rect x={x + 1} y={y + backD * 0.4} width={armW} height={h - backD * 0.4 - 1} rx={3} fill={el.strokeColor} fillOpacity="0.3" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + w - armW - 1} y={y + backD * 0.4} width={armW} height={h - backD * 0.4 - 1} rx={3} fill={el.strokeColor} fillOpacity="0.3" stroke={el.strokeColor} strokeWidth="1" />
        {/* 3 Seat Cushion Dividers */}
        <line x1={x + armW + cushionW} y1={y + backD} x2={x + armW + cushionW} y2={y + h - 2} stroke={el.strokeColor} strokeOpacity="0.65" strokeWidth="1" />
        <line x1={x + armW + cushionW * 2} y1={y + backD} x2={x + armW + cushionW * 2} y2={y + h - 2} stroke={el.strokeColor} strokeOpacity="0.65" strokeWidth="1" />
        {w > 48 && (
          <text x={cx} y={y + backD + (h - backD) / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="800" fill="#0b2242">
            {isAr ? 'كنبة' : 'Sofa'}
          </text>
        )}
      </>
    );
  }

  // C. DINING TABLE WITH 6 CHAIRS
  if (el.kind === 'dining_table_item') {
    const chSize = Math.max(5, Math.min(11, Math.min(w, h) * 0.2));
    const tblX = x + chSize * 0.8;
    const tblY = y + chSize * 0.8;
    const tblW = Math.max(12, w - chSize * 1.6);
    const tblH = Math.max(10, h - chSize * 1.6);
    return (
      <>
        {/* Top 2 Chairs + Bottom 2 Chairs */}
        <rect x={x + w * 0.24} y={y} width={chSize} height={chSize} rx={2} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + w * 0.62} y={y} width={chSize} height={chSize} rx={2} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + w * 0.24} y={y + h - chSize} width={chSize} height={chSize} rx={2} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + w * 0.62} y={y + h - chSize} width={chSize} height={chSize} rx={2} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        {/* End Chairs */}
        <rect x={x} y={cy - chSize / 2} width={chSize} height={chSize} rx={2} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + w - chSize} y={cy - chSize / 2} width={chSize} height={chSize} rx={2} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        {/* Dining Table Top */}
        <rect x={tblX} y={tblY} width={tblW} height={tblH} rx={4} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        {w > 48 && (
          <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize="8" fontWeight="800" fill="#0b2242">
            {isAr ? 'سفرة' : 'Dining'}
          </text>
        )}
      </>
    );
  }

  // D. CONFERENCE TABLE WITH 8 BOARDROOM CHAIRS
  if (el.kind === 'conference_table') {
    const ch = Math.max(5, Math.min(11, Math.min(w, h) * 0.18));
    return (
      <>
        {[0.18, 0.44, 0.7].map((ratio, idx) => (
          <React.Fragment key={`conf-ch-${idx}`}>
            <rect x={x + w * ratio} y={y} width={ch} height={ch} rx={3} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
            <rect x={x + w * ratio} y={y + h - ch} width={ch} height={ch} rx={3} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
          </React.Fragment>
        ))}
        <rect x={x} y={cy - ch / 2} width={ch} height={ch} rx={3} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + w - ch} y={cy - ch / 2} width={ch} height={ch} rx={3} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1" />
        <rect x={x + ch * 0.7} y={y + ch * 0.7} width={w - ch * 1.4} height={h - ch * 1.4} rx={10} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        <rect x={cx - 8} y={cy - 3} width={16} height={6} rx={2} fill={el.strokeColor} fillOpacity="0.35" />
      </>
    );
  }

  // E. OFFICE DESK & WORKSTATION DESK (Desk + Dual Monitor + Swivel Chair)
  if (el.kind === 'office_desk' || el.kind === 'workstation_desk') {
    const deskH = h * 0.58;
    const chairR = Math.max(4, Math.min(11, h * 0.2));
    return (
      <>
        {/* Desk Tabletop */}
        <rect x={x} y={y} width={w} height={deskH} rx={3} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        {/* Monitor Screen */}
        <rect x={cx - w * 0.22} y={y + 3} width={w * 0.44} height={Math.max(3, deskH * 0.18)} rx={1.5} fill={el.strokeColor} />
        {/* Keyboard Pad */}
        <rect x={cx - w * 0.16} y={y + deskH * 0.45} width={w * 0.32} height={Math.max(3, deskH * 0.2)} rx={1} fill="#ffffff" stroke={el.strokeColor} strokeWidth="0.8" />
        {/* Office Swivel Chair */}
        <circle cx={cx} cy={y + deskH + chairR + 2} r={chairR} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1.4" />
        <path
          d={`M ${cx - chairR * 0.8} ${y + deskH + chairR * 1.4 + 2} A ${chairR} ${chairR} 0 0 0 ${cx + chairR * 0.8} ${y + deskH + chairR * 1.4 + 2}`}
          fill="none"
          stroke={el.strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </>
    );
  }

  // F. WARDROBE CLOSET (Sliding Panels + Hanger Rod Zig-Zag)
  if (el.kind === 'wardrobe_item') {
    return (
      <>
        <rect x={x} y={y} width={w} height={h} rx={2} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        <line x1={cx} y1={y} x2={cx} y2={y + h} stroke={el.strokeColor} strokeWidth="1.4" />
        {/* Internal hanging line */}
        <line x1={x + 4} y1={cy} x2={x + w - 4} y2={cy} stroke={el.strokeColor} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 2" />
        {/* Chrome Handles */}
        <circle cx={cx - 4} cy={y + h - 4} r={1.8} fill={el.strokeColor} />
        <circle cx={cx + 4} cy={y + h - 4} r={1.8} fill={el.strokeColor} />
      </>
    );
  }

  // G. KITCHEN COUNTER (Countertop + Sink Basin + 4-Burner Stove)
  if (el.kind === 'kitchen_counter') {
    const sinkW = Math.min(w * 0.3, 30);
    const sinkH = Math.max(8, h * 0.65);
    const stoveW = Math.min(w * 0.28, 28);
    const bR = Math.max(2, Math.min(5, stoveW * 0.16));
    return (
      <>
        <rect x={x} y={y} width={w} height={h} rx={2} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        {/* Sink Basin + Faucet */}
        <rect x={x + w * 0.12} y={cy - sinkH / 2} width={sinkW} height={sinkH} rx={3} fill="#ffffff" stroke={el.strokeColor} strokeWidth="1.2" />
        <circle cx={x + w * 0.12 + sinkW / 2} cy={cy} r={2} fill={el.strokeColor} />
        {/* 4-Burner Stove Top */}
        <rect x={x + w * 0.6} y={cy - sinkH / 2} width={stoveW} height={sinkH} rx={2} fill="#1e293b" fillOpacity="0.14" stroke={el.strokeColor} strokeWidth="1" />
        <circle cx={x + w * 0.6 + stoveW * 0.3} cy={cy - sinkH * 0.22} r={bR} fill="none" stroke={el.strokeColor} strokeWidth="1.2" />
        <circle cx={x + w * 0.6 + stoveW * 0.7} cy={cy - sinkH * 0.22} r={bR} fill="none" stroke={el.strokeColor} strokeWidth="1.2" />
        <circle cx={x + w * 0.6 + stoveW * 0.3} cy={cy + sinkH * 0.22} r={bR} fill="none" stroke={el.strokeColor} strokeWidth="1.2" />
        <circle cx={x + w * 0.6 + stoveW * 0.7} cy={cy + sinkH * 0.22} r={bR} fill="none" stroke={el.strokeColor} strokeWidth="1.2" />
      </>
    );
  }

  // H. BATHTUB & VANITY FIXTURE
  if (el.kind === 'bath_fixture') {
    return (
      <>
        <rect x={x} y={y} width={w} height={h} rx={4} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
        {/* Inner Soaking Oval Basin */}
        <rect
          x={x + 5}
          y={y + 4}
          width={Math.max(10, w - 10)}
          height={Math.max(8, h - 8)}
          rx={Math.max(6, (h - 8) / 2)}
          fill="#ffffff"
          stroke={el.strokeColor}
          strokeWidth="1.3"
        />
        {/* Chrome Drain & Faucet */}
        <circle cx={x + 12} cy={cy} r={2.2} fill={el.strokeColor} />
        <rect x={x + 3} y={cy - 2} width={5} height={4} rx={1} fill="#64748b" />
      </>
    );
  }

  // Fallback generic furniture
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={4} fill={el.fillColor} stroke={strokeCol} strokeWidth={strokeW} />
      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize="8.5" fontWeight="800" fill="#0b2242">
        {isAr ? el.labelAr : el.labelEn}
      </text>
    </>
  );
};

/**
 * Miniature SVG icon preview showing the exact real shape of the catalog element
 * (bed looks like a bed, door looks like a door, sofa looks like a sofa, etc.)
 */
export const CatalogMiniShapePreview: React.FC<{
  kind: string;
  category: FloorPlanElement['category'];
  fillColor: string;
  strokeColor: string;
}> = ({ kind, category, fillColor, strokeColor }) => {
  const aspectBox =
    category === 'wall' && kind !== 'concrete_column'
      ? { x: 4, y: 15, w: 36, h: 10 }
      : category === 'window' || category === 'network'
        ? { x: 4, y: 13, w: 36, h: 14 }
        : category === 'door'
          ? { x: 8, y: 8, w: 28, h: 26 }
          : { x: 6, y: 7, w: 32, h: 26 };

  return (
    <svg viewBox="0 0 44 40" className="w-11 h-10 shrink-0 overflow-visible" aria-hidden="true">
      <ArchitecturalCadShape
        el={{
          id: `prev_${kind}`,
          category,
          kind,
          labelAr: '',
          labelEn: '',
          widthM: 2,
          lengthM: 2,
          fillColor,
          strokeColor,
          opacity: 0.9,
        }}
        x={aspectBox.x}
        y={aspectBox.y}
        w={aspectBox.w}
        h={aspectBox.h}
        showDimensions={false}
      />
    </svg>
  );
};
