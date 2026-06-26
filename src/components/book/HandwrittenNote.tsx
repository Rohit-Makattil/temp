"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import { Move, X, Copy, RotateCcw } from "lucide-react";

export interface StrokePath {
  points: { x: number; y: number }[]; // relative to card dimensions (0 to 1)
  color: string;
  width: number;
}

export interface NoteCard {
  id: string;
  x: number; // percentage of page width
  y: number; // percentage of page height
  width: number; // percentage of page width
  height: number; // percentage of page height
  paths: StrokePath[];
}

interface Props {
  note: NoteCard;
  pageWidth: number;
  pageHeight: number;
  drawModeActive: boolean;
  drawColor: string;
  drawWidth: number;
  onUpdate: (updatedNote: NoteCard) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

export default function HandwrittenNote({
  note,
  pageWidth,
  pageHeight,
  drawModeActive,
  drawColor,
  drawWidth,
  onUpdate,
  onDelete,
  onDuplicate,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<{ x: number; y: number }[]>([]);

  // Dragging state
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Resizing state
  const [isResizing, setIsResizing] = useState(false);
  const [resizeStart, setResizeStart] = useState({ w: 0, h: 0, x: 0, y: 0 });

  // Convert percentages to actual pixel values for absolute layout
  const pixelX = (note.x / 100) * pageWidth;
  const pixelY = (note.y / 100) * pageHeight;
  const pixelW = (note.width / 100) * pageWidth;
  const pixelH = (note.height / 100) * pageHeight;

  // Redraw the canvas content whenever dimensions or paths change
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    note.paths.forEach((path) => {
      if (path.points.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = path.color;
      ctx.lineWidth = path.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.moveTo(path.points[0].x * canvas.width, path.points[0].y * canvas.height);
      for (let i = 1; i < path.points.length; i++) {
        ctx.lineTo(path.points[i].x * canvas.width, path.points[i].y * canvas.height);
      }
      ctx.stroke();
    });
  }, [note.paths]);

  useEffect(() => {
    redrawCanvas();
  }, [note.width, note.height, redrawCanvas, pageWidth, pageHeight]);

  // Draggable logic
  const handleDragStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  // Resizable logic
  const handleResizeStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsResizing(true);
    setResizeStart({
      w: pixelW,
      h: pixelH,
      x: e.clientX,
      y: e.clientY,
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        const newX = Math.max(0, Math.min(100 - note.width, note.x + (dx / pageWidth) * 100));
        const newY = Math.max(0, Math.min(100 - note.height, note.y + (dy / pageHeight) * 100));
        
        onUpdate({
          ...note,
          x: newX,
          y: newY,
        });
        setDragStart({ x: e.clientX, y: e.clientY });
      }

      if (isResizing) {
        const dw = e.clientX - resizeStart.x;
        const dh = e.clientY - resizeStart.y;
        
        // Capped dimensions (min size: 80px width, 60px height)
        const newW = Math.max(80, resizeStart.w + dw);
        const newH = Math.max(60, resizeStart.h + dh);

        onUpdate({
          ...note,
          width: (newW / pageWidth) * 100,
          height: (newH / pageHeight) * 100,
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    if (isDragging || isResizing) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, isResizing, dragStart, resizeStart, note, pageWidth, pageHeight, onUpdate]);

  // Handwriting canvas draw logic
  const getCanvasRelativeCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width; // 0 to 1 normalized
    const y = (e.clientY - rect.top) / rect.height; // 0 to 1 normalized
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawModeActive) return;
    e.stopPropagation();

    const pt = getCanvasRelativeCoords(e);
    setIsDrawing(true);
    setCurrentPoints([pt]);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !drawModeActive) return;
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pt = getCanvasRelativeCoords(e);
    const nextPoints = [...currentPoints, pt];
    setCurrentPoints(nextPoints);

    // Draw active stroke path preview
    redrawCanvas();
    ctx.beginPath();
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = drawWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.moveTo(currentPoints[0].x * canvas.width, currentPoints[0].y * canvas.height);
    for (let i = 1; i < nextPoints.length; i++) {
      ctx.lineTo(nextPoints[i].x * canvas.width, nextPoints[i].y * canvas.height);
    }
    ctx.stroke();
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !drawModeActive) return;
    e.stopPropagation();
    setIsDrawing(false);

    const pt = getCanvasRelativeCoords(e);
    const finalPoints = [...currentPoints, pt];

    if (finalPoints.length >= 2) {
      const newPath: StrokePath = {
        points: finalPoints,
        color: drawColor,
        width: drawWidth,
      };

      onUpdate({
        ...note,
        paths: [...note.paths, newPath],
      });
    }
    setCurrentPoints([]);
  };

  const clearNote = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdate({
      ...note,
      paths: [],
    });
  };

  return (
    <div
      ref={containerRef}
      className={`absolute border border-amber-900/20 bg-[#FDFBF7] shadow-xl rounded-lg overflow-hidden flex flex-col z-40 transition-shadow ${
        drawModeActive ? "hover:shadow-2xl" : "pointer-events-auto"
      }`}
      style={{
        left: `${pixelX}px`,
        top: `${pixelY}px`,
        width: `${pixelW}px`,
        height: `${pixelH}px`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header bar for dragging & options */}
      <div 
        className="h-6 bg-amber-800/10 border-b border-amber-900/10 px-2 flex justify-between items-center select-none cursor-move"
        onMouseDown={handleDragStart}
      >
        <div className="flex items-center gap-1.5 text-amber-900/50">
          <Move size={10} />
          <span className="text-[9px] font-sans font-bold uppercase tracking-wider">Handwritten Note</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={clearNote} title="Clear scribbles" className="text-amber-900/60 hover:text-amber-950 cursor-pointer">
            <RotateCcw size={10} />
          </button>
          <button onClick={onDuplicate} title="Duplicate note" className="text-amber-900/60 hover:text-amber-950 cursor-pointer">
            <Copy size={10} />
          </button>
          <button onClick={onDelete} title="Delete note" className="text-red-700 hover:text-red-950 cursor-pointer">
            <X size={10} />
          </button>
        </div>
      </div>

      {/* Scribble Drawing Area */}
      <div className="flex-1 relative bg-amber-50/10">
        <canvas
          ref={canvasRef}
          width={Math.floor(pixelW)}
          height={Math.floor(pixelH - 24)} // deduct header height
          className={`w-full h-full block ${drawModeActive ? "cursor-pencil" : "pointer-events-none"}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        />
      </div>

      {/* Resize Handle at Bottom Right */}
      <div
        className="absolute bottom-0 right-0 w-3.5 h-3.5 cursor-se-resize bg-amber-800/20 border-l border-t border-amber-950/20 rounded-tl flex items-end justify-end pb-0.5 pr-0.5"
        onMouseDown={handleResizeStart}
      >
        {/* Resize diagonal lines icon */}
        <svg className="w-1.5 h-1.5 text-amber-900/60" viewBox="0 0 6 6" fill="currentColor">
          <path d="M6,0 L0,6 L6,6 Z" />
        </svg>
      </div>
    </div>
  );
}
