import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenTool } from 'lucide-react';
import type { Lang } from '../types';

interface SignaturePadProps {
  lang: Lang;
  onSaveSignature: (dataUrl: string) => void;
}

const PEN_COLORS = [
  { label: 'Navy', value: '#0b2242' },
  { label: 'Blue', value: '#1e4e8c' },
  { label: 'Black', value: '#0f172a' },
];

export const SignaturePad: React.FC<SignaturePadProps> = ({ lang, onSaveSignature }) => {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasDrawnRef = useRef(false);
  const [penColor, setPenColor] = useState('#0b2242');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
  }, []);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    hasDrawnRef.current = true;
    const pt = getPoint(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawnRef.current) return;
    onSaveSignature(canvas.toDataURL('image/png'));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[#0b2242] inline-flex items-center gap-1.5">
          <PenTool className="w-3.5 h-3.5 text-[#1e4e8c]" />
          <span>{isAr ? 'لوحة التوقيع المباشر (باللمس أو الماوس)' : 'Direct Signature Pad (Touch / Mouse)'}</span>
        </span>
        <div className="flex items-center gap-1.5">
          {PEN_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setPenColor(c.value)}
              aria-label={`Pen color ${c.label}`}
              className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                penColor === c.value ? 'border-amber-400 scale-110' : 'border-white'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={420}
        height={130}
        data-testid="signature-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-28 rounded-lg bg-white border border-dashed border-slate-300 touch-none cursor-crosshair"
      />

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>{isAr ? 'مسح' : 'Clear'}</span>
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1 rounded-lg bg-[#0b2242] hover:bg-[#1e4e8c] text-white px-3 py-1 text-xs font-extrabold cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{isAr ? 'اعتماد التوقيع' : 'Apply Signature'}</span>
        </button>
      </div>
    </div>
  );
};
