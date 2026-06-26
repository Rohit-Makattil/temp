"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";

export interface DrawingPath {
  id: string;
  type: "pencil" | "highlighter" | "eraser" | "rectangle" | "circle" | "arrow" | "line";
  color: string;
  width: number;
  opacity: number;
  points: { x: number; y: number }[]; // percentage coordinates (0-100)
}

interface Props {
  width: number;
  height: number;
  drawModeActive: boolean;
  activeDrawTool: "pencil" | "highlighter" | "eraser" | "rectangle" | "circle" | "arrow" | "line";
  drawColor: string;
  drawWidth: number;
  drawOpacity: number;
  savedPaths: DrawingPath[];
  onPathsChange: (newPaths: DrawingPath[]) => void;
}

const drawPathOnContext = (
  ctx: CanvasRenderingContext2D,
  path: DrawingPath,
  canvasW: number,
  canvasH: number
) => {
  if (path.points.length < 2) return;

  ctx.save();
  ctx.strokeStyle = path.color;
  ctx.lineWidth = (path.width * canvasW) / 800; // scale line width relative to canvas size
  ctx.globalAlpha = path.opacity;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (path.type === "highlighter") {
    ctx.globalCompositeOperation = "multiply";
  } else if (path.type === "eraser") {
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = (path.width * 2 * canvasW) / 800; // eraser has double radius
  } else {
    ctx.globalCompositeOperation = "source-over";
  }

  const startX = (path.points[0].x / 100) * canvasW;
  const startY = (path.points[0].y / 100) * canvasH;

  if (path.type === "pencil" || path.type === "highlighter" || path.type === "eraser") {
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    for (let i = 1; i < path.points.length; i++) {
      const ptX = (path.points[i].x / 100) * canvasW;
      const ptY = (path.points[i].y / 100) * canvasH;
      ctx.lineTo(ptX, ptY);
    }
    ctx.stroke();
  } else if (path.type === "line") {
    const endX = (path.points[1].x / 100) * canvasW;
    const endY = (path.points[1].y / 100) * canvasH;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  } else if (path.type === "rectangle") {
    const endX = (path.points[1].x / 100) * canvasW;
    const endY = (path.points[1].y / 100) * canvasH;
    ctx.beginPath();
    ctx.rect(startX, startY, endX - startX, endY - startY);
    ctx.stroke();
  } else if (path.type === "circle") {
    const endX = (path.points[1].x / 100) * canvasW;
    const endY = (path.points[1].y / 100) * canvasH;
    const radiusX = Math.abs(endX - startX) / 2;
    const radiusY = Math.abs(endY - startY) / 2;
    const centerX = startX + (endX - startX) / 2;
    const centerY = startY + (endY - startY) / 2;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
    ctx.stroke();
  } else if (path.type === "arrow") {
    const endX = (path.points[1].x / 100) * canvasW;
    const endY = (path.points[1].y / 100) * canvasH;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Draw arrow head
    const angle = Math.atan2(endY - startY, endX - startX);
    const headLength = (15 * canvasW) / 800; // scale arrowhead
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(
      endX - headLength * Math.cos(angle - Math.PI / 6),
      endY - headLength * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(endX, endY);
    ctx.lineTo(
      endX - headLength * Math.cos(angle + Math.PI / 6),
      endY - headLength * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  }

  ctx.restore();
};

export default function DrawingCanvas({
  width,
  height,
  drawModeActive,
  activeDrawTool,
  drawColor,
  drawWidth,
  drawOpacity,
  savedPaths,
  onPathsChange,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<{ x: number; y: number }[]>([]);

  // Clears and draws all saved vector paths
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    savedPaths.forEach((path) => {
      drawPathOnContext(ctx, path, canvas.width, canvas.height);
    });
  }, [savedPaths]);

  // Redraw canvas whenever dimensions or saved paths change
  useEffect(() => {
    redrawCanvas();
  }, [width, height, redrawCanvas]);

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    return { x: xPct, y: yPct };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawModeActive) return;
    e.stopPropagation();

    const pt = getCanvasCoords(e);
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

    const pt = getCanvasCoords(e);

    // Draw active stroke preview dynamically
    let nextPoints: { x: number; y: number }[] = [];
    if (activeDrawTool === "pencil" || activeDrawTool === "highlighter" || activeDrawTool === "eraser") {
      nextPoints = [...currentPoints, pt];
      setCurrentPoints(nextPoints);
    } else {
      // Shape tools only store [startPoint, currentCursorPoint]
      nextPoints = [currentPoints[0], pt];
    }

    // Redraw canvas with preview
    redrawCanvas();
    const previewPath: DrawingPath = {
      id: "preview",
      type: activeDrawTool,
      color: drawColor,
      width: drawWidth,
      opacity: drawOpacity,
      points: nextPoints,
    };
    drawPathOnContext(ctx, previewPath, canvas.width, canvas.height);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !drawModeActive) return;
    e.stopPropagation();
    setIsDrawing(false);

    const pt = getCanvasCoords(e);
    let finalPoints = [...currentPoints, pt];
    if (activeDrawTool !== "pencil" && activeDrawTool !== "highlighter" && activeDrawTool !== "eraser") {
      finalPoints = [currentPoints[0], pt];
    }

    if (finalPoints.length >= 2) {
      const newPath: DrawingPath = {
        id: crypto.randomUUID(),
        type: activeDrawTool,
        color: drawColor,
        width: drawWidth,
        opacity: drawOpacity,
        points: finalPoints,
      };

      onPathsChange([...savedPaths, newPath]);
    }
    setCurrentPoints([]);
  };

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={`absolute inset-0 z-30 pointer-events-auto ${
        drawModeActive ? "cursor-crosshair" : "pointer-events-none"
      }`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    />
  );
}
