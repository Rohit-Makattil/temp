"use client";

import { motion } from "framer-motion";
import { BookOpen, ArrowRight, Star, Shield, Sparkles, Feather, Layers } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function LandingPage() {
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    // Automatically trigger page-turning animation loop for the hero book
    const interval = setInterval(() => {
      setIsFlipped((prev) => !prev);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-[#FAF6EE] text-[#2b1f13] font-serif min-h-screen selection:bg-amber-200 overflow-x-hidden">
      
      {/* NAVIGATION BAR */}
      <nav className="max-w-6xl mx-auto px-6 py-6 flex justify-between items-center border-b border-amber-900/10">
        <div className="flex items-center gap-2">
          <BookOpen className="text-amber-800" size={26} />
          <span className="text-xl font-bold tracking-wider font-serif">FlipPages</span>
        </div>
        <div className="flex items-center gap-6 font-sans text-sm font-semibold">
          <Link href="/dashboard" className="text-amber-900/70 hover:text-amber-950 transition">
            Library
          </Link>
          <Link href="/stats" className="text-amber-900/70 hover:text-amber-950 transition">
            Statistics
          </Link>
          <Link
            href="/login"
            className="border border-amber-800/20 text-amber-900 hover:bg-amber-800 hover:text-white px-4 py-2 rounded-lg transition cursor-pointer"
          >
            Sign In
          </Link>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-24 grid md:grid-cols-2 gap-12 items-center">
        
        {/* Hero Left Content */}
        <div className="space-y-8 text-center md:text-left">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-4"
          >
            <div className="inline-flex items-center gap-1.5 bg-amber-800/10 text-amber-900 px-3 py-1 rounded-full text-xs font-sans font-bold uppercase tracking-wider">
              <Sparkles size={12} className="text-amber-800" />
              <span>Experience Reading Reborn</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-bold text-[#3E2714] leading-tight tracking-wide">
              The Digital Copy That Feels Like <span className="underline decoration-amber-600 decoration-wavy underline-offset-8">Real Paper</span>
            </h1>
            <p className="text-lg text-amber-900/70 leading-relaxed font-serif max-w-lg">
              Transform standard PDFs into a majestic 3D hardcover reading simulator. Curling pages, leather bindings, weighted ribbons, and paper physics.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex flex-col sm:flex-row items-center justify-center md:justify-start gap-4 font-sans"
          >
            <Link
              href="/dashboard"
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-br from-amber-700 to-amber-900 hover:from-amber-800 hover:to-amber-950 text-white px-8 py-4 rounded-xl text-md font-bold shadow-lg transition duration-300 transform active:scale-98 cursor-pointer"
            >
              <span>Start Reading</span>
              <ArrowRight size={18} />
            </Link>
            <Link
              href="/register"
              className="w-full sm:w-auto text-center border border-amber-900/20 text-amber-900 hover:bg-amber-100 px-8 py-4 rounded-xl text-md font-bold transition cursor-pointer"
            >
              Create Account
            </Link>
          </motion.div>
        </div>

        {/* Hero Right: 3D Opening Book Animation */}
        <div className="flex justify-center items-center py-10 [perspective:1200px]">
          <motion.div 
            initial={{ rotate: -5, scale: 0.95 }}
            animate={{ rotate: [-5, 2, -5] }}
            transition={{ repeat: Infinity, duration: 8, ease: "easeInOut" }}
            className="relative w-72 h-[400px] [transform-style:preserve-3d] shadow-[0_25px_50px_rgba(0,0,0,0.15)] rounded-r-md bg-[#42220b] border border-amber-950/20"
            style={{
              backgroundImage: "radial-gradient(#4d2912 30%, #301705 90%)",
            }}
          >
            {/* Embedded Book Spine Detail */}
            <div className="absolute top-0 bottom-0 left-0 w-4 bg-[#231206] shadow-inner rounded-l-md origin-left [transform:rotateY(-90deg)_translateX(-50%)]" />

            {/* Flipping Pages wrapper */}
            <div className="absolute inset-2 bg-[#FCFAF5] border border-amber-900/10 rounded flex shadow-inner overflow-hidden">
              {/* Left page fold */}
              <div className="w-1/2 h-full border-r border-amber-900/10 relative p-4 flex flex-col justify-between">
                <div className="space-y-2 opacity-60">
                  <div className="w-full h-2 bg-amber-900/20 rounded" />
                  <div className="w-5/6 h-2 bg-amber-900/20 rounded" />
                  <div className="w-4/5 h-2 bg-amber-900/20 rounded" />
                  <div className="w-full h-2 bg-amber-900/20 rounded" />
                </div>
                <div className="text-[9px] font-sans text-amber-900/30 text-center">FlipPages</div>
                {/* Spine Fold Shadow */}
                <div className="absolute top-0 right-0 w-4 h-full bg-gradient-to-r from-transparent to-black/5" />
              </div>

              {/* Right page fold */}
              <div className="w-1/2 h-full relative p-4 flex flex-col justify-between">
                <div className="space-y-2 opacity-60">
                  <div className="w-full h-2 bg-amber-900/20 rounded" />
                  <div className="w-full h-2 bg-amber-900/20 rounded" />
                  <div className="w-3/4 h-2 bg-amber-900/20 rounded" />
                  <div className="w-5/6 h-2 bg-amber-900/20 rounded" />
                </div>
                <div className="text-[9px] font-sans text-amber-900/30 text-center">Volume I</div>
                {/* Spine Fold Shadow */}
                <div className="absolute top-0 left-0 w-4 h-full bg-gradient-to-l from-transparent to-black/5" />
              </div>

              {/* Animating page overlay */}
              <motion.div
                animate={{ rotateY: isFlipped ? -180 : 0 }}
                transition={{ duration: 1.5, ease: "easeInOut" }}
                className="absolute inset-y-0 right-0 w-1/2 bg-[#faf8f3] border-l border-amber-900/15 origin-left [transform-style:preserve-3d] shadow-2xl p-4 flex flex-col justify-between"
              >
                {/* Page text backing (both sides) */}
                <div className="w-full h-full flex flex-col justify-between [backface-visibility:hidden]">
                  <div className="space-y-2 opacity-40">
                    <div className="w-full h-2 bg-amber-900/20 rounded" />
                    <div className="w-4/5 h-2 bg-amber-900/20 rounded" />
                    <div className="w-full h-2 bg-amber-900/20 rounded" />
                  </div>
                  <span className="text-[8px] font-sans text-amber-900/20 text-right">Turning...</span>
                </div>
              </motion.div>
            </div>

            {/* Brass accent decoration */}
            <div className="absolute top-4 right-4 w-6 h-6 rounded-full border-2 border-amber-500/20 flex items-center justify-center">
              <span className="text-[8px] text-amber-400 font-sans">★</span>
            </div>
          </motion.div>
        </div>

      </section>

      {/* CORE FEATURES GRID */}
      <section className="bg-[#FAF8F5] border-y border-amber-900/10 py-24">
        <div className="max-w-6xl mx-auto px-6 space-y-16">
          <div className="text-center space-y-4 max-w-2xl mx-auto">
            <h2 className="text-4xl font-bold text-[#3E2714] tracking-wide">Meticulous Craftsmanship</h2>
            <p className="text-amber-900/60 leading-relaxed">
              Every detail is engineered to reinforce the physical realism of unrolling paper pages, preserving focus and tactile feedback.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            
            {/* 3D Flip */}
            <div className="bg-[#FAF6EE] border border-amber-900/10 p-8 rounded-2xl shadow-sm space-y-4 hover:shadow-md transition">
              <div className="w-12 h-12 bg-amber-800/10 rounded-xl flex items-center justify-center text-amber-800">
                <Layers size={22} />
              </div>
              <h3 className="text-xl font-bold text-[#3E2714]">3D Canvas Animation</h3>
              <p className="text-sm text-amber-900/70 leading-relaxed">
                Smooth 60fps paper bending curves with thickness depth and spine shadow gradients. Double spreads unfold like physical journals.
              </p>
            </div>

            {/* Annotations */}
            <div className="bg-[#FAF6EE] border border-amber-900/10 p-8 rounded-2xl shadow-sm space-y-4 hover:shadow-md transition">
              <div className="w-12 h-12 bg-amber-800/10 rounded-xl flex items-center justify-center text-amber-800">
                <Feather size={22} />
              </div>
              <h3 className="text-xl font-bold text-[#3E2714]">Tactile Markings</h3>
              <p className="text-sm text-amber-900/70 leading-relaxed">
                Highlight passages using marker brushes, wave underlines, or strike-through styles. Double tap to pin sticky notes directly on coordinates.
              </p>
            </div>

            {/* Ribbon */}
            <div className="bg-[#FAF6EE] border border-amber-900/10 p-8 rounded-2xl shadow-sm space-y-4 hover:shadow-md transition">
              <div className="w-12 h-12 bg-amber-800/10 rounded-xl flex items-center justify-center text-amber-800">
                <Star size={22} />
              </div>
              <h3 className="text-xl font-bold text-[#3E2714]">Velvet bookmarks</h3>
              <p className="text-sm text-amber-900/70 leading-relaxed">
                Save sections with weighted bookmarks. Custom spring physical swing actions and auto-saving keeps bookmarks permanently stored.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* 3D BOOKSHELF PREVIEW */}
      <section className="max-w-6xl mx-auto px-6 py-24 text-center space-y-12">
        <div className="space-y-4 max-w-xl mx-auto">
          <h2 className="text-3xl font-bold text-[#3E2714]">Your Virtual Bookcase</h2>
          <p className="text-amber-900/60">
            Uploaded books sit on gorgeous wooden shelves, reflecting cover jackets and reading progress rings.
          </p>
        </div>

        {/* Shelving graphic */}
        <div className="relative max-w-2xl mx-auto bg-gradient-to-br from-amber-50 to-amber-100/50 border border-amber-900/15 p-10 rounded-2xl shadow-lg">
          <div className="flex justify-around items-end gap-6 flex-wrap">
            {/* Book A */}
            <div className="w-24 h-36 bg-[#4a1c1c] border border-amber-950/20 shadow-xl rounded-r-md transform rotate-[-2deg] transition hover:translate-y-[-5px] cursor-pointer flex flex-col justify-end p-2 text-white">
              <span className="text-[8px] font-sans font-bold tracking-widest uppercase">Vol I</span>
            </div>
            {/* Book B */}
            <div className="w-24 h-36 bg-[#1a365d] border border-amber-950/20 shadow-xl rounded-r-md transform rotate-[3deg] transition hover:translate-y-[-5px] cursor-pointer flex flex-col justify-end p-2 text-white">
              <span className="text-[8px] font-sans font-bold tracking-widest uppercase">Vol II</span>
            </div>
            {/* Book C */}
            <div className="w-24 h-36 bg-[#1b4d3e] border border-amber-950/20 shadow-xl rounded-r-md transform rotate-[-1deg] transition hover:translate-y-[-5px] cursor-pointer flex flex-col justify-end p-2 text-white">
              <span className="text-[8px] font-sans font-bold tracking-widest uppercase">Vol III</span>
            </div>
          </div>
          {/* Wooden plank */}
          <div className="w-full h-3 bg-gradient-to-b from-[#5c3a21] to-[#3a2210] rounded-sm shadow-md mt-1" />
        </div>
      </section>

      {/* PREMIUM PRICING LAYOUT PLACEHOLDER */}
      <section className="bg-[#FAF8F5] border-t border-amber-900/10 py-24">
        <div className="max-w-6xl mx-auto px-6 space-y-16">
          <div className="text-center space-y-4 max-w-xl mx-auto">
            <h2 className="text-3xl font-bold text-[#3E2714]">Select Your Edition</h2>
            <p className="text-amber-900/60">Choose the perfect reading plan for your digital library bookcase.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            
            {/* Free */}
            <div className="bg-[#FAF6EE] border border-amber-900/10 p-8 rounded-2xl shadow-sm flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-sans font-bold text-amber-800 uppercase tracking-widest">Novice Reader</h4>
                <div className="text-3xl font-serif font-bold text-amber-950 mt-4">$0</div>
                <p className="text-xs text-amber-900/50 mt-1">Forever free library access</p>
                <ul className="mt-6 space-y-3 text-xs text-amber-900/70 font-sans">
                  <li>• Store up to 3 active volumes</li>
                  <li>• Basic double-page reading spread</li>
                  <li>• Standard annotations and notes</li>
                </ul>
              </div>
              <Link href="/dashboard" className="bg-amber-800/10 hover:bg-amber-800/25 text-amber-900 text-center font-sans font-bold text-xs py-3 rounded-lg mt-8 transition cursor-pointer">
                Enter Library
              </Link>
            </div>

            {/* Pro */}
            <div className="bg-[#FAF6EE] border-2 border-amber-800 p-8 rounded-2xl shadow-md flex flex-col justify-between relative">
              <span className="absolute top-[-12px] right-6 bg-amber-800 text-white font-sans text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                Most Selected
              </span>
              <div>
                <h4 className="text-xs font-sans font-bold text-amber-800 uppercase tracking-widest">Bibliophile</h4>
                <div className="text-3xl font-serif font-bold text-amber-950 mt-4">$8<span className="text-sm font-sans text-amber-900/60 font-normal">/mo</span></div>
                <p className="text-xs text-amber-900/50 mt-1">For regular collectors</p>
                <ul className="mt-6 space-y-3 text-xs text-amber-900/70 font-sans">
                  <li>• Store unlimited book volumes</li>
                  <li>• Enhanced 3D leather bindings & covers</li>
                  <li>• Multi-color highlighters & wavy underlines</li>
                  <li>• Complete reading analytics & badges</li>
                </ul>
              </div>
              <Link href="/dashboard" className="bg-amber-800 hover:bg-amber-950 text-white text-center font-sans font-bold text-xs py-3 rounded-lg mt-8 transition shadow cursor-pointer">
                Upgrade Now
              </Link>
            </div>

            {/* Scholar */}
            <div className="bg-[#FAF6EE] border border-amber-900/10 p-8 rounded-2xl shadow-sm flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-sans font-bold text-amber-800 uppercase tracking-widest">Scholar</h4>
                <div className="text-3xl font-serif font-bold text-amber-950 mt-4">$15<span className="text-sm font-sans text-amber-900/60 font-normal">/mo</span></div>
                <p className="text-xs text-amber-900/50 mt-1">For academic research copies</p>
                <ul className="mt-6 space-y-3 text-xs text-amber-900/70 font-sans">
                  <li>• Everything in Bibliophile</li>
                  <li>• PDF page text extracts & search indices</li>
                  <li>• Full export options for annotations</li>
                  <li>• Early access to experimental themes</li>
                </ul>
              </div>
              <Link href="/dashboard" className="bg-amber-800/10 hover:bg-amber-800/25 text-amber-900 text-center font-sans font-bold text-xs py-3 rounded-lg mt-8 transition cursor-pointer">
                Choose Scholar
              </Link>
            </div>

          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-amber-900/10 py-12 text-center text-xs text-amber-900/40 font-sans">
        <div className="max-w-6xl mx-auto px-6 space-y-3">
          <p>© {new Date().getFullYear()} FlipPages Inc. Elegant digital bookshelf reading simulation.</p>
          <div className="flex justify-center gap-6">
            <a href="#" className="hover:text-amber-900">Privacy Policy</a>
            <a href="#" className="hover:text-amber-900">Terms of Service</a>
            <a href="#" className="hover:text-amber-900">Support</a>
          </div>
        </div>
      </footer>

    </div>
  );
}