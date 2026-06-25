"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import UploadModal from "../../components/dashboard/UploadModal";
import { Document, Page, pdfjs } from "react-pdf";
import { 
  BookOpen, Clock, Search, SlidersHorizontal, Grid, List, 
  Flame, Bookmark, Award, Play, ChevronRight, BookOpenCheck
} from "lucide-react";

pdfjs.GlobalWorkerOptions.workerSrc =
  `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface Book {
  id: string;
  title: string;
  file_path: string;
  currentPage: number;
  lastOpened: string;
  pdfUrl?: string;
}

const BOOK_COVERS = [
  { bg: "#4a1c1c", spine: "#331212" }, // Crimson
  { bg: "#1a365d", spine: "#10203b" }, // Navy
  { bg: "#1b4d3e", spine: "#0f3026" }, // Emerald
  { bg: "#3c1b5d", spine: "#230f37" }, // Purple
  { bg: "#4a3b32", spine: "#332720" }, // Leather
];

export default function Dashboard() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"lastOpened" | "title" | "progress">("lastOpened");
  
  // PDF page count registry
  const [numPagesMap, setNumPagesMap] = useState<Record<string, number>>({});
  
  // Analytics
  const [streak, setStreak] = useState(0);
  const [totalPagesRead, setTotalPagesRead] = useState(0);

  useEffect(() => {
    loadLibraryData();
  }, []);

  async function loadLibraryData() {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Load books
      const { data: booksData } = await supabase
        .from("books")
        .select("*")
        .eq("user_id", user.id);

      if (!booksData) return;

      // Load progress
      const { data: progressData } = await supabase
        .from("reading_progress")
        .select("*")
        .eq("user_id", user.id);

      // Load sessions for streak
      const { data: sessionsData } = await supabase
        .from("reading_sessions")
        .select("*")
        .eq("user_id", user.id);

      // Calculate total pages read across sessions
      if (sessionsData) {
        // Calculate streak
        const uniqueDays = Array.from(
          new Set(
            sessionsData.map((s) => new Date(s.created_at).toDateString())
          )
        ).map(d => new Date(d).getTime());

        // Sort days descending
        uniqueDays.sort((a, b) => b - a);

        let currentStreak = 0;
        const oneDayMs = 24 * 60 * 60 * 1000;
        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - oneDayMs).toDateString();
        
        const hasActivityRecently = sessionsData.some(
          s => new Date(s.created_at).toDateString() === today || 
               new Date(s.created_at).toDateString() === yesterday
        );

        if (hasActivityRecently && uniqueDays.length > 0) {
          currentStreak = 1;
          for (let i = 0; i < uniqueDays.length - 1; i++) {
            const diff = uniqueDays[i] - uniqueDays[i+1];
            if (diff <= oneDayMs + 10000) { // roughly 1 day (with small tolerance)
              currentStreak++;
            } else {
              break;
            }
          }
        }
        setStreak(currentStreak);
        
        // Sum total sessions log count
        setTotalPagesRead(sessionsData.length);
      }

      // Map progress updates & Signed URLs
      const mappedBooks = booksData.map((book) => {
        const prog = progressData?.find((p) => p.book_id === book.id);
        return {
          ...book,
          currentPage: prog?.current_page || 0,
          lastOpened: prog?.updated_at || new Date(0).toISOString(),
        };
      });

      // Fetch signed URLs asynchronously
      const mappedWithUrls = await Promise.all(
        mappedBooks.map(async (book) => {
          try {
            const { data: urlData } = await supabase.storage
              .from("books")
              .createSignedUrl(book.file_path, 3600);
            return {
              ...book,
              pdfUrl: urlData?.signedUrl || undefined,
            };
          } catch (e) {
            return book;
          }
        })
      );

      setBooks(mappedWithUrls);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const handlePdfLoadSuccess = (bookId: string, numPages: number) => {
    setNumPagesMap((prev) => ({ ...prev, [bookId]: numPages }));
  };

  // Filter and sort books
  const filteredBooks = books
    .filter((b) => b.title.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "progress") {
        const aTotal = numPagesMap[a.id] || 1;
        const bTotal = numPagesMap[b.id] || 1;
        const aProg = a.currentPage / aTotal;
        const bProg = b.currentPage / bTotal;
        return bProg - aProg;
      }
      // Default lastOpened
      return new Date(b.lastOpened).getTime() - new Date(a.lastOpened).getTime();
    });

  // Recent book for Hero Continue Reading section
  const recentBook = books
    .filter(b => b.currentPage > 0)
    .sort((a, b) => new Date(b.lastOpened).getTime() - new Date(a.lastOpened).getTime())[0];

  const recentTotalPages = recentBook ? (numPagesMap[recentBook.id] || 100) : 100;
  const recentProgressPercent = recentBook ? (recentBook.currentPage / recentTotalPages) * 100 : 0;
  const remainingPages = recentBook ? Math.max(0, recentTotalPages - recentBook.currentPage) : 0;
  const estMinutesLeft = Math.ceil(remainingPages * 1.2); // 1.2 min per page average

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2b1f13] font-serif selection:bg-amber-200">
      
      {/* HEADER BANNER */}
      <header className="border-b border-[#e1d5c1] bg-[#FCFAF5] px-10 py-6 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-3">
          <BookOpen className="text-amber-800" size={32} />
          <h1 className="text-3xl font-bold tracking-tight">FlipPages Library</h1>
        </div>

        <div className="flex items-center gap-6 font-sans">
          <div className="flex items-center gap-2 bg-amber-100/50 px-3 py-1.5 rounded-lg border border-amber-900/10">
            <Flame className="text-orange-600 fill-orange-500 animate-pulse" size={20} />
            <span className="text-sm font-bold text-amber-900">{streak} Day Streak</span>
          </div>
          <Link
            href="/stats"
            className="flex items-center gap-1.5 bg-amber-800 hover:bg-amber-950 text-white px-4 py-2 rounded-lg text-sm font-bold transition cursor-pointer"
          >
            <Clock size={16} />
            <span>Reading Statistics</span>
          </Link>
          <UploadModal />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-12">
        
        {/* CONTINUE READING HERO SECTION */}
        {recentBook && (
          <section className="bg-gradient-to-br from-[#FAF8F5] to-[#FCFAF5] border border-amber-900/15 p-8 rounded-2xl shadow-xl flex flex-col md:flex-row gap-8 items-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-100 rounded-bl-full opacity-30 pointer-events-none" />
            
            {/* 3D Book Cover Cover preview */}
            <div className="relative w-36 h-52 [perspective:1000px] flex-shrink-0">
              <div 
                className="w-full h-full rounded-md shadow-2xl overflow-hidden border border-amber-950/20 [transform:rotateY(-15deg)] [transform-style:preserve-3d]"
                style={{ backgroundColor: BOOK_COVERS[0].bg }}
              >
                {recentBook.pdfUrl && (
                  <div className="absolute inset-0 pointer-events-none">
                    <Document file={recentBook.pdfUrl}>
                      <Page pageNumber={1} width={144} renderTextLayer={false} renderAnnotationLayer={false} />
                    </Document>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex flex-col justify-end p-4">
                  <h4 className="text-white text-xs font-bold uppercase tracking-wider">{recentBook.title}</h4>
                </div>
              </div>
              {/* Cover thickness depth */}
              <div className="absolute top-1 bottom-1 right-[-4px] w-2 bg-amber-50 rounded-r border-r border-y border-amber-900/10 [transform:rotateY(90deg)]" />
            </div>

            {/* Read Stats & Resume button */}
            <div className="flex-1 space-y-4 text-center md:text-left">
              <div>
                <span className="text-xs font-sans tracking-widest text-amber-800/60 uppercase font-bold">Recently Read Copy</span>
                <h2 className="text-3xl font-bold mt-1 text-[#3E2714] leading-tight">{recentBook.title}</h2>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-2 border-y border-amber-900/10 font-sans">
                <div>
                  <div className="text-[10px] text-amber-900/50 uppercase font-bold">Progress</div>
                  <div className="text-lg font-bold text-amber-950">{recentProgressPercent.toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-amber-900/50 uppercase font-bold">Current Page</div>
                  <div className="text-lg font-bold text-amber-950">Page {recentBook.currentPage}</div>
                </div>
                <div>
                  <div className="text-[10px] text-amber-900/50 uppercase font-bold">Pages Left</div>
                  <div className="text-lg font-bold text-amber-950">{remainingPages} pages</div>
                </div>
                <div>
                  <div className="text-[10px] text-amber-900/50 uppercase font-bold">Time Remaining</div>
                  <div className="text-lg font-bold text-amber-950">~{estMinutesLeft} min</div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                <Link
                  href={`/read/${recentBook.id}`}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-br from-amber-700 to-amber-900 hover:from-amber-800 hover:to-amber-950 text-white px-6 py-3.5 rounded-xl text-md font-bold shadow-lg transition duration-300 transform active:scale-98 cursor-pointer font-sans"
                >
                  <Play className="fill-white" size={16} />
                  <span>Resume Reading</span>
                </Link>
                <span className="text-xs text-amber-900/40 italic">Last opened {new Date(recentBook.lastOpened).toLocaleDateString()}</span>
              </div>
            </div>

            {/* Circular Progress Ring */}
            <div className="w-24 h-24 relative flex items-center justify-center flex-shrink-0 border-l border-amber-900/10 pl-6 hidden md:flex">
              <svg className="w-20 h-20 transform -rotate-90">
                <circle cx="40" cy="40" r="32" stroke="#ebdcc1" strokeWidth="6" fill="transparent" />
                <circle 
                  cx="40" 
                  cy="40" 
                  r="32" 
                  stroke="#78350f" 
                  strokeWidth="6" 
                  fill="transparent" 
                  strokeDasharray={2 * Math.PI * 32}
                  strokeDashoffset={2 * Math.PI * 32 * (1 - recentProgressPercent / 100)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute text-sm font-sans font-bold text-amber-950">{recentProgressPercent.toFixed(0)}%</div>
            </div>
          </section>
        )}

        {/* LIBRARY SHELF SECTION */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 border-b border-amber-900/10 pb-4">
            <h3 className="text-2xl font-bold text-[#3E2714] flex items-center gap-2">
              <BookOpenCheck className="text-amber-800" size={24} />
              <span>Digital Library Bookcase</span>
            </h3>

            {/* Filtering toolbar */}
            <div className="flex flex-wrap items-center gap-3 font-sans">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search volumes..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-4 py-2 border border-amber-900/20 bg-white rounded-lg text-sm text-[#2b1f13] placeholder-amber-900/40 focus:outline-none focus:border-amber-700 w-48 transition"
                />
                <Search className="absolute left-2.5 top-2.5 text-amber-900/40" size={14} />
              </div>

              <div className="flex items-center gap-1.5 border border-amber-900/20 bg-[#FCFAF5] p-1 rounded-lg">
                <button
                  onClick={() => setSortBy("lastOpened")}
                  className={`px-3 py-1 text-xs rounded transition cursor-pointer ${
                    sortBy === "lastOpened" ? "bg-amber-800 text-white font-bold" : "text-amber-900/60 hover:bg-amber-100"
                  }`}
                >
                  Recent
                </button>
                <button
                  onClick={() => setSortBy("title")}
                  className={`px-3 py-1 text-xs rounded transition cursor-pointer ${
                    sortBy === "title" ? "bg-amber-800 text-white font-bold" : "text-amber-900/60 hover:bg-amber-100"
                  }`}
                >
                  A-Z
                </button>
                <button
                  onClick={() => setSortBy("progress")}
                  className={`px-3 py-1 text-xs rounded transition cursor-pointer ${
                    sortBy === "progress" ? "bg-amber-800 text-white font-bold" : "text-amber-900/60 hover:bg-amber-100"
                  }`}
                >
                  Progress
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center items-center">
              <div className="animate-pulse text-amber-900/40 text-lg">Rearranging bookshelves...</div>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="text-center py-20 border-2 border-dashed border-amber-900/10 rounded-2xl bg-white/20">
              <BookOpen className="mx-auto text-amber-900/20 mb-4" size={48} />
              <h4 className="text-lg font-bold text-amber-950">Library Empty</h4>
              <p className="text-sm font-sans text-amber-900/50 mt-1 max-w-xs mx-auto">
                No volumes match your search. Upload your first PDF to begin your digital library.
              </p>
            </div>
          ) : (
            /* Redesigned 3D Bookshelves */
            <div className="flex flex-col gap-14">
              {/* Group books in lists of 4 to represent wooden shelves */}
              {Array.from(new Array(Math.ceil(filteredBooks.length / 4)), (_, shelfIndex) => {
                const shelfBooks = filteredBooks.slice(shelfIndex * 4, shelfIndex * 4 + 4);
                
                return (
                  <div key={shelfIndex} className="relative flex flex-col pt-6">
                    {/* Books list rendering */}
                    <div className="flex justify-around items-end px-10 gap-6 flex-wrap">
                      {shelfBooks.map((book, index) => {
                        const globalIndex = shelfIndex * 4 + index;
                        const coverStyle = BOOK_COVERS[globalIndex % BOOK_COVERS.length];
                        const totalBookPages = numPagesMap[book.id] || 150;
                        const progressPct = (book.currentPage / totalBookPages) * 100;
                        const isFinished = book.currentPage >= totalBookPages && book.currentPage > 0;

                        return (
                          <div key={book.id} className="flex flex-col items-center group">
                            {/* Hidden Document only to fetch page count inside shelf loading */}
                            {book.pdfUrl && !numPagesMap[book.id] && (
                              <div className="hidden">
                                <Document 
                                  file={book.pdfUrl} 
                                  onLoadSuccess={({ numPages }) => handlePdfLoadSuccess(book.id, numPages)}
                                >
                                  <Page pageNumber={1} width={10} />
                                </Document>
                              </div>
                            )}

                            {/* 3D BOOK COVER ELEMENT */}
                            <Link href={`/read/${book.id}`}>
                              <div className="relative w-32 h-48 [perspective:1000px] cursor-pointer">
                                {/* Preserved 3D cover components */}
                                <div 
                                  className="relative w-full h-full rounded-md shadow-2xl transition-transform duration-500 [transform-style:preserve-3d] group-hover:[transform:rotateY(-24deg)_translateZ(10px)_rotateX(2deg)]"
                                >
                                  {/* Book Face Cover */}
                                  <div 
                                    className="absolute inset-0 w-full h-full rounded-md [backface-visibility:hidden] overflow-hidden border border-amber-950/20 z-10 shadow-md flex flex-col justify-between"
                                    style={{ backgroundColor: coverStyle.bg }}
                                  >
                                    {/* Render dynamic background PDF page */}
                                    {book.pdfUrl && (
                                      <div className="absolute inset-0 opacity-40 mix-blend-overlay scale-110 pointer-events-none origin-center">
                                        <Document file={book.pdfUrl}>
                                          <Page pageNumber={1} width={128} renderTextLayer={false} renderAnnotationLayer={false} />
                                        </Document>
                                      </div>
                                    )}

                                    {/* Gold framing lines */}
                                    <div className="absolute inset-1.5 border border-amber-500/20 rounded pointer-events-none" />

                                    {/* Gold leather cover details */}
                                    <div className="p-3.5 z-20 flex flex-col justify-between h-full bg-gradient-to-b from-black/40 via-transparent to-black/60">
                                      <div className="w-full h-0.5 bg-amber-500/20" />
                                      
                                      <div className="space-y-1">
                                        <h4 className="text-white text-[11px] leading-tight font-serif font-bold uppercase tracking-wider line-clamp-3 select-none drop-shadow-md">
                                          {book.title}
                                        </h4>
                                        <div className="flex justify-between items-center text-[9px] text-amber-300 font-sans tracking-wide">
                                          <span>{progressPct.toFixed(0)}% Read</span>
                                          {isFinished && <span className="text-green-300 text-[8px] font-bold uppercase">Done</span>}
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* 3D Spine page */}
                                  <div 
                                    className="absolute top-0 bottom-0 left-0 w-3 rounded-l-md origin-left [transform:rotateY(-90deg)_translateX(-50%)] shadow-[inset_-3px_0_6px_rgba(0,0,0,0.5)] z-20"
                                    style={{ backgroundColor: coverStyle.spine }}
                                  />

                                  {/* 3D Pages depth (Right side stack) */}
                                  <div className="absolute top-1 bottom-1 right-[-3px] w-1.5 bg-[#eae7df] border-y border-r border-gray-300 rounded-r-sm [transform:rotateY(90deg)] z-0 shadow-sm" />
                                </div>
                              </div>
                            </Link>

                            {/* Hover info panel details */}
                            <div className="mt-4 text-center select-none max-w-[130px] font-sans">
                              <h5 className="text-xs font-serif font-bold truncate text-[#3E2714]">{book.title}</h5>
                              <p className="text-[10px] text-amber-900/50 mt-0.5">
                                {book.currentPage} / {numPagesMap[book.id] || "..."} pages
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {/* wooden shelf element */}
                    <div className="w-full h-4 bg-gradient-to-b from-[#6e482b] to-[#452712] rounded-sm shadow-[0_4px_10px_rgba(0,0,0,0.15)] border-t border-[#96633d] mt-2 z-10" />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}