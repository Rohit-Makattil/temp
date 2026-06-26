/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Document, Page, pdfjs } from "react-pdf";
import HTMLFlipBook from "react-pageflip";
import React, { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import DrawingCanvas from "./DrawingCanvas";
import HandwrittenNote from "./HandwrittenNote";

// -----------------------------------------------------------------------
// PDF.js worker – served locally from /public to avoid version mismatch
// -----------------------------------------------------------------------
if (typeof window !== "undefined") {
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
}

interface Props {
  pdfUrl: string;
  pageNumber: number;
  numPages: number;
  highlights: any[];
  notes: any[];
  bookTitle?: string;
  onLoadSuccess: (data: { numPages: number; pdfDocument: any }) => void;
  onPageFlip: (newPageNumber: number) => void;
  flipBookRef: React.RefObject<HTMLFlipBook | null>;
  onPageClick: (x: number, y: number, pageNum: number) => void;
  pendingNote: { x: number; y: number; page: number } | null;
  onSavePendingNote: (text: string, color: string) => void;
  onCancelPendingNote: () => void;
  onDeleteNote: (noteId: string) => void;
  highlightModeActive?: boolean;
  
  // Drawing states
  pageAnnotations: Record<number, { paths: any[]; noteCards: any[] }>;
  onSaveAnnotations: (pageNum: number, paths: any[], noteCards: any[]) => void;
  drawModeActive: boolean;
  activeDrawTool: "pencil" | "highlighter" | "eraser" | "rectangle" | "circle" | "arrow" | "line";
  drawColor: string;
  drawWidth: number;
  drawOpacity: number;
  searchHighlightWord: string | null;
}

// -----------------------------------------------------------------------
// BookPage – forwarded ref wrapper required by react-pageflip
// -----------------------------------------------------------------------
const BookPage = forwardRef<
  HTMLDivElement,
  { children: React.ReactNode; pageNum: number; isCover?: boolean; highlightModeActive?: boolean }
>(({ children, isCover = false, highlightModeActive = false }, ref) => (
  <div
    ref={ref}
    className={`h-full w-full overflow-hidden relative bg-[#FAF8F5] ${highlightModeActive ? "select-text" : "select-none"}`}
    data-density={isCover ? "hard" : "soft"}
  >
    {children}
  </div>
));
BookPage.displayName = "BookPage";

// -----------------------------------------------------------------------
// Main component
// -----------------------------------------------------------------------
export default function VirtualBook({
  pdfUrl,
  pageNumber,
  numPages,
  highlights,
  notes,
  bookTitle = "Digital Book",
  onLoadSuccess,
  onPageFlip,
  flipBookRef,
  onPageClick,
  pendingNote,
  onSavePendingNote,
  onCancelPendingNote,
  onDeleteNote,
  highlightModeActive = false,
  pageAnnotations,
  onSaveAnnotations,
  drawModeActive,
  activeDrawTool,
  drawColor,
  drawWidth,
  drawOpacity,
  searchHighlightWord,
}: Props) {
  const [isMobile, setIsMobile] = useState(false);
  const [noteInputText, setNoteInputText] = useState("");
  const [noteColor, setNoteColor] = useState("yellow");
  const [activeStickyNoteId, setActiveStickyNoteId] = useState<string | null>(null);
  const [isFlipping, setIsFlipping] = useState(false);

  // ── Dynamic page dimensions ────────────────────────────────────────────
  // We detect the PDF's aspect ratio from the first page's viewport and
  // derive width/height for HTMLFlipBook so every page fills perfectly.
  // Safe defaults (A4 ratio) — overwritten once the PDF viewport is known
  const [pageWidth, setPageWidth] = useState(450);
  const [pageHeight, setPageHeight] = useState(636); // A4: 450 × √2 ≈ 636
  const [dimsReady, setDimsReady] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // DOM Text Highlight Effect for Search matches
  useEffect(() => {
    if (!searchHighlightWord) {
      document.querySelectorAll(".react-pdf__Page mark.search-highlight").forEach((mark) => {
        const parent = mark.parentNode;
        if (parent) {
          parent.replaceChild(document.createTextNode(mark.textContent || ""), mark);
          parent.normalize();
        }
      });
      return;
    }

    const timer = setTimeout(() => {
      const textLayers = document.querySelectorAll(".react-pdf__Page__textLayer");
      textLayers.forEach((layer) => {
        const spans = layer.querySelectorAll("span");
        spans.forEach((span) => {
          const originalText = span.textContent || "";
          if (originalText.toLowerCase().includes(searchHighlightWord.toLowerCase())) {
            const escapeReg = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(`(${escapeReg(searchHighlightWord)})`, "gi");
            span.innerHTML = originalText.replace(
              regex,
              `<mark class="search-highlight bg-amber-400/80 text-black font-semibold px-0.5 rounded shadow-sm animate-flash-highlight">$1</mark>`
            );
          }
        });
      });
    }, 200);

    return () => clearTimeout(timer);
  }, [pageNumber, searchHighlightWord]);

  // Recalculate flipbook dimensions based on the PDF's actual aspect ratio.
  // Target: the open book (2 pages side-by-side) fills ~82% of the viewport.
  const recalcDimensions = useCallback(
    (pdfW: number, pdfH: number) => {
      const containerW = containerRef.current?.clientWidth ?? window.innerWidth;
      const ratio = pdfH / pdfW;
      let w: number;
      if (isMobile) {
        // Single-page portrait on mobile – use 92% of viewport
        w = Math.max(200, Math.floor((containerW - 16) * 0.92));
      } else {
        // Desktop/laptop: each page = half of 82% of the container
        const spreadW = containerW * 0.82;
        const maxPageW = spreadW / 2;
        // Never exceed a sensible cap so it doesn't look absurd on ultra-wide screens
        w = Math.max(300, Math.floor(Math.min(maxPageW, 700)));
      }
      const h = Math.max(400, Math.floor(w * ratio));
      setPageWidth(w);
      setPageHeight(h);
      setDimsReady(true);
    },
    [isMobile]
  );

  // Called once PDF loads – read the first page viewport to get the real ratio
  const handleDocumentLoadSuccess = useCallback(
    async (pdf: any) => {
      // Pass numPages and pdfDocument upstream
      onLoadSuccess({ numPages: pdf.numPages, pdfDocument: pdf });
      try {
        const page = await pdf.getPage(1);
        const vp = page.getViewport({ scale: 1 });
        recalcDimensions(vp.width, vp.height);
        // Re-recalc on window resize
        const onResize = () => recalcDimensions(vp.width, vp.height);
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
      } catch {
        // Fallback to sensible defaults
        recalcDimensions(595, 842); // A4
      }
    },
    [onLoadSuccess, recalcDimensions]
  );

  // ------------------------------------------------------------------
  // Highlight helpers
  // ------------------------------------------------------------------
  const getHighlightStyle = (color: string, style: string) => {
    let baseColor = "#fef08a";
    if (color === "blue") baseColor = "#bfdbfe";
    else if (color === "green") baseColor = "#bbf7d0";
    else if (color === "pink") baseColor = "#fbcfe8";

    if (style === "strike-through")
      return { borderBottom: `2px solid ${baseColor}`, textDecoration: "line-through", background: "transparent", top: "45%", height: "2px" };
    if (style === "underline" || style === "pencil")
      return { borderBottom: style === "pencil" ? "1px dashed #78350f" : `2.5px solid ${baseColor}`, background: "transparent" };
    if (style === "wavy")
      return { backgroundImage: `radial-gradient(circle at 100% 150%, transparent 24%, ${baseColor} 24%, ${baseColor} 28%, transparent 28%, transparent)`, backgroundSize: "6px 4px", backgroundPosition: "0 100%", backgroundRepeat: "repeat-x", background: "transparent", height: "100%" };
    return { backgroundColor: baseColor, opacity: 0.38, mixBlendMode: "multiply" as const };
  };

  const renderHighlights = (pageNum: number) =>
    highlights
      .filter((h) => h.page_number === pageNum)
      .map((highlight) => {
        let color = "yellow", style = "marker";
        if (highlight.highlighted_text?.includes(" ||| ")) {
          const parts = highlight.highlighted_text.split(" ||| ");
          color = parts[1] || "yellow";
          style = parts[2] || "marker";
        }
        const isPct = highlight.x <= 100 && highlight.width <= 100;
        return (
          <div
            key={highlight.id}
            className="absolute pointer-events-none rounded-sm"
            style={{
              left: isPct ? `${highlight.x}%` : `${highlight.x}px`,
              top: isPct ? `${highlight.y}%` : `${highlight.y}px`,
              width: isPct ? `${highlight.width}%` : `${highlight.width}px`,
              height: isPct ? `${highlight.height}%` : `${highlight.height}px`,
              ...getHighlightStyle(color, style),
            }}
          />
        );
      });

  // ------------------------------------------------------------------
  // Sticky notes
  // ------------------------------------------------------------------
  const renderStickyNotes = (pageNum: number) =>
    notes
      .filter((n) => n.page_number === pageNum && n.note_text?.includes(" ||| "))
      .map((note) => {
        const [text, color, xStr, yStr] = note.note_text.split(" ||| ");
        const x = parseFloat(xStr || "0");
        const y = parseFloat(yStr || "0");
        const isActive = activeStickyNoteId === note.id;
        return (
          <div key={note.id} className="absolute z-40" style={{ left: `${x}%`, top: `${y}%` }}>
            <button
              onClick={(e) => { e.stopPropagation(); setActiveStickyNoteId(isActive ? null : note.id); }}
              className={`w-6 h-6 rounded-tl-none rounded-tr-md rounded-br-md rounded-bl-md shadow-md border border-amber-900/20 cursor-pointer transform -translate-x-1/2 -translate-y-1/2 flex items-center justify-center transition-all duration-200 hover:scale-110 ${color === "blue" ? "bg-blue-300" : color === "green" ? "bg-green-300" : color === "pink" ? "bg-pink-300" : "bg-yellow-300"}`}
            >
              <span className="text-[10px] font-sans text-amber-900 font-bold">📝</span>
            </button>
            {isActive && (
              <div className="absolute top-8 left-0 transform -translate-x-1/2 w-48 bg-amber-50 border border-amber-900/10 p-3 rounded-lg shadow-xl font-serif text-sm text-gray-800 z-50" style={{ pointerEvents: "auto" }}>
                <div className="flex justify-between items-center pb-1 mb-2 border-b border-amber-900/10 text-xs text-amber-900/50">
                  <span>Page {pageNum} Note</span>
                  <div className="flex gap-2">
                    <button onClick={(e) => { e.stopPropagation(); onDeleteNote(note.id); setActiveStickyNoteId(null); }} className="text-red-700 hover:text-red-950 font-sans cursor-pointer">Delete</button>
                    <button onClick={(e) => { e.stopPropagation(); setActiveStickyNoteId(null); }} className="text-amber-800 hover:text-amber-950 font-sans font-bold cursor-pointer">Close</button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed italic select-text">{text}</p>
              </div>
            )}
          </div>
        );
      });

  // ------------------------------------------------------------------
  // Page click
  // ------------------------------------------------------------------
  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>, pageNum: number) => {
    if (highlightModeActive) return; // Prevent creating notes in highlight mode
    const selection = window.getSelection();
    if (selection?.toString().trim().length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onPageClick(
      ((e.clientX - rect.left) / rect.width) * 100,
      ((e.clientY - rect.top) / rect.height) * 100,
      pageNum
    );
  };

  // ------------------------------------------------------------------
  // Virtual page list for HTMLFlipBook
  // ------------------------------------------------------------------
  const renderVirtualPages = () => {
    const pages: React.ReactElement[] = [];
    const totalPagesCount = numPages % 2 === 0 ? numPages : numPages + 1;

    for (let index = 0; index < totalPagesCount + 2; index++) {
      const pageNum = index;

      if (pageNum === 0) {
        // Front cover
        pages.push(
          <BookPage key="front-cover" pageNum={0} isCover>
            <div
              className="absolute inset-0 flex flex-col justify-between p-6 text-white"
              style={{ background: "radial-gradient(#4d2912 30%, #301705 90%)", border: "10px solid #331a08" }}
            >
              <div className="border border-amber-600/30 p-4 h-full flex flex-col justify-between items-center bg-[#42220b]/30 rounded-sm">
                <div className="text-center mt-6">
                  <div className="text-amber-400 text-[10px] font-sans font-semibold tracking-widest uppercase mb-2">FlipPages Edition</div>
                  <h2 className="text-2xl font-serif font-bold text-amber-100/90 leading-tight tracking-wide px-2 drop-shadow-md">{bookTitle}</h2>
                  <div className="w-16 h-[2px] bg-amber-500/40 mx-auto mt-4" />
                </div>
                <div className="shadow-2xl overflow-hidden border border-amber-950/40 rounded-sm bg-white" style={{ width: Math.floor(pageWidth * 0.28), height: Math.floor(pageHeight * 0.28) }}>
                  <div
                    style={{
                      width: Math.floor(pageWidth * 0.28) * 1.8,
                      height: Math.floor(pageHeight * 0.28) * 1.8,
                      transform: "scale(0.555556)",
                      transformOrigin: "top left",
                    }}
                  >
                    <Page pageNumber={1} width={Math.floor(pageWidth * 0.28) * 1.8} renderTextLayer={false} renderAnnotationLayer={false} loading={<div className="w-full h-full bg-[#FAF8F5] animate-pulse" />} />
                  </div>
                </div>
                <div className="mb-4 text-center">
                  <span className="text-amber-300/60 font-serif text-xs italic tracking-wider">Interactive Hardcover</span>
                </div>
              </div>
            </div>
          </BookPage>
        );
      } else if (pageNum === totalPagesCount + 1) {
        // Back cover
        pages.push(
          <BookPage key="back-cover" pageNum={totalPagesCount + 1} isCover>
            <div
              className="absolute inset-0 flex flex-col justify-center items-center p-6 text-white"
              style={{ background: "radial-gradient(#4d2912 30%, #301705 90%)", border: "10px solid #331a08" }}
            >
              <div className="border border-amber-600/30 p-4 w-full h-full flex flex-col justify-center items-center bg-[#42220b]/30 rounded-sm">
                <div className="w-12 h-12 border border-amber-400/40 rounded-full flex items-center justify-center mb-4">
                  <BookOpen className="text-amber-400" size={24} />
                </div>
                <h3 className="text-lg font-serif text-amber-200">FlipPages</h3>
                <p className="text-[10px] text-amber-400/50 mt-1 uppercase tracking-wider">The End</p>
              </div>
            </div>
          </BookPage>
        );
      } else {
        const pdfPageNum = pageNum;
        const isPageValid = pdfPageNum <= numPages;
        // Render PDF pages within a ±2 window for performance
        const isVisible = Math.abs(pdfPageNum - pageNumber) <= 2;
        const isLeftPage = pdfPageNum % 2 === 0;

        pages.push(
          <BookPage key={`page-${pdfPageNum}`} pageNum={pdfPageNum} highlightModeActive={highlightModeActive || drawModeActive}>
            {/* Light-sweep shimmer during flip */}
            <div
              className={`absolute inset-0 z-50 pointer-events-none transition-opacity duration-300 ${isFlipping ? "opacity-100" : "opacity-0"}`}
              style={{ background: "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.45) 50%, transparent 60%)" }}
            />

            <div
              onClick={(e) => isPageValid && handlePageClick(e, pdfPageNum)}
              onMouseDown={(e) => (highlightModeActive || drawModeActive) && e.stopPropagation()}
              onMouseUp={(e) => (highlightModeActive || drawModeActive) && e.stopPropagation()}
              onMouseMove={(e) => (highlightModeActive || drawModeActive) && e.stopPropagation()}
              onTouchStart={(e) => (highlightModeActive || drawModeActive) && e.stopPropagation()}
              onTouchEnd={(e) => (highlightModeActive || drawModeActive) && e.stopPropagation()}
              onTouchMove={(e) => (highlightModeActive || drawModeActive) && e.stopPropagation()}
              className={`relative w-full h-full ${highlightModeActive ? "cursor-text select-text" : drawModeActive ? "cursor-crosshair" : "cursor-grab select-none"}`}
            >
              {isPageValid ? (
                isVisible ? (
                  // Simple container sized exactly to pageWidth × pageHeight.
                  // react-pdf renders the canvas at pageWidth wide, so height = pageHeight.
                  // No centering needed — dimensions match, so the PDF fills the slot perfectly.
                  <div
                    className="relative overflow-hidden"
                    style={{ width: pageWidth, height: pageHeight }}
                  >
                    <div
                      style={{
                        width: pageWidth * 1.8,
                        height: pageHeight * 1.8,
                        transform: "scale(0.555556)",
                        transformOrigin: "top left",
                        position: "absolute",
                        top: 0,
                        left: 0,
                      }}
                    >
                      <Page
                        pageNumber={pdfPageNum}
                        width={pageWidth * 1.8}
                        renderTextLayer
                        renderAnnotationLayer
                        loading={
                          <div
                            className="flex items-center justify-center bg-[#FAF8F5]"
                            style={{ width: pageWidth * 1.8, height: pageHeight * 1.8 }}
                          >
                            <div className="animate-pulse text-amber-900/40 font-serif text-sm">Loading…</div>
                          </div>
                        }
                      />
                    </div>
                    {/* Highlights overlay */}
                    <div className="absolute inset-0 pointer-events-none select-none z-10">{renderHighlights(pdfPageNum)}</div>
                    {/* Sticky notes overlay */}
                    <div className="absolute inset-0 pointer-events-none z-20">{renderStickyNotes(pdfPageNum)}</div>

                    {/* Vector drawing overlay */}
                    {isPageValid && isVisible && (
                      <DrawingCanvas
                        width={pageWidth}
                        height={pageHeight}
                        drawModeActive={drawModeActive}
                        activeDrawTool={activeDrawTool}
                        drawColor={drawColor}
                        drawWidth={drawWidth}
                        drawOpacity={drawOpacity}
                        savedPaths={pageAnnotations[pdfPageNum]?.paths || []}
                        onPathsChange={(newPaths) => {
                          onSaveAnnotations(pdfPageNum, newPaths, pageAnnotations[pdfPageNum]?.noteCards || []);
                        }}
                      />
                    )}

                    {/* Floating handwritten notes cards */}
                    {isPageValid && isVisible && (pageAnnotations[pdfPageNum]?.noteCards || []).map((card: any) => (
                      <HandwrittenNote
                        key={card.id}
                        note={card}
                        pageWidth={pageWidth}
                        pageHeight={pageHeight}
                        drawModeActive={drawModeActive}
                        drawColor={drawColor}
                        drawWidth={drawWidth}
                        onUpdate={(updatedCard) => {
                          const currentCards = pageAnnotations[pdfPageNum]?.noteCards || [];
                          const newCards = currentCards.map(c => c.id === updatedCard.id ? updatedCard : c);
                          onSaveAnnotations(pdfPageNum, pageAnnotations[pdfPageNum]?.paths || [], newCards);
                        }}
                        onDelete={() => {
                          const currentCards = pageAnnotations[pdfPageNum]?.noteCards || [];
                          const newCards = currentCards.filter(c => c.id !== card.id);
                          onSaveAnnotations(pdfPageNum, pageAnnotations[pdfPageNum]?.paths || [], newCards);
                        }}
                        onDuplicate={() => {
                          const currentCards = pageAnnotations[pdfPageNum]?.noteCards || [];
                          const duplicatedCard = {
                            ...card,
                            id: crypto.randomUUID(),
                            x: Math.min(80, card.x + 5),
                            y: Math.min(80, card.y + 5),
                          };
                          const newCards = [...currentCards, duplicatedCard];
                          onSaveAnnotations(pdfPageNum, pageAnnotations[pdfPageNum]?.paths || [], newCards);
                        }}
                      />
                    ))}

                    {/* Pending note popover */}
                    {pendingNote && pendingNote.page === pdfPageNum && (
                      <div
                        className="absolute z-50 bg-[#fffbeb] border border-amber-900/20 p-3 rounded-lg shadow-2xl w-48 font-serif"
                        style={{ left: `${pendingNote.x}%`, top: `${pendingNote.y}%`, transform: "translate(-50%, 8px)" }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="text-xs font-bold text-amber-900/60 mb-2 border-b border-amber-900/10 pb-1">Add Sticky Note</div>
                        <textarea
                          autoFocus
                          value={noteInputText}
                          onChange={(e) => setNoteInputText(e.target.value)}
                          placeholder="Type notes…"
                          className="w-full h-20 p-1.5 text-xs bg-amber-50/50 border border-amber-950/20 rounded resize-none focus:outline-none font-serif text-gray-800"
                        />
                        <div className="flex justify-between items-center mt-2">
                          <div className="flex gap-1">
                            {["yellow", "blue", "green", "pink"].map((c) => (
                              <button
                                key={c}
                                onClick={() => setNoteColor(c)}
                                className={`w-3.5 h-3.5 rounded-full border border-black/10 cursor-pointer ${c === "yellow" ? "bg-yellow-300" : c === "blue" ? "bg-blue-300" : c === "green" ? "bg-green-300" : "bg-pink-300"} ${noteColor === c ? "ring-1 ring-amber-800 scale-110" : ""}`}
                              />
                            ))}
                          </div>
                          <div className="flex gap-1.5">
                            <button onClick={() => { onCancelPendingNote(); setNoteInputText(""); }} className="text-[10px] text-gray-500 hover:text-black font-sans cursor-pointer">Cancel</button>
                            <button
                              onClick={() => { if (noteInputText.trim()) { onSavePendingNote(noteInputText, noteColor); setNoteInputText(""); } }}
                              className="bg-amber-800 text-white px-2 py-0.5 rounded text-[10px] hover:bg-amber-950 font-sans font-bold cursor-pointer"
                            >Save</button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  // Off-screen placeholder – keeps DOM stable
                  <div className="flex items-center justify-center w-full h-full bg-[#FAF8F5]">
                    <div className="text-amber-900/20 font-serif text-xs">Page {pdfPageNum}</div>
                  </div>
                )
              ) : (
                // Blank filler for even-page padding
                <div className="w-full h-full bg-[#FAF8F5]" />
              )}

              {/* Spine shadow */}
              {isLeftPage
                ? <div className="absolute top-0 right-0 w-8 h-full bg-gradient-to-r from-transparent to-black/[0.08] pointer-events-none z-30" />
                : <div className="absolute top-0 left-0 w-8 h-full bg-gradient-to-l from-transparent to-black/[0.08] pointer-events-none z-30" />
              }
            </div>
          </BookPage>
        );
      }
    }
    return pages;
  };

  const maxStackWidth = 14; // max pixels for paper edges
  const leftStackWidth = numPages > 0 ? Math.max(1, Math.floor((pageNumber / numPages) * maxStackWidth)) : 0;
  const rightStackWidth = numPages > 0 ? Math.max(1, Math.floor(((numPages - pageNumber) / numPages) * maxStackWidth)) : 0;

  if (!pdfUrl) return null;

  return (
    <>
      <style>{`
        .premium-book .stf__item--flipping {
          animation-timing-function: cubic-bezier(0.42, 0, 0.58, 1) !important;
        }
        .premium-book .stf__item {
          box-shadow: inset 0 0 30px rgba(0,0,0,0.04);
        }
        /* Page curl highlight during flip */
        .premium-book .stf__item--flipping::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            to right,
            rgba(0,0,0,0.12) 0%,
            rgba(255,255,255,0.35) 40%,
            rgba(255,255,255,0.55) 50%,
            rgba(255,255,255,0.0) 60%,
            rgba(0,0,0,0.08) 100%
          );
          pointer-events: none;
          z-index: 100;
        }
        /* ─── PDF canvas: keep block-level, no size constraints that would collapse it ─── */
        .premium-book .react-pdf__Page {
          display: block !important;
          line-height: 0; /* removes phantom whitespace gap below canvas */
        }
        .premium-book .react-pdf__Page canvas {
          display: block !important;
        }
        
        @keyframes flash-highlight {
          0%, 100% { background-color: rgba(251, 191, 36, 0.2); }
          50% { background-color: rgba(251, 191, 36, 0.85); box-shadow: 0 0 10px rgba(251, 191, 36, 0.5); }
        }
        .animate-flash-highlight {
          animation: flash-highlight 0.8s ease-in-out 4;
          border-radius: 2px;
        }
      `}</style>

      {/* Full-width sentinel so we can measure available space */}
      <div ref={containerRef} className="w-full" />

      <div className={`relative flex justify-center py-6 ${highlightModeActive ? "select-text" : "select-none"}`}>
        <Document
          key={pdfUrl}
          file={pdfUrl}
          onLoadSuccess={handleDocumentLoadSuccess}
          onLoadError={(err) => console.error("PDF load error:", err)}
          loading={
            <div className="flex flex-col items-center justify-center gap-4" style={{ width: pageWidth * 2, height: pageHeight }}>
              <BookOpen className="text-amber-600 animate-bounce" size={40} />
              <span className="text-amber-200 font-serif text-sm animate-pulse">Opening book…</span>
            </div>
          }
        >
          {numPages > 0 && dimsReady && pageWidth > 0 && pageHeight > 0 && (
            <div className="relative">
              {/* Hardcover spine shadow */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-4 h-full bg-gradient-to-r from-black/10 via-black/30 to-black/10 z-40 pointer-events-none hidden md:block" />

              {/* Ultra-realistic Page Physics: Left and Right stack thickness edges */}
              {!isMobile && pageNumber > 1 && (
                <div 
                  className="absolute top-1 bottom-1 bg-[#FAF6EE] border border-r-0 border-amber-900/10 shadow-md rounded-l transition-all duration-300 pointer-events-none"
                  style={{
                    left: `-${leftStackWidth}px`,
                    width: `${leftStackWidth}px`,
                    backgroundImage: "repeating-linear-gradient(to left, #FAF6EE, #FAF6EE 1.5px, #d2c5ae 1.5px, #d2c5ae 3px)",
                    boxShadow: "-2px 4px 8px rgba(0,0,0,0.15)",
                    zIndex: 20
                  }}
                />
              )}
              
              {!isMobile && pageNumber < numPages && (
                <div 
                  className="absolute top-1 bottom-1 bg-[#FAF6EE] border border-l-0 border-amber-900/10 shadow-md rounded-r transition-all duration-300 pointer-events-none"
                  style={{
                    right: `-${rightStackWidth}px`,
                    width: `${rightStackWidth}px`,
                    backgroundImage: "repeating-linear-gradient(to right, #FAF6EE, #FAF6EE 1.5px, #d2c5ae 1.5px, #d2c5ae 3px)",
                    boxShadow: "2px 4px 8px rgba(0,0,0,0.15)",
                    zIndex: 20
                  }}
                />
              )}

              <HTMLFlipBook
                ref={flipBookRef}
                width={pageWidth}
                height={pageHeight}
                drawShadow
                showCover
                usePortrait={isMobile}
                flippingTime={700}
                onFlip={(e) => {
                  setIsFlipping(true);
                  onPageFlip(e.data);
                  setTimeout(() => setIsFlipping(false), 750);
                }}
                onChangeState={(e) => {
                  if (e.data === "flipping") setIsFlipping(true);
                  else setIsFlipping(false);
                }}
                className="premium-book"
                style={{ margin: "0 auto" }}
                startPage={pageNumber}
                size="fixed"
                minWidth={200}
                maxWidth={600}
                minHeight={280}
                maxHeight={900}
                maxShadowOpacity={0.5}
                mobileScrollSupport
                clickEventForward
                useMouseEvents={!highlightModeActive && !drawModeActive}
                swipeDistance={30}
                autoSize={false}
              >
                {renderVirtualPages()}
              </HTMLFlipBook>
            </div>
          )}
        </Document>
      </div>
    </>
  );
}