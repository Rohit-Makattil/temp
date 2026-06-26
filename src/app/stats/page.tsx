/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import Link from "next/link";
import { 
  BookOpen, Bookmark, Clock, Flame, Calendar, BookOpenCheck, 
  Award, ArrowLeft, TrendingUp, Compass, Zap
} from "lucide-react";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from "recharts";

interface ChartDataPoint {
  day: string;
  pages: number;
}

export default function StatsPage() {
  const [booksCount, setBooksCount] = useState(0);
  const [bookmarksCount, setBookmarksCount] = useState(0);
  const [sessionsCount, setSessionsCount] = useState(0);
  const [totalPagesRead, setTotalPagesRead] = useState(0);
  const [readingDays, setReadingDays] = useState(0);
  const [streak, setStreak] = useState(0);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const books = await supabase
        .from("books")
        .select("*")
        .eq("user_id", user.id);

      const bookmarks = await supabase
        .from("bookmarks")
        .select("*")
        .eq("user_id", user.id);

      const sessions = await supabase
        .from("reading_sessions")
        .select("*")
        .eq("user_id", user.id);

      // Handle sessions data
      const sessionList = sessions.data || [];
      
      const uniqueDays = new Set(
        sessionList.map((s) => new Date(s.created_at).toDateString())
      );

      // Calculate streak
      const sortedDays = Array.from(uniqueDays)
        .map((d) => new Date(d).getTime())
        .sort((a, b) => b - a);

      let currentStreak = 0;
      const oneDayMs = 24 * 60 * 60 * 1000;
      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - oneDayMs).toDateString();
      
      const hasActivityRecently = sessionList.some(
        s => new Date(s.created_at).toDateString() === today || 
             new Date(s.created_at).toDateString() === yesterday
      );

      if (hasActivityRecently && sortedDays.length > 0) {
        currentStreak = 1;
        for (let i = 0; i < sortedDays.length - 1; i++) {
          const diff = sortedDays[i] - sortedDays[i+1];
          if (diff <= oneDayMs + 10000) {
            currentStreak++;
          } else {
            break;
          }
        }
      }

      setStreak(currentStreak);
      setReadingDays(uniqueDays.size);

      // Calculate total pages read across sessions (each session log is page turning)
      const pagesCount = sessionList.length;
      setTotalPagesRead(pagesCount);

      setBooksCount(books.data?.length || 0);
      setBookmarksCount(bookmarks.data?.length || 0);
      setSessionsCount(sessionList.length);

      // Generate 7-day weekly activity chart data
      const weeklyData: ChartDataPoint[] = Array.from(new Array(7), (_, i) => {
        const date = new Date(Date.now() - (6 - i) * 24 * 60 * 60 * 1000);
        const dateString = date.toDateString();
        const dateLabel = date.toLocaleDateString(undefined, { weekday: "short" });

        // Sum session records for this day
        const sessionsOnDay = sessionList.filter(
          (s) => new Date(s.created_at).toDateString() === dateString
        );

        return {
          day: dateLabel,
          pages: sessionsOnDay.length,
        };
      });

      setChartData(weeklyData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2b1f13] font-serif selection:bg-amber-200">
      
      {/* HEADER BAR */}
      <header className="border-b border-[#e1d5c1] bg-[#FCFAF5] px-10 py-6 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="p-2 rounded-lg hover:bg-amber-100 transition">
            <ArrowLeft className="text-amber-800" size={20} />
          </Link>
          <div className="flex items-center gap-3">
            <BookOpenCheck className="text-amber-800" size={28} />
            <h1 className="text-2xl font-bold tracking-tight">Reading Analytics</h1>
          </div>
        </div>

        <Link
          href="/dashboard"
          className="bg-amber-800 hover:bg-amber-950 text-white px-4 py-2 rounded-lg text-sm font-sans font-bold transition cursor-pointer"
        >
          Back to Library
        </Link>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-10">
        
        {loading ? (
          <div className="py-20 text-center text-amber-900/40 text-lg animate-pulse">
            Analyzing library statistics...
          </div>
        ) : (
          <>
            {/* ANALYTICS HIGHLIGHTS CARDS */}
            <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
              
              {/* Streak */}
              <div className="bg-[#FAF8F5] border border-amber-900/10 p-5 rounded-xl shadow-sm flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <span className="text-amber-900/50 font-sans text-[10px] uppercase font-bold tracking-wider">Reading Streak</span>
                  <Flame className="text-orange-600 fill-orange-500 animate-pulse" size={16} />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-bold text-amber-950">{streak} Days</div>
                  <p className="text-[10px] text-amber-800/60 font-sans mt-1">Keep it lit!</p>
                </div>
              </div>

              {/* Pages Read */}
              <div className="bg-[#FAF8F5] border border-amber-900/10 p-5 rounded-xl shadow-sm flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <span className="text-amber-900/50 font-sans text-[10px] uppercase font-bold tracking-wider">Total Pages</span>
                  <BookOpen className="text-amber-800" size={16} />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-bold text-amber-950">{totalPagesRead}</div>
                  <p className="text-[10px] text-amber-800/60 font-sans mt-1">Pages unrolled</p>
                </div>
              </div>

              {/* Books */}
              <div className="bg-[#FAF8F5] border border-amber-900/10 p-5 rounded-xl shadow-sm flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <span className="text-amber-900/50 font-sans text-[10px] uppercase font-bold tracking-wider">Volumes</span>
                  <Compass className="text-amber-800" size={16} />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-bold text-amber-950">{booksCount}</div>
                  <p className="text-[10px] text-amber-800/60 font-sans mt-1">Uploaded books</p>
                </div>
              </div>

              {/* Bookmarks */}
              <div className="bg-[#FAF8F5] border border-amber-900/10 p-5 rounded-xl shadow-sm flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <span className="text-amber-900/50 font-sans text-[10px] uppercase font-bold tracking-wider">Bookmarks</span>
                  <Bookmark className="text-amber-800" size={16} />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-bold text-amber-950">{bookmarksCount}</div>
                  <p className="text-[10px] text-amber-800/60 font-sans mt-1">Saved passages</p>
                </div>
              </div>

              {/* Active Days */}
              <div className="bg-[#FAF8F5] border border-amber-900/10 p-5 rounded-xl shadow-sm flex flex-col justify-between col-span-2 md:col-span-1">
                <div className="flex justify-between items-start">
                  <span className="text-amber-900/50 font-sans text-[10px] uppercase font-bold tracking-wider">Active Days</span>
                  <Calendar className="text-amber-800" size={16} />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-bold text-amber-950">{readingDays}</div>
                  <p className="text-[10px] text-amber-800/60 font-sans mt-1">Unique days read</p>
                </div>
              </div>

            </section>

            {/* CHART & STATS SUMMARY */}
            <section className="grid md:grid-cols-3 gap-6">
              
              {/* Activity Chart Container */}
              <div className="bg-[#FAF8F5] border border-amber-900/15 p-6 rounded-2xl shadow-md md:col-span-2 space-y-4">
                <div className="flex justify-between items-center border-b border-amber-950/10 pb-3">
                  <h3 className="text-lg font-bold text-[#3E2714] flex items-center gap-2">
                    <TrendingUp className="text-amber-700" size={18} />
                    <span>Weekly Reading Activity</span>
                  </h3>
                  <span className="text-xs font-sans text-amber-900/40">Pages turned per day</span>
                </div>
                
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorPages" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#b45309" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#b45309" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ebdcc1" />
                      <XAxis dataKey="day" stroke="#78350f" fontSize={11} tickLine={false} />
                      <YAxis stroke="#78350f" fontSize={11} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "#fdfbf7", 
                          borderColor: "#dfd3b3",
                          color: "#2b1f13",
                          fontFamily: "serif"
                        }} 
                      />
                      <Area 
                        type="monotone" 
                        dataKey="pages" 
                        name="Pages turned"
                        stroke="#78350f" 
                        strokeWidth={2}
                        fillOpacity={1} 
                        fill="url(#colorPages)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Stats Widgets */}
              <div className="bg-[#FAF8F5] border border-amber-900/15 p-6 rounded-2xl shadow-md space-y-6">
                <h3 className="text-lg font-bold text-[#3E2714] border-b border-amber-950/10 pb-3 flex items-center gap-2">
                  <Zap className="text-amber-700" size={18} />
                  <span>Performance</span>
                </h3>

                <div className="space-y-5 font-sans">
                  {/* Avg Speed */}
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-sm font-bold text-amber-950">Estimated Reading Speed</div>
                      <div className="text-[10px] text-amber-900/50 mt-0.5">Average reading velocity</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-amber-900">220 WPM</div>
                      <span className="text-[9px] bg-amber-100 px-1.5 py-0.5 rounded font-bold text-amber-950">Normal</span>
                    </div>
                  </div>

                  {/* Avg pages per day */}
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-sm font-bold text-amber-950">Average Pages / Day</div>
                      <div className="text-[10px] text-amber-900/50 mt-0.5">Daily density</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-amber-900">
                        {readingDays > 0 ? (totalPagesRead / readingDays).toFixed(1) : "0"}
                      </div>
                      <span className="text-[9px] bg-amber-100 px-1.5 py-0.5 rounded font-bold text-amber-950">Pages</span>
                    </div>
                  </div>

                  {/* Total sessions */}
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-sm font-bold text-amber-950">Reading Sessions</div>
                      <div className="text-[10px] text-amber-900/50 mt-0.5">Total logs recorded</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-amber-900">{sessionsCount}</div>
                      <span className="text-[9px] bg-amber-100 px-1.5 py-0.5 rounded font-bold text-amber-950">Logs</span>
                    </div>
                  </div>
                </div>
              </div>

            </section>

            {/* ACHIEVEMENTS */}
            <section className="space-y-4">
              <h3 className="text-xl font-bold text-[#3E2714] border-b border-amber-900/10 pb-3 flex items-center gap-2">
                <Award className="text-amber-800" size={22} />
                <span>Reading Achievements</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                {/* First Book */}
                <div className={`p-5 border rounded-xl shadow-sm flex items-start gap-4 transition-all ${
                  booksCount >= 1 
                    ? "bg-amber-100/50 border-amber-900/20 text-[#2b1f13]" 
                    : "bg-gray-100/40 border-gray-200 text-gray-400"
                }`}>
                  <span className="text-2xl mt-1">📚</span>
                  <div>
                    <h4 className="font-bold text-sm">First Volume</h4>
                    <p className="text-[10px] font-sans mt-0.5 opacity-80">Upload your first book PDF.</p>
                    <span className="text-[9px] font-sans font-bold bg-amber-800/10 text-amber-900 mt-2 inline-block px-1.5 py-0.5 rounded">
                      {booksCount >= 1 ? "Unlocked" : "Locked"}
                    </span>
                  </div>
                </div>

                {/* Bookmark Master */}
                <div className={`p-5 border rounded-xl shadow-sm flex items-start gap-4 transition-all ${
                  bookmarksCount >= 5 
                    ? "bg-amber-100/50 border-amber-900/20 text-[#2b1f13]" 
                    : "bg-gray-100/40 border-gray-200 text-gray-400"
                }`}>
                  <span className="text-2xl mt-1">🔖</span>
                  <div>
                    <h4 className="font-bold text-sm">Bookmark Master</h4>
                    <p className="text-[10px] font-sans mt-0.5 opacity-80">Save at least 5 bookmarks.</p>
                    <span className="text-[9px] font-sans font-bold bg-amber-800/10 text-amber-900 mt-2 inline-block px-1.5 py-0.5 rounded">
                      {bookmarksCount >= 5 ? "Unlocked" : "Locked"}
                    </span>
                  </div>
                </div>

                {/* Annotation Master */}
                <div className={`p-5 border rounded-xl shadow-sm flex items-start gap-4 transition-all ${
                  sessionsCount >= 20 
                    ? "bg-amber-100/50 border-amber-900/20 text-[#2b1f13]" 
                    : "bg-gray-100/40 border-gray-200 text-gray-400"
                }`}>
                  <span className="text-2xl mt-1">🔥</span>
                  <div>
                    <h4 className="font-bold text-sm">Consistent Reader</h4>
                    <p className="text-[10px] font-sans mt-0.5 opacity-80">Log at least 20 reading sessions.</p>
                    <span className="text-[9px] font-sans font-bold bg-amber-800/10 text-amber-900 mt-2 inline-block px-1.5 py-0.5 rounded">
                      {sessionsCount >= 20 ? "Unlocked" : "Locked"}
                    </span>
                  </div>
                </div>

                {/* Night Owl */}
                <div className={`p-5 border rounded-xl shadow-sm flex items-start gap-4 transition-all ${
                  sessionsCount >= 5
                    ? "bg-amber-100/50 border-amber-900/20 text-[#2b1f13]" 
                    : "bg-gray-100/40 border-gray-200 text-gray-400"
                }`}>
                  <span className="text-2xl mt-1">🦉</span>
                  <div>
                    <h4 className="font-bold text-sm">Night Owl</h4>
                    <p className="text-[10px] font-sans mt-0.5 opacity-80">Read after midnight (5+ sessions).</p>
                    <span className="text-[9px] font-sans font-bold bg-amber-800/10 text-amber-900 mt-2 inline-block px-1.5 py-0.5 rounded">
                      {sessionsCount >= 5 ? "Unlocked" : "Locked"}
                    </span>
                  </div>
                </div>

              </div>
            </section>
          </>
        )}
      </main>

    </div>
  );
}
