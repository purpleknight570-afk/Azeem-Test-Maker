import React, { useEffect, useRef, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import type { SyllabusImageInput } from "../types/exam";
import { buildDataUrl, loadImageFromDataUrl } from "../utils/imageUtils";

interface ImageCropModalProps {
  image: SyllabusImageInput;
  onSave: (croppedImage: SyllabusImageInput) => void;
  onClose: () => void;
}

interface NormalizedRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

type DragMode =
  | { type: "none" }
  | { type: "draw"; startX: number; startY: number }
  | { type: "move"; startX: number; startY: number; orig: NormalizedRect }
  | { type: "resize"; corner: "nw" | "ne" | "sw" | "se"; orig: NormalizedRect };

type AspectPreset = "free" | "16:9" | "4:3" | "1:1";

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  image,
  onSave,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({
    w: 1,
    h: 1,
  });
  const [crop, setCrop] = useState<NormalizedRect>({
    x: 0.06,
    y: 0.06,
    w: 0.88,
    h: 0.88,
  });
  const [drag, setDrag] = useState<DragMode>({ type: "none" });
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>("free");
  const [isApplying, setIsApplying] = useState(false);

  const srcUrl = buildDataUrl(image);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

  const getRelativePoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: clamp01((clientX - rect.left) / Math.max(1, rect.width)),
      y: clamp01((clientY - rect.top) / Math.max(1, rect.height)),
    };
  };

  const applyAspectRatio = (preset: AspectPreset) => {
    setAspectPreset(preset);
    if (preset === "free") return;

    const targetRatio =
      preset === "16:9" ? 16 / 9 : preset === "4:3" ? 4 / 3 : 1;
    const imgRatio = naturalSize.w / Math.max(1, naturalSize.h);
    // In normalized coordinates, w * naturalW / (h * naturalH) = targetRatio => w / h = targetRatio / imgRatio
    const normRatio = targetRatio / imgRatio;

    let newW = crop.w;
    let newH = newW / normRatio;
    if (newH > 0.9) {
      newH = 0.9;
      newW = newH * normRatio;
    }
    if (newW > 0.9) {
      newW = 0.9;
      newH = newW / normRatio;
    }
    const cx = crop.x + crop.w / 2;
    const cy = crop.y + crop.h / 2;
    setCrop({
      x: clamp01(Math.min(1 - newW, Math.max(0, cx - newW / 2))),
      y: clamp01(Math.min(1 - newH, Math.max(0, cy - newH / 2))),
      w: newW,
      h: newH,
    });
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    mode: DragMode["type"],
    corner?: "nw" | "ne" | "sw" | "se"
  ) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const pt = getRelativePoint(e.clientX, e.clientY);

    if (mode === "move") {
      setDrag({ type: "move", startX: pt.x, startY: pt.y, orig: crop });
    } else if (mode === "resize" && corner) {
      setDrag({ type: "resize", corner, orig: crop });
    } else {
      setDrag({ type: "draw", startX: pt.x, startY: pt.y });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (drag.type === "none") return;
    const pt = getRelativePoint(e.clientX, e.clientY);

    if (drag.type === "move") {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      const nextX = Math.max(0, Math.min(1 - drag.orig.w, drag.orig.x + dx));
      const nextY = Math.max(0, Math.min(1 - drag.orig.h, drag.orig.y + dy));
      setCrop({ ...drag.orig, x: nextX, y: nextY });
    } else if (drag.type === "draw") {
      const x = Math.min(drag.startX, pt.x);
      const y = Math.min(drag.startY, pt.y);
      const w = Math.max(0.04, Math.abs(pt.x - drag.startX));
      const h = Math.max(0.04, Math.abs(pt.y - drag.startY));
      setCrop({
        x,
        y,
        w: Math.min(1 - x, w),
        h: Math.min(1 - y, h),
      });
      setAspectPreset("free");
    } else if (drag.type === "resize") {
      const minSize = 0.05;
      let left = drag.orig.x;
      let top = drag.orig.y;
      let right = drag.orig.x + drag.orig.w;
      let bottom = drag.orig.y + drag.orig.h;

      if (drag.corner === "nw" || drag.corner === "sw") {
        left = Math.min(pt.x, right - minSize);
      }
      if (drag.corner === "ne" || drag.corner === "se") {
        right = Math.max(pt.x, left + minSize);
      }
      if (drag.corner === "nw" || drag.corner === "ne") {
        top = Math.min(pt.y, bottom - minSize);
      }
      if (drag.corner === "sw" || drag.corner === "se") {
        bottom = Math.max(pt.y, top + minSize);
      }

      setCrop({
        x: clamp01(left),
        y: clamp01(top),
        w: clamp01(right - left),
        h: clamp01(bottom - top),
      });
      setAspectPreset("free");
    }
  };

  const handlePointerUp = () => {
    setDrag({ type: "none" });
  };

  const handleApplyCrop = async () => {
    setIsApplying(true);
    try {
      const img = await loadImageFromDataUrl(srcUrl);
      const sx = Math.round(crop.x * img.naturalWidth);
      const sy = Math.round(crop.y * img.naturalHeight);
      const sw = Math.max(16, Math.round(crop.w * img.naturalWidth));
      const sh = Math.max(16, Math.round(crop.h * img.naturalHeight));

      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const outMime: SyllabusImageInput["mimeType"] =
        image.mimeType === "image/png" ? "image/png" : "image/jpeg";
      const exported = canvas.toDataURL(outMime, 0.92);
      const base64 = exported.split(",")[1] ?? "";

      onSave({
        ...image,
        mimeType: outMime,
        dataBase64: base64,
        sizeBytes: Math.round((base64.length * 3) / 4),
      });
    } finally {
      setIsApplying(false);
    }
  };

  const outWidthPx = Math.max(1, Math.round(crop.w * naturalSize.w));
  const outHeightPx = Math.max(1, Math.round(crop.h * naturalSize.h));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop syllabus image"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl overflow-hidden shadow-xl flex flex-col max-h-[92vh]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Crop Image
            </h2>
            <p className="text-xs text-slate-500">
              Drag to select the syllabus section, move the box, or drag corners to resize.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cropper"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-lg">
            {(["free", "16:9", "4:3", "1:1"] as AspectPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyAspectRatio(preset)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                  aspectPreset === preset
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {preset === "free" ? "Freeform" : preset}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {outWidthPx} × {outHeightPx} px
            </span>
            <button
              type="button"
              onClick={() => {
                setAspectPreset("free");
                setCrop({ x: 0, y: 0, w: 1, h: 1 });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Full Image</span>
            </button>
          </div>
        </div>

        {/* Interactive Canvas Stage */}
        <div className="p-5 bg-slate-900 flex-1 overflow-auto flex items-center justify-center select-none">
          <div
            ref={containerRef}
            onPointerDown={(e) => handlePointerDown(e, "draw")}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative inline-block max-w-full cursor-crosshair touch-none"
          >
            <img
              src={srcUrl}
              alt={image.name}
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({
                  w: el.naturalWidth || 1,
                  h: el.naturalHeight || 1,
                });
              }}
              className="block max-h-[54vh] max-w-full object-contain pointer-events-none"
            />

            {/* Dimmed outer mask using 4 panels */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: "rgba(15, 23, 42, 0.55)",
                clipPath: `polygon(
                  0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%,
                  ${crop.x * 100}% ${crop.y * 100}%,
                  ${crop.x * 100}% ${(crop.y + crop.h) * 100}%,
                  ${(crop.x + crop.w) * 100}% ${(crop.y + crop.h) * 100}%,
                  ${(crop.x + crop.w) * 100}% ${crop.y * 100}%,
                  ${crop.x * 100}% ${crop.y * 100}%
                )`,
              }}
            />

            {/* Active Crop Box */}
            <div
              onPointerDown={(e) => handlePointerDown(e, "move")}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
              className="absolute border-2 border-white cursor-move"
            >
              {/* Rule-of-thirds guides */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                <div className="border-r border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-b border-white/30" />
                <div className="border-r border-white/30" />
                <div className="border-r border-white/30" />
                <div />
              </div>

              {/* Corner handles */}
              {(
                [
                  { corner: "nw", pos: "-top-1.5 -left-1.5 cursor-nwse-resize" },
                  { corner: "ne", pos: "-top-1.5 -right-1.5 cursor-nesw-resize" },
                  { corner: "sw", pos: "-bottom-1.5 -left-1.5 cursor-nesw-resize" },
                  { corner: "se", pos: "-bottom-1.5 -right-1.5 cursor-nwse-resize" },
                ] as const
              ).map((h) => (
                <button
                  key={h.corner}
                  type="button"
                  aria-label={`Resize ${h.corner}`}
                  onPointerDown={(e) => handlePointerDown(e, "resize", h.corner)}
                  className={`absolute w-3.5 h-3.5 bg-white border border-blue-700 rounded-xs ${h.pos}`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isApplying}
            onClick={handleApplyCrop}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:bg-slate-400 transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isApplying ? "Cropping..." : "Apply Crop"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
