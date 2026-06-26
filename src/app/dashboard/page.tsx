/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import UploadModal from "../../components/dashboard/UploadModal";
import { Document, Page, pdfjs } from "react-pdf";
import { motion } from "framer-motion";
import BookHardcover from "../../components/dashboard/BookHardcover";
import { 
  BookOpen, Clock, Search, Flame, Bookmark, Award, Play, 
  ChevronRight, BookOpenCheck, Heart, Star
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
  is_favorite?: boolean;
}

export default function Dashboard() {
  const router = useRouter();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"lastOpened" | "title" | "progress" | "favoritesFirst">("lastOpened");
  const [openingBookId, setOpeningBookId] = useState<string | null>(null);
  
  // PDF page count registry
  const [numPagesMap, setNumPagesMap] = useState<Record<string, number>>({});
  
  // Analytics
  const [streak, setStreak] = useState(0);
  const [totalPagesRead, setTotalPagesRead] = useState(0);

  const loadLibraryData = useCallback(async () => {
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
          is_favorite: book.is_favorite || false,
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
  }, []);

  useEffect(() => {
    loadLibraryData();
  }, [loadLibraryData]);

  const handlePdfLoadSuccess = (bookId: string, numPages: number) => {
    setNumPagesMap((prev) => ({ ...prev, [bookId]: numPages }));
  };

  async function toggleFavorite(bookId: string, currentFavState: boolean) {
    const nextFavState = !currentFavState;
    
    // Update local state first (optimistic UI)
    setBooks(prev => prev.map(b => b.id === bookId ? { ...b, is_favorite: nextFavState } : b));

    try {
      const { error } = await supabase
        .from("books")
        .update({ is_favorite: nextFavState })
        .eq("id", bookId);

      if (error) {
        console.error("Error updating favorite in database:", error);
        // Revert on database error
        setBooks(prev => prev.map(b => b.id === bookId ? { ...b, is_favorite: currentFavState } : b));
      }
    } catch (e) {
      console.error(e);
      setBooks(prev => prev.map(b => b.id === bookId ? { ...b, is_favorite: currentFavState } : b));
    }
  }

  const handleBookClick = (e: React.MouseEvent, bookId: string) => {
    e.preventDefault();
    setOpeningBookId(bookId);
    setTimeout(() => {
      router.push(`/read/${bookId}`);
    }, 850); // Wait for the 3D slide & flip open transition
  };

  // Filter and sort books
  const filteredBooks = books
    .filter((b) => b.title.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === "favoritesFirst") {
        return (b.is_favorite ? 1 : 0) - (a.is_favorite ? 1 : 0);
      }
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

  // Split into favorites and standard lists
  const favoriteBooks = filteredBooks.filter((b) => b.is_favorite);
  const otherBooks = filteredBooks; // Shelf sorted lists will contain books based on sortBy

  // Recent book for Hero Continue Reading section
  const recentBook = books
    .filter(b => b.currentPage > 0)
    .sort((a, b) => new Date(b.lastOpened).getTime() - new Date(a.lastOpened).getTime())[0];

  const recentTotalPages = recentBook ? (numPagesMap[recentBook.id] || 100) : 100;
  const recentProgressPercent = recentBook ? (recentBook.currentPage / recentTotalPages) * 100 : 0;
  const remainingPages = recentBook ? Math.max(0, recentTotalPages - recentBook.currentPage) : 0;
  const estMinutesLeft = Math.ceil(remainingPages * 1.2); // 1.2 min per page average

  const renderShelf = (booksList: Book[], shelfTitle: string, isFavoritesShelf = false) => {
    if (booksList.length === 0) return null;

    return (
      <div className="space-y-6">
        <h4 className="text-lg font-serif font-bold text-amber-950/80 border-b border-amber-900/10 pb-1.5 flex items-center gap-2">
          {isFavoritesShelf ? <Star className="text-amber-600 fill-amber-500" size={18} /> : <BookOpen className="text-amber-800" size={18} />}
          <span>{shelfTitle}</span>
          <span className="text-xs bg-amber-800/10 px-2 py-0.5 rounded-full font-sans text-amber-900 font-normal">
            {booksList.length} volumes
          </span>
        </h4>

        {/* The Bookshelves Grid */}
        <div className="flex flex-col gap-16 pt-4">
          {/* Render shelves, grouping books in chunks of 5 per shelf */}
          {Array.from(new Array(Math.ceil(booksList.length / 5)), (_, shelfIndex) => {
            const shelfBooks = booksList.slice(shelfIndex * 5, shelfIndex * 5 + 5);
            
            return (
              <div key={shelfIndex} className="relative flex flex-col pt-4 pb-0 [perspective:1000px]">
                {/* Shelf Background wooden texture board */}
                <div 
                  className="absolute inset-0 border border-amber-950/5 rounded shadow-[inset_0_4px_20px_rgba(0,0,0,0.06)] -z-10 pointer-events-none"
                  style={{
                    backgroundColor: isFavoritesShelf ? "#dfccb7" : "#e4d5c3",
                    opacity: 0.25
                  }}
                />

                {/* Books Container */}
                <div className="flex justify-around items-end px-6 gap-2 flex-wrap min-h-[192px] z-20">
                  {shelfBooks.map((book) => {
                    const totalBookPages = numPagesMap[book.id] || 150;
                    const progressPct = (book.currentPage / totalBookPages) * 100;
                    const isFinished = book.currentPage >= totalBookPages && book.currentPage > 0;
                    const isFav = book.is_favorite || false;
                    const isOpening = openingBookId === book.id;

                    return (
                      <div key={book.id} className="relative flex flex-col items-center group pb-1.5">
                        {/* Hidden loader to fetch page counts */}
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

                        {/* Heart Favorite Toggle Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            toggleFavorite(book.id, isFav);
                          }}
                          className={`absolute top-0 right-0 z-30 p-1.5 rounded-full bg-white/95 border border-amber-900/10 shadow-md cursor-pointer transition transform scale-75 group-hover:scale-95 group-hover:opacity-100 opacity-0 ${
                            isFav ? "opacity-100 scale-90 text-red-500 hover:text-red-600" : "text-gray-400 hover:text-red-500"
                          }`}
                        >
                          <Heart size={14} className={isFav ? "fill-current" : ""} />
                        </button>

                        {/* 3D Dynamic Hardcover with page scaling */}
                        <div 
                          onClick={(e) => handleBookClick(e, book.id)}
                          className="relative"
                        >
                          <motion.div
                            animate={isOpening ? {
                              y: -25,
                              rotateY: -90,
                              scale: 1.15,
                              z: 200,
                              opacity: [1, 1, 0],
                              transition: { duration: 0.8, ease: "easeInOut" }
                            } : {}}
                            className="relative"
                          >
                            <BookHardcover
                              bookId={book.id}
                              title={book.title}
                              totalPages={totalBookPages}
                              pdfUrl={book.pdfUrl}
                              progressPct={progressPct}
                              isFinished={isFinished}
                            />
                          </motion.div>
                        </div>

                        {/* Title & Page progress details below shelf */}
                        <div className="mt-3 text-center max-w-[120px] font-sans">
                          <h5 className="text-[11px] font-serif font-bold truncate text-[#3E2714]">{book.title}</h5>
                          <p className="text-[9px] text-amber-900/60 mt-0.5">
                            {book.currentPage} / {numPagesMap[book.id] || "..."} pages
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Wooden Shelf Top Flat Surface */}
                <div 
                  className="w-full h-3.5 border-t border-amber-950/20 shadow-inner z-10"
                  style={{
                    background: isFavoritesShelf 
                      ? "linear-gradient(to bottom, #721b1b 0%, #4a0d0d 100%)" // Rich Mahogany for favorites
                      : "linear-gradient(to bottom, #8a5a36 0%, #633e21 100%)", // Classic oak for standard
                    transform: "rotateX(15deg)",
                    transformOrigin: "bottom center"
                  }}
                />
                
                {/* Wooden Shelf Front Edge Lip */}
                <div 
                  className="w-full h-4 rounded-b shadow-[0_8px_16px_rgba(0,0,0,0.25)] border-t z-10 flex items-center justify-center"
                  style={{
                    background: isFavoritesShelf 
                      ? "linear-gradient(to bottom, #4a0d0d 0%, #2a0505 100%)" 
                      : "linear-gradient(to bottom, #633e21 0%, #402511 100%)",
                    borderColor: isFavoritesShelf ? "#903030" : "#805030"
                  }}
                >
                  <div className="w-[98%] h-[1px] bg-amber-500/20 opacity-60" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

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
            
            {/* Hardcover Cover Preview */}
            <div 
              onClick={(e) => handleBookClick(e, recentBook.id)} 
              className="flex-shrink-0"
            >
              <BookHardcover
                bookId={recentBook.id}
                title={recentBook.title}
                totalPages={recentTotalPages}
                pdfUrl={recentBook.pdfUrl}
                progressPct={recentProgressPercent}
                isFinished={recentBook.currentPage >= recentTotalPages}
              />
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
                  <div className="text-lg font-bold text-[#3E2714]">{recentProgressPercent.toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-amber-900/50 uppercase font-bold">Current Page</div>
                  <div className="text-lg font-bold text-[#3E2714]">Page {recentBook.currentPage}</div>
                </div>
                <div>
                  <div className="text-[10px] text-amber-900/50 uppercase font-bold">Pages Left</div>
                  <div className="text-lg font-bold text-[#3E2714]">{remainingPages} pages</div>
                </div>
                <div>
                  <div className="text-[10px] text-amber-900/50 uppercase font-bold">Time Remaining</div>
                  <div className="text-lg font-bold text-[#3E2714]">~{estMinutesLeft} min</div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
                <button
                  onClick={(e) => handleBookClick(e, recentBook.id)}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-br from-amber-700 to-amber-900 hover:from-amber-800 hover:to-amber-950 text-white px-6 py-3.5 rounded-xl text-md font-bold shadow-lg transition duration-300 transform active:scale-98 cursor-pointer font-sans"
                >
                  <Play className="fill-white" size={16} />
                  <span>Resume Reading</span>
                </button>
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
              <div className="absolute text-sm font-sans font-bold text-[#3E2714]">{recentProgressPercent.toFixed(0)}%</div>
            </div>
          </section>
        )}

        {/* LIBRARY SHELF SECTION */}
        <section className="space-y-12">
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
                <button
                  onClick={() => setSortBy("favoritesFirst")}
                  className={`px-3 py-1 text-xs rounded transition cursor-pointer ${
                    sortBy === "favoritesFirst" ? "bg-amber-800 text-white font-bold" : "text-amber-900/60 hover:bg-amber-100"
                  }`}
                >
                  Favorites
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
            <div className="space-y-12">
              {/* FAVORITES BOOKSHELF */}
              {renderShelf(favoriteBooks, "Favorite Volumes", true)}
              
              {/* REGULAR BOOKSHELF */}
              {renderShelf(otherBooks, "All Library Volumes", false)}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}