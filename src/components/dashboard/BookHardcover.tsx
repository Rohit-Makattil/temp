"use client";

import React, { useMemo } from "react";
import { Document, Page } from "react-pdf";
import { BookOpen, Star, Shield, Award } from "lucide-react";

interface Props {
  bookId: string;
  title: string;
  totalPages: number;
  pdfUrl?: string;
  progressPct?: number;
  isFinished?: boolean;
}

interface CoverTheme {
  name: string;
  bg: string;
  text: string;
  gold: string;
  spine: string;
  pattern: string;
  fontClass: string;
}

const COVER_THEMES: CoverTheme[] = [
  {
    name: "Leather Brown",
    bg: "radial-gradient(#4a2b11 30%, #261203 90%)",
    text: "text-amber-100",
    gold: "border-amber-400/40 text-amber-300/80",
    spine: "#231102",
    pattern: "bg-radial-patternopacity-10",
    fontClass: "font-serif",
  },
  {
    name: "Deep Burgundy",
    bg: "radial-gradient(#600010 30%, #300008 90%)",
    text: "text-red-100",
    gold: "border-amber-300/35 text-amber-200/80",
    spine: "#2a0006",
    pattern: "",
    fontClass: "font-serif",
  },
  {
    name: "Forest Green",
    bg: "radial-gradient(#0c3621 30%, #03140a 90%)",
    text: "text-emerald-100",
    gold: "border-amber-400/30 text-amber-300/70",
    spine: "#020f07",
    pattern: "",
    fontClass: "font-serif",
  },
  {
    name: "Royal Blue",
    bg: "radial-gradient(#0f2557 30%, #050d26 90%)",
    text: "text-blue-100",
    gold: "border-amber-300/40 text-amber-200/80",
    spine: "#030a1e",
    pattern: "",
    fontClass: "font-serif",
  },
  {
    name: "Black Cloth",
    bg: "radial-gradient(#1a1a1a 40%, #050505 90%)",
    text: "text-gray-100",
    gold: "border-amber-500/25 text-amber-400/70",
    spine: "#000000",
    pattern: "",
    fontClass: "font-serif",
  },
  {
    name: "Minimal White",
    bg: "radial-gradient(#fafafa 50%, #eaeaea 90%)",
    text: "text-stone-800",
    gold: "border-stone-400/20 text-stone-600/70",
    spine: "#d9d9d9",
    pattern: "",
    fontClass: "font-sans tracking-wide",
  },
  {
    name: "Vintage Tan",
    bg: "radial-gradient(#d5b68a 35%, #9e7f53 90%)",
    text: "text-[#3E2714]",
    gold: "border-amber-900/15 text-amber-900/60",
    spine: "#8b6a3e",
    pattern: "",
    fontClass: "font-serif",
  },
  {
    name: "Academic Navy",
    bg: "radial-gradient(#1c3144 40%, #0d1b2a 90%)",
    text: "text-slate-100",
    gold: "border-amber-400/30 text-amber-300/80",
    spine: "#0a141d",
    pattern: "",
    fontClass: "font-serif",
  },
  {
    name: "Comic Style",
    bg: "linear-gradient(135deg, #f39c12, #e74c3c)",
    text: "text-white font-black uppercase",
    gold: "border-white/40 text-white/90",
    spine: "#962d22",
    pattern: "",
    fontClass: "font-sans italic",
  },
];

export default function BookHardcover({
  bookId,
  title,
  totalPages,
  pdfUrl,
  progressPct = 0,
  isFinished = false,
}: Props) {
  // Select a theme deterministically based on bookId string hash
  const theme = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < bookId.length; i++) {
      hash = bookId.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % COVER_THEMES.length;
    return COVER_THEMES[index];
  }, [bookId]);

  // Determine spine thickness based on pages
  const spineWidth = useMemo(() => {
    if (totalPages < 100) return 6; // Thin (6px)
    if (totalPages < 300) return 12; // Medium (12px)
    return 20; // Thick (20px)
  }, [totalPages]);

  // Determine cover icon based on theme
  const CoverIcon = useMemo(() => {
    const icons = [BookOpen, Star, Shield, Award];
    let hash = 0;
    for (let i = 0; i < title.length; i++) {
      hash = title.charCodeAt(i) + ((hash << 5) - hash);
    }
    const idx = Math.abs(hash) % icons.length;
    return icons[idx];
  }, [title]);

  return (
    <div className="relative w-32 h-48 [perspective:1000px] cursor-pointer select-none">
      <div 
        className="relative w-full h-full rounded-md shadow-[0_10px_20px_rgba(0,0,0,0.35)] transition-all duration-500 [transform-style:preserve-3d] group-hover:[transform:rotateY(-20deg)_translateZ(12px)_rotateX(2deg)] group-hover:shadow-[0_20px_35px_rgba(0,0,0,0.45)]"
      >
        {/* Book Face Cover */}
        <div 
          className="absolute inset-0 w-full h-full rounded-md [backface-visibility:hidden] overflow-hidden border border-black/10 z-10 flex flex-col justify-between"
          style={{ background: theme.bg }}
        >
          {/* Subtle leather/cloth texture overlay */}
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:8px_8px] pointer-events-none" />
          <div className="absolute inset-0 opacity-5 bg-gradient-to-r from-transparent via-white/10 to-black/20 pointer-events-none" />

          {/* Render dynamic background PDF page (scaled down as background illustration) */}
          {pdfUrl && (
            <div className="absolute inset-0 opacity-20 mix-blend-overlay scale-110 pointer-events-none origin-center blur-[0.5px]">
              <Document file={pdfUrl}>
                <Page pageNumber={1} width={128} renderTextLayer={false} renderAnnotationLayer={false} />
              </Document>
            </div>
          )}

          {/* Gold Embossed Frame Lines */}
          <div className={`absolute inset-2 border-2 ${theme.gold} rounded-sm pointer-events-none opacity-80`} />
          <div className={`absolute inset-2.5 border ${theme.gold} rounded-sm pointer-events-none opacity-40`} />

          {/* Luxury Hardcover details */}
          <div className="p-4 z-20 flex flex-col justify-between h-full relative select-none">
            {/* Top gold emboss accent */}
            <div className="flex justify-center items-center gap-1.5 opacity-60">
              <div className="h-[1px] w-6 bg-current" style={{ color: theme.gold.split(" ")[1] }} />
              <CoverIcon className="text-current" size={10} />
              <div className="h-[1px] w-6 bg-current" style={{ color: theme.gold.split(" ")[1] }} />
            </div>

            {/* Embossed Book Title */}
            <div className="space-y-1.5 text-center mt-3 flex-1 flex flex-col justify-center">
              <h4 className={`text-[11px] leading-snug font-bold uppercase tracking-wider line-clamp-3 select-none text-shadow-emboss ${theme.text} ${theme.fontClass}`}>
                {title}
              </h4>
            </div>

            {/* Bottom read progress details */}
            <div className="space-y-1">
              <div className="w-full h-1 bg-black/20 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-amber-400"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[8px] font-sans tracking-wide opacity-80" style={{ color: theme.gold.split(" ")[1] }}>
                <span>{progressPct.toFixed(0)}% Read</span>
                {isFinished && <span className="text-emerald-300 font-extrabold uppercase text-[7px] animate-pulse">Finished</span>}
              </div>
            </div>
          </div>
        </div>

        {/* 3D Spine - Left Edge */}
        <div 
          className="absolute top-0 bottom-0 left-0 rounded-l-md origin-left [transform:rotateY(-90deg)_translateX(-50%)] shadow-[inset_-3px_0_6px_rgba(0,0,0,0.6)] z-20"
          style={{ 
            width: `${spineWidth}px`,
            backgroundColor: theme.spine,
            backgroundImage: "linear-gradient(to bottom, rgba(255,255,255,0.15), transparent, rgba(0,0,0,0.3))"
          }}
        />

        {/* 3D Pages depth (Right side stack) */}
        <div 
          className="absolute top-1 bottom-1 bg-[#eae7df] border-y border-r border-gray-300/80 rounded-r-sm [transform:rotateY(90deg)] z-0 shadow-inner" 
          style={{ 
            right: `-${spineWidth / 2}px`,
            width: `${spineWidth}px` 
          }}
        >
          {/* Simulate paper stack page edges lines */}
          <div className="w-full h-full opacity-35 bg-[repeating-linear-gradient(to_bottom,transparent,transparent_1px,#d4cebc_1px,#d4cebc_2px)]" />
        </div>
      </div>
    </div>
  );
}
