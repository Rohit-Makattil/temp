/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import HTMLFlipBook from "react-pageflip";
import { supabase } from "../../lib/supabase";
import {
  BookOpen, Bookmark, FileText, Highlighter, Maximize2, Minimize2,
  ChevronLeft, ChevronRight, Settings, Sliders, Menu, X, Plus, Trash2, Eye, EyeOff,
  Search, PenTool, Eraser, Square, Circle, Minus, ArrowRight, Undo, Sparkles, ChevronDown
} from "lucide-react";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

import BookmarkRibbon from "./BookmarkRibbon";
import VirtualBook from "./VirtualBook";

interface Props {
  bookId: string;
}

export default function BookReader({ bookId }: Props) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pdfUrl, setPdfUrl] = useState<string>("");
  const [bookTitle, setBookTitle] = useState<string>("Digital Book");

  // Customizations
  const [theme, setTheme] = useState<"ivory" | "cream" | "sepia" | "dark">(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("flip-theme");
      if (savedTheme) return savedTheme as any;
    }
    return "cream";
  });
  const [zoom, setZoom] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const savedZoom = localStorage.getItem("flip-zoom");
      if (savedZoom) return parseInt(savedZoom, 10);
    }
    return 100;
  }); // percentage zoom
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  // Annotation states
  const [notes, setNotes] = useState<any[]>([]);
  const [highlights, setHighlights] = useState<any[]>([]);
  const [bookmarks, setBookmarks] = useState<number[]>([]);

  // PDF Document object for search and outline extraction
  const [pdfDocument, setPdfDocument] = useState<any>(null);

  // Table of Contents outline structure
  const [outline, setOutline] = useState<any[]>([]);

  // Search states
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(-1);
  const [searchHighlightWord, setSearchHighlightWord] = useState<string | null>(null);

  // Background indexing state
  const [pdfTextContent, setPdfTextContent] = useState<string[]>([]);
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexingProgress, setIndexingProgress] = useState(0);

  // Drawing states
  const [drawModeActive, setDrawModeActive] = useState<boolean>(false);
  const [activeDrawTool, setActiveDrawTool] = useState<"pencil" | "highlighter" | "eraser" | "rectangle" | "circle" | "arrow" | "line">("pencil");
  const [drawColor, setDrawColor] = useState("#b45309"); // Amber-700
  const [drawWidth, setDrawWidth] = useState(3);
  const [drawOpacity, setDrawOpacity] = useState(1);
  const [pageAnnotations, setPageAnnotations] = useState<Record<number, { paths: any[], noteCards: any[] }>>({});

  // Sidebar Tabs
  const [sidebarTab, setSidebarTab] = useState<"toc" | "annotations">("toc");

  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Highlight selection states
  const [selectedText, setSelectedText] = useState("");
  const [highlightColor, setHighlightColor] = useState("yellow");
  const [highlightStyle, setHighlightStyle] = useState("marker");
  const [highlightRect, setHighlightRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    pageNum: number;
    clientRect?: { x: number; y: number; width: number; height: number };
  } | null>(null);

  // Click-to-add note state
  const [pendingNote, setPendingNote] = useState<{ x: number; y: number; page: number } | null>(null);

  const [progressLoaded, setProgressLoaded] = useState(false);
  const [highlightModeActive, setHighlightModeActive] = useState<boolean>(false);

  const flipBookRef = useRef<HTMLFlipBook | null>(null);

  // Sync to database and localStorage
  useEffect(() => {
    localStorage.setItem("flip-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("flip-zoom", zoom.toString());
  }, [zoom]);

  // Load book details, progress, bookmarks, notes, highlights, and annotations on mount
  useEffect(() => {
    loadBook();
    loadProgress();
    loadBookmarks();
    loadNotes();
    loadHighlights();
    loadDrawingAnnotations();

    // Sync fullscreen state
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    };
  }, []);

  // Save progress on page number updates
  useEffect(() => {
    if (!progressLoaded) return;
    saveProgress();
  }, [pageNumber, progressLoaded]);

  // Logging session activity
  useEffect(() => {
    logReadingSession();
  }, [pageNumber]);

  // Text selection handler
  useEffect(() => {
    function handleSelection() {
      const selection = window.getSelection();
      const text = selection?.toString().trim();

      if (!text) {
        setSelectedText("");
        setHighlightRect(null);
        return;
      }

      const range = selection?.getRangeAt(0);
      const rects = range?.getClientRects();

      if (!rects || rects.length === 0) return;
      const rect = rects[0];

      // Find the page container
      const pageElement = range?.startContainer.parentElement?.closest(".react-pdf__Page");
      if (!pageElement) return;

      const pageRect = pageElement.getBoundingClientRect();
      const dataPageAttr = pageElement.getAttribute("data-page-number");
      const pageNumOfSelection = dataPageAttr ? parseInt(dataPageAttr, 10) : pageNumber;

      const xPercent = ((rect.left - pageRect.left) / pageRect.width) * 100;
      const yPercent = ((rect.top - pageRect.top) / pageRect.height) * 100;
      const widthPercent = (rect.width / pageRect.width) * 100;
      const heightPercent = (rect.height / pageRect.height) * 100;

      setSelectedText(text);
      setHighlightRect({
        x: xPercent,
        y: yPercent,
        width: widthPercent,
        height: heightPercent,
        pageNum: pageNumOfSelection,
        clientRect: {
          x: rect.left + window.scrollX,
          y: rect.top + window.scrollY,
          width: rect.width,
          height: rect.height,
        },
      });
    }

    document.addEventListener("mouseup", handleSelection);
    return () => {
      document.removeEventListener("mouseup", handleSelection);
    };
  }, [pageNumber]);

  // Keyboard Navigation
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }

      if (event.key === "ArrowRight") {
        nextSpread();
      }
      if (event.key === "ArrowLeft") {
        previousSpread();
      }
      if (event.key.toLowerCase() === "b") {
        toggleBookmark();
      }
      if (event.key.toLowerCase() === "f") {
        toggleFullscreen();
      }
      if (event.key.toLowerCase() === "n") {
        // Create a note in center of page
        setPendingNote({ x: 50, y: 40, page: pageNumber });
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [numPages, pageNumber, bookmarks]);

  // PDF & Progress DB Handlers
  async function loadBook() {
    const { data, error } = await supabase
      .from("books")
      .select("*")
      .eq("id", bookId)
      .single();

    if (error) {
      console.error(error);
      return;
    }

    if (data) {
      setBookTitle(data.title);
    }

    const { data: signedUrlData, error: signedUrlError } = await supabase.storage
      .from("books")
      .createSignedUrl(data.file_path, 3600);

    if (signedUrlError) {
      console.error(signedUrlError);
      return;
    }

    if (signedUrlData?.signedUrl) {
      setPdfUrl(signedUrlData.signedUrl);
    }
  }

  async function loadProgress() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("reading_progress")
      .select("*")
      .eq("user_id", user.id)
      .eq("book_id", bookId)
      .maybeSingle();

    if (data?.current_page && data.current_page > 0) {
      setPageNumber(data.current_page);
    }
    setProgressLoaded(true);
  }

  async function saveProgress() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("reading_progress")
      .upsert(
        {
          user_id: user.id,
          book_id: bookId,
          current_page: pageNumber,
        },
        {
          onConflict: "user_id,book_id",
        }
      );
  }

  async function logReadingSession() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from("reading_sessions").insert({
      user_id: user.id,
      book_id: bookId,
      page_reached: pageNumber,
    });
  }

  // Bookmarks handlers
  async function loadBookmarks() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("bookmarks")
      .select("*")
      .eq("user_id", user.id)
      .eq("book_id", bookId);

    if (data) {
      setBookmarks(data.map((b) => b.page_number));
    }
  }

  async function toggleBookmark() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const isExisting = bookmarks.includes(pageNumber);

    if (isExisting) {
      // Remove bookmark
      const { error } = await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", user.id)
        .eq("book_id", bookId)
        .eq("page_number", pageNumber);

      if (!error) {
        setBookmarks((current) => current.filter((b) => b !== pageNumber));
      }
    } else {
      // Add bookmark
      const { error } = await supabase.from("bookmarks").insert({
        user_id: user.id,
        book_id: bookId,
        page_number: pageNumber,
      });

      if (!error) {
        setBookmarks((current) => [...current, pageNumber].sort((a, b) => a - b));
      }
    }
  }

  // Highlights handlers
  async function loadHighlights() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("highlights")
      .select("*")
      .eq("user_id", user.id)
      .eq("book_id", bookId);

    if (data) {
      setHighlights(data);
    }
  }

  async function saveHighlight() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (!selectedText || !highlightRect) return;

    const serializedText = `${selectedText} ||| ${highlightColor} ||| ${highlightStyle}`;

    const { error } = await supabase.from("highlights").insert({
      user_id: user.id,
      book_id: bookId,
      page_number: highlightRect.pageNum,
      highlighted_text: serializedText,
      x: highlightRect.x,
      y: highlightRect.y,
      width: highlightRect.width,
      height: highlightRect.height,
    });

    if (!error) {
      setSelectedText("");
      setHighlightRect(null);
      loadHighlights();
    }
  }

  async function deleteHighlight(highlightId: string) {
    const { error } = await supabase.from("highlights").delete().eq("id", highlightId);
    if (!error) {
      loadHighlights();
    }
  }

  // Notes handlers
  async function loadNotes() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("notes")
      .select("*")
      .eq("user_id", user.id)
      .eq("book_id", bookId)
      .order("created_at", { ascending: false });

    if (data) {
      setNotes(data);
    }
  }

  async function savePendingNote(text: string, color: string) {
    if (!pendingNote) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const serializedText = `${text} ||| ${color} ||| ${pendingNote.x} ||| ${pendingNote.y}`;

    const { error } = await supabase.from("notes").insert({
      user_id: user.id,
      book_id: bookId,
      page_number: pendingNote.page,
      note_text: serializedText,
    });

    if (!error) {
      setPendingNote(null);
      loadNotes();
    }
  }

  async function deleteNote(noteId: string) {
    const { error } = await supabase.from("notes").delete().eq("id", noteId);
    if (!error) {
      loadNotes();
    }
  }

  // ── Drawing Annotations loaders & sync handlers ─────────────────────────
  async function loadDrawingAnnotations() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("drawing_annotations")
      .select("*")
      .eq("book_id", bookId);

    if (error) {
      console.error("Error loading drawing annotations:", error);
      return;
    }

    if (data) {
      const annotationsMap: Record<number, { paths: any[], noteCards: any[] }> = {};
      data.forEach((row) => {
        annotationsMap[row.page_number] = {
          paths: row.drawing_data.paths || [],
          noteCards: row.drawing_data.noteCards || []
        };
      });
      setPageAnnotations(annotationsMap);
    }
  }

  async function saveDrawingAnnotations(pageNum: number, paths: any[], noteCards: any[]) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const drawingData = { paths, noteCards };

    const { error } = await supabase
      .from("drawing_annotations")
      .upsert({
        book_id: bookId,
        user_id: user.id,
        page_number: pageNum,
        drawing_data: drawingData,
        updated_at: new Date().toISOString()
      }, {
        onConflict: "book_id,page_number"
      });

    if (error) {
      console.error("Error saving drawing annotations:", error);
    } else {
      setPageAnnotations(current => ({
        ...current,
        [pageNum]: { paths, noteCards }
      }));
    }
  }

  const addHandwrittenNote = (pageNum: number) => {
    const newCard = {
      id: crypto.randomUUID(),
      x: 30, // centered on page
      y: 30,
      width: 40, // 40% page width
      height: 30, // 30% page height
      paths: []
    };

    const currentPageAnns = pageAnnotations[pageNum] || { paths: [], noteCards: [] };
    const updatedCards = [...currentPageAnns.noteCards, newCard];
    saveDrawingAnnotations(pageNum, currentPageAnns.paths, updatedCards);
  };

  // ── PDF Text Search logic ────────────────────────────────────────────────
  const handleSearch = useCallback((query: string) => {
    if (!query || query.trim().length < 2) {
      setSearchResults([]);
      setCurrentMatchIndex(-1);
      return;
    }

    const queryLower = query.toLowerCase();
    const results: any[] = [];

    pdfTextContent.forEach((text, pageNum) => {
      if (!text) return;

      let index = 0;
      const textLower = text.toLowerCase();

      while ((index = textLower.indexOf(queryLower, index)) !== -1) {
        const start = Math.max(0, index - 40);
        const end = Math.min(text.length, index + queryLower.length + 40);

        let snippet = text.substring(start, end);
        if (start > 0) snippet = "..." + snippet;
        if (end < text.length) snippet = snippet + "...";

        results.push({
          pageNumber: pageNum,
          snippet,
          matchIndex: results.length,
        });

        index += queryLower.length;
        if (results.length >= 100) break; // cap at 100 results for performance
      }
    });

    setSearchResults(results);
    setCurrentMatchIndex(results.length > 0 ? 0 : -1);
  }, [pdfTextContent]);

  const nextMatch = () => {
    if (searchResults.length === 0) return;
    const nextIdx = (currentMatchIndex + 1) % searchResults.length;
    setCurrentMatchIndex(nextIdx);
    jumpToSearchResult(searchResults[nextIdx].pageNumber);
  };

  const prevMatch = () => {
    if (searchResults.length === 0) return;
    const prevIdx = (currentMatchIndex - 1 + searchResults.length) % searchResults.length;
    setCurrentMatchIndex(prevIdx);
    jumpToSearchResult(searchResults[prevIdx].pageNumber);
  };

  const jumpToSearchResult = (pageNum: number) => {
    turnToPage(pageNum);
    setPageNumber(pageNum);

    setSearchHighlightWord(searchQuery);
    if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    highlightTimeoutRef.current = setTimeout(() => {
      setSearchHighlightWord(null);
    }, 4000); // clear glowing highlight after 4s
  };

  // Background indexing loop for PDF Text Search
  useEffect(() => {
    if (!pdfDocument) return;

    const indexPDF = async () => {
      setIsIndexing(true);
      const textList: string[] = [];
      const totalPages = pdfDocument.numPages;

      for (let i = 1; i <= totalPages; i++) {
        try {
          const page = await pdfDocument.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((item: any) => item.str)
            .join(" ");
          textList[i] = pageText;
          setIndexingProgress(Math.round((i / totalPages) * 100));
        } catch (err) {
          console.error(`Error extracting text on page ${i}:`, err);
          textList[i] = "";
        }
      }

      setPdfTextContent(textList);
      setIsIndexing(false);
    };

    indexPDF();
  }, [pdfDocument]);

  // Debounce search input
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      handleSearch(searchQuery);
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, handleSearch]);

  // Load Table of Contents / Outline once PDF document is set
  useEffect(() => {
    if (!pdfDocument) return;

    const loadOutline = async () => {
      try {
        const rawOutline = await pdfDocument.getOutline();
        if (rawOutline && rawOutline.length > 0) {
          const resolveOutlineItems = async (items: any[]): Promise<any[]> => {
            const resolved: any[] = [];
            for (const item of items) {
              let pageNum = -1;
              try {
                let dest = item.dest;
                if (typeof dest === "string") {
                  dest = await pdfDocument.getDestination(dest);
                }
                if (dest && Array.isArray(dest)) {
                  const ref = dest[0];
                  if (ref && typeof ref === "object") {
                    const pageIndex = await pdfDocument.getPageIndex(ref);
                    pageNum = pageIndex + 1;
                  }
                }
              } catch (err) {
                console.error("Error resolving destination page:", err);
              }

              const nestedItems = item.items && item.items.length > 0
                ? await resolveOutlineItems(item.items)
                : [];

              resolved.push({
                title: item.title || "Untitled",
                pageNumber: pageNum,
                items: nestedItems
              });
            }
            return resolved;
          };

          const parsedOutline = await resolveOutlineItems(rawOutline);
          setOutline(parsedOutline);
          return;
        }
      } catch (err) {
        console.error("Error loading outline:", err);
      }

      // Fallback pseudo-TOC
      generatePseudoTOC();
    };

    const generatePseudoTOC = () => {
      if (pdfTextContent.length === 0) return;
      const pseudoTOC: any[] = [];

      pdfTextContent.forEach((text, pageNum) => {
        if (!text) return;

        const chapterRegex = /(?:chapter|section|part|chapter|chapter|introduction)\s+(\d+|[ivxlcdm]+|[a-z])\b/gi;
        const match = text.match(chapterRegex);
        if (match) {
          const title = match[0].trim();
          const formattedTitle = title.replace(/\b\w/g, c => c.toUpperCase());

          if (!pseudoTOC.some(item => item.pageNumber === pageNum)) {
            pseudoTOC.push({
              title: `${formattedTitle} (Page ${pageNum})`,
              pageNumber: pageNum,
              items: []
            });
          }
        } else {
          const docSections = /\b(introduction|conclusion|preface|bibliography|appendix|foreword)\b/i;
          const secMatch = text.match(docSections);
          if (secMatch) {
            const title = secMatch[1].trim().replace(/\b\w/g, c => c.toUpperCase());
            if (!pseudoTOC.some(item => item.pageNumber === pageNum)) {
              pseudoTOC.push({
                title: `${title} (Page ${pageNum})`,
                pageNumber: pageNum,
                items: []
              });
            }
          }
        }
      });

      if (pseudoTOC.length > 0) {
        setOutline(pseudoTOC);
      } else {
        const basicTOC: any[] = [];
        const interval = 10;
        const totalPages = pdfTextContent.length - 1;
        for (let i = 1; i <= totalPages; i += interval) {
          basicTOC.push({
            title: `Page ${i}`,
            pageNumber: i,
            items: []
          });
        }
        setOutline(basicTOC);
      }
    };

    loadOutline();
  }, [pdfDocument, pdfTextContent]);

  const renderOutlineItem = (item: any, depth = 0) => {
    return (
      <div key={`${item.title}-${item.pageNumber}`} className="space-y-1" style={{ paddingLeft: `${depth * 12}px` }}>
        <button
          onClick={() => {
            if (item.pageNumber > 0) {
              turnToPage(item.pageNumber);
              setPageNumber(item.pageNumber);
            }
          }}
          className={`w-full text-left py-1 px-1.5 rounded font-serif text-[11px] flex justify-between items-center transition cursor-pointer hover:bg-amber-900/5 ${pageNumber === item.pageNumber ? "text-amber-800 font-bold bg-amber-500/10" : "text-gray-700 dark:text-gray-300"
            }`}
        >
          <span className="truncate flex-1" title={item.title}>
            {item.items && item.items.length > 0 ? "📂 " : "📄 "}
            {item.title}
          </span>
          {item.pageNumber > 0 && (
            <span className="text-[9px] font-sans opacity-60 ml-1.5">p. {item.pageNumber}</span>
          )}
        </button>
        {item.items && item.items.length > 0 && (
          <div className="border-l border-amber-900/10 ml-2">
            {item.items.map((subItem: any) => renderOutlineItem(subItem, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  // Programmatic Page Flipping
  const handlePageFlip = (dataIndex: number) => {
    const newPage = Math.max(1, Math.min(dataIndex === 0 ? 1 : dataIndex, numPages));
    setPageNumber(newPage);
  };

  const turnToPage = (pageNum: number) => {
    if (flipBookRef.current) {
      flipBookRef.current.pageFlip().turnToPage(pageNum);
    }
  };

  const nextSpread = () => {
    if (flipBookRef.current) {
      // Access the underlying pageFlip instance and flip to the next page
      flipBookRef.current.pageFlip().flipNext();
    }
  };

  const previousSpread = () => {
    if (flipBookRef.current) {
      flipBookRef.current.pageFlip().flipPrev();
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true));
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false));
    }
  };

  // Theme styles selector
  const getThemeClasses = () => {
    switch (theme) {
      case "dark":
        return {
          deskBg: "bg-[#141414]",
          controlBg: "bg-[#222222] border-[#333333] text-gray-200",
          controlHover: "hover:bg-[#2e2e2e]",
          text: "text-gray-200",
          accentText: "text-amber-500",
        };
      case "sepia":
        return {
          deskBg: "bg-[#291f16]",
          controlBg: "bg-[#F3EAD3] border-[#DFD3B3] text-[#4a3b2b]",
          controlHover: "hover:bg-[#E7DAB8]",
          text: "text-[#FAF6EE]",
          accentText: "text-[#b2723d]",
        };
      case "cream":
        return {
          deskBg: "bg-[#332215]",
          controlBg: "bg-[#FAF6EE] border-[#ebdcc1] text-[#2b1f13]",
          controlHover: "hover:bg-[#ebdcc1]",
          text: "text-[#FAF6EE]",
          accentText: "text-amber-400",
        };
      case "ivory":
      default:
        return {
          deskBg: "bg-[#282622]",
          controlBg: "bg-[#FDFBF7] border-[#ece6db] text-[#333333]",
          controlHover: "hover:bg-[#ece6db]",
          text: "text-[#FDFBF7]",
          accentText: "text-amber-400",
        };
    }
  };

  const themeStyles = getThemeClasses();

  if (!pdfUrl) {
    return (
      <div className="min-h-screen bg-[#1c1815] flex flex-col items-center justify-center text-amber-100 font-serif">
        <BookOpen className="animate-spin mb-4 text-amber-500" size={48} />
        <span className="text-xl tracking-wider">Unrolling parchment...</span>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen relative flex flex-col justify-between transition-colors duration-500 overflow-hidden ${themeStyles.deskBg}`}
      style={{
        backgroundImage: theme === "cream" || theme === "sepia"
          ? "radial-gradient(#473121 20%, #1c1108 90%)"
          : theme === "dark"
            ? "radial-gradient(#222 20%, #080808 90%)"
            : "radial-gradient(#3a3630 20%, #1a1714 90%)"
      }}
    >
      {/* Luxury Metallic/Velvet Ribbon Hanging Bookmark */}
      <BookmarkRibbon
        isBookmarked={bookmarks.includes(pageNumber)}
        onClick={toggleBookmark}
      />

      {/* Floating Highlight Mode instructions banner */}
      {highlightModeActive && !focusMode && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 bg-amber-900/95 text-amber-50 px-4 py-2.5 rounded-full shadow-xl text-xs font-sans font-semibold flex items-center gap-2 border border-amber-700/50 backdrop-blur-sm max-w-sm sm:max-w-md md:max-w-xl text-center">
          <Highlighter size={14} className="text-amber-300 flex-shrink-0 animate-pulse" />
          <span>Highlight Mode Active: Click & drag to select text. Page-turning gestures are disabled.</span>
        </div>
      )}

      {/* Floating Highlight Controller Popover */}
      {selectedText && highlightRect && highlightRect.clientRect && (
        <div
          className="absolute z-50 bg-[#FDFBF7] border border-amber-900/10 px-3 py-2 rounded-full shadow-2xl flex items-center gap-3 animate-fade-in"
          style={{
            top: `${highlightRect.clientRect.y - 65}px`,
            left: `${highlightRect.clientRect.x + highlightRect.clientRect.width / 2}px`,
            transform: "translateX(-50%)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Colors */}
          <div className="flex gap-1.5 border-r border-amber-900/10 pr-2.5">
            {[
              { id: "yellow", bg: "bg-yellow-300" },
              { id: "blue", bg: "bg-blue-300" },
              { id: "green", bg: "bg-green-300" },
              { id: "pink", bg: "bg-pink-300" },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => setHighlightColor(c.id)}
                className={`w-5 h-5 rounded-full border border-black/10 transition-transform cursor-pointer ${c.bg} ${highlightColor === c.id ? "scale-125 ring-2 ring-amber-800" : "hover:scale-110"
                  }`}
              />
            ))}
          </div>

          {/* Styles */}
          <div className="flex gap-1.5 border-r border-amber-900/10 pr-2.5">
            {[
              { id: "marker", label: "Marker", text: "bg-yellow-200/50" },
              { id: "underline", label: "Underline", text: "border-b-2 border-yellow-400" },
              { id: "wavy", label: "Wavy", text: "border-b border-dashed border-red-500" },
              { id: "strike-through", label: "Strikethrough", text: "line-through" },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setHighlightStyle(s.id)}
                className={`px-1.5 py-0.5 text-[10px] font-sans font-bold border border-black/15 rounded cursor-pointer text-gray-800 ${s.text} ${highlightStyle === s.id ? "bg-amber-100 ring-1 ring-amber-800 scale-105" : "bg-white hover:bg-gray-100"
                  }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            onClick={saveHighlight}
            className="bg-amber-800 text-white font-sans text-xs px-3 py-1 rounded-full font-bold cursor-pointer hover:bg-amber-950 transition"
          >
            Highlight
          </button>
        </div>
      )}

      {/* TOP HEADER CONTROLS BAR (Collapsible on Focus Mode) */}
      <div
        className={`px-6 py-4 flex justify-between items-center z-40 transition-all duration-500 border-b ${focusMode
          ? "opacity-0 -translate-y-20 pointer-events-none absolute top-0 left-0 right-0"
          : `opacity-100 translate-y-0 ${themeStyles.controlBg}`
          }`}
      >
        <div className="flex items-center gap-4">
          <a href="/dashboard" className="flex items-center gap-2 hover:opacity-80">
            <BookOpen className="text-amber-600" size={24} />
            <span className="font-serif font-bold tracking-wider">FlipPages</span>
          </a>
          <span className="h-4 w-[1px] bg-amber-900/20" />
          <h2 className="font-serif font-medium text-sm truncate max-w-xs">{bookTitle}</h2>
        </div>

        <div className="flex items-center gap-3">
          {/* Theme customizer */}
          <div className="flex bg-black/5 rounded-lg p-0.5 gap-0.5">
            {(["ivory", "cream", "sepia", "dark"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTheme(t)}
                className={`px-3 py-1 rounded text-xs capitalize font-sans font-medium transition cursor-pointer ${theme === t
                  ? t === "dark" ? "bg-[#333] text-white shadow-sm" : "bg-white text-black shadow-sm"
                  : "text-gray-500 hover:text-black dark:hover:text-white"
                  }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Zoom Adjustments */}
          <div className="flex items-center gap-1.5 border-l border-amber-900/10 pl-3">
            <button
              onClick={() => setZoom((z) => Math.max(70, z - 10))}
              className={`p-1.5 rounded cursor-pointer ${themeStyles.controlHover}`}
              title="Zoom out"
            >
              A-
            </button>
            <span className="text-xs font-sans w-10 text-center">{zoom}%</span>
            <button
              onClick={() => setZoom((z) => Math.min(150, z + 10))}
              className={`p-1.5 rounded cursor-pointer ${themeStyles.controlHover}`}
              title="Zoom in"
            >
              A+
            </button>
          </div>

          <span className="h-4 w-[1px] bg-amber-900/20" />

          {/* Search Toggle Button */}
          <button
            onClick={() => {
              setSearchOpen(!searchOpen);
              if (drawModeActive) setDrawModeActive(false);
            }}
            className={`p-2 rounded cursor-pointer flex items-center gap-1.5 transition-colors ${themeStyles.controlHover} ${searchOpen ? "bg-amber-800 text-white font-bold" : ""
              }`}
            title="Search PDF"
          >
            <Search size={18} />
            <span className="text-xs font-sans font-medium hidden sm:inline">Search</span>
          </button>

          {/* Draw Mode Toggle Button */}
          <button
            onClick={() => {
              setDrawModeActive(!drawModeActive);
              if (searchOpen) setSearchOpen(false);
              if (highlightModeActive) setHighlightModeActive(false);
            }}
            className={`p-2 rounded cursor-pointer flex items-center gap-1.5 transition-colors ${themeStyles.controlHover} ${drawModeActive ? "bg-amber-800 text-white font-bold" : ""
              }`}
            title="Drawing Mode"
          >
            <PenTool size={18} className={drawModeActive ? "animate-pulse" : ""} />
            <span className="text-xs font-sans font-medium hidden sm:inline">Draw</span>
          </button>

          <span className="h-4 w-[1px] bg-amber-900/20" />

          {/* Bookmark Toggle Button */}
          <button
            onClick={toggleBookmark}
            className={`p-2 rounded cursor-pointer flex items-center gap-1.5 ${themeStyles.controlHover} ${bookmarks.includes(pageNumber) ? "text-amber-600 dark:text-amber-500" : ""
              }`}
            title={bookmarks.includes(pageNumber) ? "Remove Bookmark" : "Bookmark Page"}
          >
            <Bookmark size={18} className={bookmarks.includes(pageNumber) ? "fill-current" : ""} />
            <span className="text-xs font-sans font-medium hidden md:inline">
              {bookmarks.includes(pageNumber) ? "Bookmarked" : "Bookmark"}
            </span>
          </button>

          {/* Highlighter Mode Toggle Button */}
          <button
            onClick={() => {
              setHighlightModeActive(!highlightModeActive);
              if (drawModeActive) setDrawModeActive(false);
            }}
            className={`p-2 rounded cursor-pointer flex items-center gap-1.5 transition-colors ${themeStyles.controlHover} ${highlightModeActive
              ? "bg-amber-800 text-white font-bold"
              : ""
              }`}
            title={highlightModeActive ? "Exit Highlight Mode" : "Enter Highlight Mode"}
          >
            <Highlighter size={18} className={highlightModeActive ? "animate-pulse" : ""} />
            <span className="text-xs font-sans font-medium hidden sm:inline">
              {highlightModeActive ? "Highlight Mode (Active)" : "Highlight Mode"}
            </span>
          </button>

          {/* Highlights Scroll Button */}
          <button
            onClick={() => {
              setSidebarOpen(true);
              setSidebarTab("annotations");
              setTimeout(() => {
                const el = document.getElementById("sidebar-highlights");
                if (el) {
                  el.scrollIntoView({ behavior: "smooth" });
                }
              }, 100);
            }}
            className={`p-2 rounded cursor-pointer flex items-center gap-1.5 ${themeStyles.controlHover}`}
            title="View Highlights"
          >
            <FileText size={18} />
            <span className="text-xs font-sans font-medium hidden md:inline">View Highlights</span>
          </button>

          <span className="h-4 w-[1px] bg-amber-900/20 hidden md:inline" />

          {/* Focus mode and Fullscreen */}
          <button
            onClick={() => setFocusMode(true)}
            className={`p-2 rounded cursor-pointer ${themeStyles.controlHover}`}
            title="Focus Mode (Hide UI)"
          >
            <EyeOff size={18} />
          </button>

          <button
            onClick={toggleFullscreen}
            className={`p-2 rounded cursor-pointer ${themeStyles.controlHover}`}
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>

          <button
            onClick={() => setSidebarOpen(true)}
            className={`p-2 rounded cursor-pointer ${themeStyles.controlHover}`}
            title="Reading Companion (Notes/Bookmarks/Outline)"
          >
            <Menu size={18} />
          </button>
        </div>
      </div>

      {/* FLOATING SEARCH PANEL */}
      {searchOpen && (
        <div
          className={`absolute top-20 left-6 z-40 w-80 max-h-[75vh] flex flex-col rounded-xl border shadow-2xl backdrop-blur-md transition-all duration-300 font-serif ${theme === "dark"
            ? "bg-[#222222]/95 border-[#333333] text-gray-100"
            : "bg-[#FAF6EE]/95 border-amber-900/10 text-amber-950"
            }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Search Header */}
          <div className="p-3 border-b border-amber-900/10 flex justify-between items-center bg-amber-800/5 rounded-t-xl">
            <div className="flex items-center gap-2">
              <Search className="text-amber-800" size={16} />
              <h3 className="font-serif font-bold text-xs uppercase tracking-wide">Document Search</h3>
            </div>
            <button
              onClick={() => setSearchOpen(false)}
              className="p-1 rounded hover:bg-black/5 text-amber-900/60 hover:text-amber-950 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>

          {/* Search Input Box */}
          <div className="p-3 space-y-2">
            <div className="relative">
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search words..."
                className={`w-full py-1.5 pl-8 pr-8 text-xs rounded-md border font-serif outline-none ${theme === "dark"
                  ? "bg-[#333]/50 border-[#444] text-white focus:border-amber-600"
                  : "bg-white border-amber-950/20 text-gray-800 focus:border-amber-800"
                  }`}
              />
              <Search className="absolute left-2.5 top-2.5 text-gray-400" size={12} />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-2.5 text-gray-400 hover:text-black cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Indexing Status */}
            {isIndexing && (
              <div className="flex items-center justify-between text-[10px] font-sans text-amber-800/80 bg-amber-500/10 px-2 py-1 rounded">
                <span className="animate-pulse">Indexing pages...</span>
                <span>{indexingProgress}%</span>
              </div>
            )}

            {/* Matches Counter & Navigation */}
            {searchResults.length > 0 && (
              <div className="flex justify-between items-center bg-black/5 p-1.5 rounded text-xs font-sans">
                <span className="font-medium text-amber-800">
                  {currentMatchIndex + 1} of {searchResults.length} matches
                </span>
                <div className="flex gap-1">
                  <button onClick={prevMatch} className="p-1 rounded hover:bg-black/10 cursor-pointer text-amber-900">
                    <ChevronLeft size={14} />
                  </button>
                  <button onClick={nextMatch} className="p-1 rounded hover:bg-black/10 cursor-pointer text-amber-900">
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Search Results List */}
          <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2 divide-y divide-amber-900/5">
            {searchResults.length === 0 ? (
              <div className="text-center py-6 text-xs text-gray-400 italic">
                {searchQuery.trim().length >= 2 ? "No results found" : "Type at least 2 characters to search"}
              </div>
            ) : (
              searchResults.map((res, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setCurrentMatchIndex(i);
                    jumpToSearchResult(res.pageNumber);
                  }}
                  className={`w-full text-left pt-2 pb-1 hover:bg-amber-900/5 transition rounded-sm px-1.5 cursor-pointer flex flex-col ${currentMatchIndex === i ? "bg-amber-500/10 border-l-2 border-amber-800" : ""
                    }`}
                >
                  <span className="text-[10px] font-sans font-bold text-amber-800">Page {res.pageNumber}</span>
                  <p
                    className="text-xs text-gray-700 dark:text-gray-300 italic mt-0.5 leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: res.snippet.replace(
                        new RegExp(`(${escapeRegExp(searchQuery)})`, "gi"),
                        `<mark class="bg-amber-300 text-black px-0.5 rounded font-bold">$1</mark>`
                      )
                    }}
                  />
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* FLOATING DRAWING MODE TOOLBAR */}
      {drawModeActive && !focusMode && (
        <div
          className={`absolute top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-2xl shadow-2xl flex flex-wrap items-center gap-3 border backdrop-blur-md transition-all duration-300 ${theme === "dark"
            ? "bg-[#222222]/95 border-[#333333] text-gray-100"
            : "bg-[#FAF6EE]/95 border-amber-900/15 text-amber-955"
            }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Tool Selector */}
          <div className="flex items-center gap-1 bg-black/5 p-1 rounded-lg">
            {[
              { id: "pencil", icon: PenTool, label: "Pencil" },
              { id: "highlighter", icon: Highlighter, label: "Highlighter" },
              { id: "eraser", icon: Eraser, label: "Eraser" },
              { id: "line", icon: Minus, label: "Line" },
              { id: "arrow", icon: ArrowRight, label: "Arrow" },
              { id: "rectangle", icon: Square, label: "Rectangle" },
              { id: "circle", icon: Circle, label: "Circle" },
            ].map((tool) => {
              const Icon = tool.icon;
              const isActive = activeDrawTool === tool.id;
              return (
                <button
                  key={tool.id}
                  onClick={() => {
                    setActiveDrawTool(tool.id as any);
                    if (tool.id === "highlighter") {
                      setDrawOpacity(0.4);
                      setDrawWidth(15);
                    } else if (tool.id === "pencil") {
                      setDrawOpacity(1.0);
                      setDrawWidth(3);
                    } else if (tool.id === "eraser") {
                      setDrawOpacity(1.0);
                      setDrawWidth(12);
                    }
                  }}
                  className={`p-1.5 rounded-md cursor-pointer transition flex items-center justify-center ${isActive ? "bg-amber-800 text-white shadow-sm font-bold" : "hover:bg-black/10 text-gray-500 hover:text-black dark:hover:text-white"
                    }`}
                  title={tool.label}
                >
                  <Icon size={14} />
                </button>
              );
            })}
          </div>

          <span className="h-6 w-[1px] bg-amber-900/10" />

          {/* Color Picker */}
          {activeDrawTool !== "eraser" && (
            <div className="flex items-center gap-1.5">
              {[
                { hex: "#b45309", bg: "bg-amber-700" }, // brown
                { hex: "#1f2937", bg: "bg-gray-800" },  // black
                { hex: "#dc2626", bg: "bg-red-600" },   // red
                { hex: "#2563eb", bg: "bg-blue-600" },  // blue
                { hex: "#16a34a", bg: "bg-green-600" }, // green
              ].map((c) => (
                <button
                  key={c.hex}
                  onClick={() => setDrawColor(c.hex)}
                  className={`w-4.5 h-4.5 rounded-full border border-black/10 transition cursor-pointer ${c.bg} ${drawColor === c.hex ? "scale-125 ring-2 ring-amber-800" : "hover:scale-110"
                    }`}
                />
              ))}
            </div>
          )}

          <span className="h-6 w-[1px] bg-amber-900/10" />

          {/* Width Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-sans font-bold uppercase tracking-wider text-gray-400">Width</span>
            <input
              type="range"
              min={activeDrawTool === "highlighter" || activeDrawTool === "eraser" ? 8 : 1}
              max={activeDrawTool === "highlighter" || activeDrawTool === "eraser" ? 40 : 12}
              value={drawWidth}
              onChange={(e) => setDrawWidth(parseInt(e.target.value, 10))}
              className="w-16 accent-amber-800 h-1 bg-black/10 rounded-lg cursor-pointer"
            />
            <span className="text-[10px] font-sans w-5 text-left">{drawWidth}px</span>
          </div>

          <span className="h-6 w-[1px] bg-amber-900/10" />

          {/* Opacity Selector */}
          {activeDrawTool !== "eraser" && (
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-sans font-bold uppercase tracking-wider text-gray-400">Opacity</span>
              <input
                type="range"
                min={10}
                max={100}
                step={10}
                value={drawOpacity * 100}
                onChange={(e) => setDrawOpacity(parseInt(e.target.value, 10) / 100)}
                className="w-16 accent-amber-800 h-1 bg-black/10 rounded-lg cursor-pointer"
              />
              <span className="text-[10px] font-sans w-6 text-left">{Math.round(drawOpacity * 100)}%</span>
            </div>
          )}

          <span className="h-6 w-[1px] bg-amber-900/10" />

          {/* Action: Add Handwritten Note */}
          <button
            onClick={() => addHandwrittenNote(pageNumber)}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-800 text-white rounded-lg text-xs font-sans font-bold cursor-pointer hover:bg-amber-950 transition shadow-sm"
            title="Create floating handwritten scribble pad on this page"
          >
            <Sparkles size={12} />
            <span>+ Pad</span>
          </button>

          {/* Action: Clear Page Drawing */}
          <button
            onClick={() => {
              if (confirm("Clear all drawings and scribble pads on this page?")) {
                saveDrawingAnnotations(pageNumber, [], []);
              }
            }}
            className="p-1.5 rounded-md text-red-700 hover:bg-red-50 cursor-pointer"
            title="Clear page drawings"
          >
            <Trash2 size={14} />
          </button>

          {/* Exit Draw Mode */}
          <button
            onClick={() => setDrawModeActive(false)}
            className="p-1 rounded bg-black/5 hover:bg-black/10 text-amber-900 cursor-pointer"
            title="Close Drawing Mode"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* IMMERSIVE READING AREA */}
      <div
        className="flex-1 flex justify-center items-center relative overflow-auto p-4 transition-all duration-300"
        style={{ transform: `scale(${zoom / 100})` }}
      >
        {/* Floating Focus Mode indicator (shows if UI is hidden) */}
        {focusMode && (
          <button
            onClick={() => setFocusMode(false)}
            className="absolute top-6 left-6 z-40 bg-black/40 hover:bg-black/60 text-white rounded-full p-2.5 backdrop-blur-md cursor-pointer transition shadow-lg flex items-center gap-2"
          >
            <Eye size={18} />
            <span className="text-xs font-sans tracking-wide pr-1">Show UI</span>
          </button>
        )}

        {/* 3D Physical Book Renderer */}
        <div className="relative">
          <VirtualBook
            pdfUrl={pdfUrl}
            pageNumber={pageNumber}
            numPages={numPages}
            highlights={highlights}
            notes={notes}
            bookTitle={bookTitle}
            onLoadSuccess={({ numPages, pdfDocument }) => {
              setNumPages(numPages);
              setPageNumber((current) => Math.max(1, Math.min(current, numPages)));
              if (pdfDocument) setPdfDocument(pdfDocument);
            }}
            onPageFlip={handlePageFlip}
            flipBookRef={flipBookRef}
            onPageClick={(x, y, pageNum) => {
              setPendingNote({ x, y, page: pageNum });
            }}
            pendingNote={pendingNote}
            onSavePendingNote={savePendingNote}
            onCancelPendingNote={() => setPendingNote(null)}
            onDeleteNote={deleteNote}
            highlightModeActive={highlightModeActive}
            pageAnnotations={pageAnnotations}
            onSaveAnnotations={saveDrawingAnnotations}
            drawModeActive={drawModeActive}
            activeDrawTool={activeDrawTool}
            drawColor={drawColor}
            drawWidth={drawWidth}
            drawOpacity={drawOpacity}
            searchHighlightWord={searchHighlightWord}
          />
        </div>
      </div>

      {/* BOTTOM NAVIGATION BAR */}
      <div
        className={`px-6 py-4 flex justify-between items-center z-40 transition-all duration-500 border-t ${focusMode
          ? "opacity-0 translate-y-20 pointer-events-none absolute bottom-0 left-0 right-0"
          : `opacity-100 translate-y-0 ${themeStyles.controlBg}`
          }`}
      >
        <button
          onClick={previousSpread}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-lg border font-serif font-semibold cursor-pointer transition duration-300 ${themeStyles.controlHover}`}
        >
          <ChevronLeft size={16} />
          <span>Flip Back</span>
        </button>

        <div className="flex flex-col items-center">
          <span className="text-sm font-serif">
            Pages {pageNumber} – {Math.min(pageNumber + 1, numPages)} of {numPages}
          </span>
          {/* Small progress bar */}
          <div className="w-48 h-1 bg-black/10 dark:bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-amber-600 rounded-full transition-all duration-300"
              style={{ width: `${(pageNumber / numPages) * 100}%` }}
            />
          </div>
        </div>

        <button
          onClick={nextSpread}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-lg border font-serif font-semibold cursor-pointer transition duration-300 ${themeStyles.controlHover}`}
        >
          <span>Flip Page</span>
          <ChevronRight size={16} />
        </button>
      </div>

      {/* COLLAPSIBLE COMPANION SIDEBAR DRAWER (Outline & Notes/Bookmarks Tabs) */}
      <div
        className={`fixed top-0 right-0 h-full w-80 shadow-2xl z-50 transition-transform duration-300 ease-in-out flex flex-col border-l border-amber-900/10 ${sidebarOpen ? "translate-x-0" : "translate-x-full"
          }`}
        style={{
          backgroundColor: theme === "dark" ? "#1e1e1e" : "#fdfbf7",
          color: theme === "dark" ? "#e0e0e0" : "#2b1f13",
        }}
      >
        {/* Sidebar Header */}
        <div className="p-4 flex flex-col gap-3 border-b border-amber-900/10">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Settings className="text-amber-700" size={18} />
              <h3 className="font-serif font-bold text-md">Reading Companion</h3>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1 rounded hover:bg-black/10 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="flex bg-black/5 rounded-lg p-0.5 gap-0.5 text-xs font-sans font-medium">
            <button
              onClick={() => setSidebarTab("toc")}
              className={`flex-1 py-1 rounded text-center cursor-pointer transition ${sidebarTab === "toc" ? "bg-white text-black shadow-sm font-bold" : "text-gray-500 hover:text-black"
                }`}
            >
              Contents
            </button>
            <button
              onClick={() => setSidebarTab("annotations")}
              className={`flex-1 py-1 rounded text-center cursor-pointer transition ${sidebarTab === "annotations" ? "bg-white text-black shadow-sm font-bold" : "text-gray-500 hover:text-black"
                }`}
            >
              Annotations
            </button>
          </div>
        </div>

        {/* Sidebar Tab Contents */}
        <div className="flex-1 overflow-y-auto p-4">
          {sidebarTab === "toc" ? (
            /* Table of Contents Section */
            <div className="space-y-3">
              <h4 className="font-serif font-bold text-sm text-amber-800 border-b border-amber-800/10 pb-1 flex justify-between">
                <span>Table of Contents</span>
                <span className="text-xs bg-amber-800/10 px-1.5 py-0.5 rounded font-sans text-amber-900">
                  {outline.length} items
                </span>
              </h4>
              {outline.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2 text-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-amber-700 border-t-transparent" />
                  <p className="text-xs font-serif italic text-gray-500">Scanning parchment outline...</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {outline.map((item) => renderOutlineItem(item, 0))}
                </div>
              )}
            </div>
          ) : (
            /* Bookmarks, Sticky Notes & Highlights Section */
            <div className="space-y-6">
              {/* Bookmarks Section */}
              <div className="space-y-3">
                <h4 className="font-serif font-bold text-sm text-amber-800 border-b border-amber-800/10 pb-1 flex justify-between">
                  <span>Bookmarks</span>
                  <span className="text-xs bg-amber-800/10 px-1.5 py-0.5 rounded font-sans text-amber-900">
                    {bookmarks.length}
                  </span>
                </h4>
                {bookmarks.length === 0 ? (
                  <p className="text-xs font-serif italic text-gray-500">No bookmarks on this copy.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {bookmarks.map((page) => (
                      <button
                        key={page}
                        onClick={() => {
                          turnToPage(page);
                          setPageNumber(page);
                        }}
                        className="bg-amber-100 hover:bg-amber-200 border border-amber-900/10 px-3 py-1.5 rounded-lg text-xs font-serif font-bold text-amber-900 cursor-pointer transition"
                      >
                        Page {page}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Sticky & Margin Notes Section */}
              <div className="space-y-3">
                <h4 className="font-serif font-bold text-sm text-amber-800 border-b border-amber-800/10 pb-1 flex justify-between">
                  <span>Sticky Notes</span>
                  <span className="text-xs bg-amber-800/10 px-1.5 py-0.5 rounded font-sans text-amber-900">
                    {notes.filter(n => n.note_text && n.note_text.includes(" ||| ")).length}
                  </span>
                </h4>
                <div className="space-y-3">
                  {notes.length === 0 ? (
                    <p className="text-xs font-serif italic text-gray-500">No notes written.</p>
                  ) : (
                    notes.map((note) => {
                      let text = note.note_text;
                      let color = "yellow";
                      if (note.note_text && note.note_text.includes(" ||| ")) {
                        text = note.note_text.split(" ||| ")[0];
                        color = note.note_text.split(" ||| ")[1] || "yellow";
                      }

                      return (
                        <div
                          key={note.id}
                          onClick={() => {
                            turnToPage(note.page_number);
                            setPageNumber(note.page_number);
                          }}
                          className={`p-3 rounded-lg border border-amber-900/10 shadow-sm cursor-pointer transition duration-300 hover:-translate-y-0.5 ${color === "blue"
                            ? "bg-blue-100 text-blue-950"
                            : color === "green"
                              ? "bg-green-100 text-green-950"
                              : color === "pink"
                                ? "bg-pink-100 text-pink-950"
                                : "bg-amber-100 text-amber-950"
                            }`}
                        >
                          <div className="flex justify-between items-center text-[10px] font-sans font-bold opacity-60 mb-1">
                            <span>Page {note.page_number}</span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNote(note.id);
                              }}
                              className="hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <p className="text-xs font-serif italic line-clamp-3 leading-relaxed whitespace-pre-wrap">
                            {text}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Highlights Section */}
              <div id="sidebar-highlights" className="space-y-3">
                <h4 className="font-serif font-bold text-sm text-amber-800 border-b border-amber-800/10 pb-1 flex justify-between">
                  <span>Highlights</span>
                  <span className="text-xs bg-amber-800/10 px-1.5 py-0.5 rounded font-sans text-amber-900">
                    {highlights.length}
                  </span>
                </h4>
                <div className="space-y-3">
                  {highlights.length === 0 ? (
                    <p className="text-xs font-serif italic text-gray-500">No text highlighted.</p>
                  ) : (
                    highlights.map((highlight) => {
                      let text = highlight.highlighted_text;
                      let color = "yellow";
                      if (highlight.highlighted_text && highlight.highlighted_text.includes(" ||| ")) {
                        text = highlight.highlighted_text.split(" ||| ")[0];
                        color = highlight.highlighted_text.split(" ||| ")[1] || "yellow";
                      }

                      return (
                        <div
                          key={highlight.id}
                          onClick={() => {
                            turnToPage(highlight.page_number);
                            setPageNumber(highlight.page_number);
                          }}
                          className={`p-2.5 rounded border border-amber-900/5 shadow-sm cursor-pointer hover:bg-black/5 transition duration-200 ${color === "blue"
                            ? "border-l-4 border-l-blue-400"
                            : color === "green"
                              ? "border-l-4 border-l-green-400"
                              : color === "pink"
                                ? "border-l-4 border-l-pink-400"
                                : "border-l-4 border-l-yellow-400"
                            }`}
                        >
                          <div className="flex justify-between items-center text-[10px] font-sans font-bold opacity-60 mb-1">
                            <span>Page {highlight.page_number}</span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteHighlight(highlight.id);
                              }}
                              className="hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <p className="text-xs font-serif italic line-clamp-2 mt-1 leading-relaxed text-gray-700 dark:text-gray-300">
                            &ldquo;{text}&rdquo;
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Helper to escape special regex chars
function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
