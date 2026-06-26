"use client";

import { motion } from "framer-motion";

interface Props {
  isBookmarked: boolean;
  onClick: () => void;
}

export default function BookmarkRibbon({ isBookmarked, onClick }: Props) {
  return (
    <div
      onClick={onClick}
      className="absolute top-0 right-12 z-50 cursor-pointer group"
      style={{ height: "fit-content" }}
    >
      <motion.div
        initial={{ y: -60 }}
        animate={{
          y: isBookmarked ? 0 : -45,
          rotate: isBookmarked ? [0, -1, 1, -0.5, 0.5, 0] : 0,
        }}
        whileHover={{
          y: isBookmarked ? 8 : -20,
          scale: 1.03,
        }}
        transition={{
          type: "spring",
          stiffness: 140,
          damping: 14,
          rotate: {
            duration: 1.2,
            ease: "easeInOut",
          },
        }}
        className="relative flex flex-col items-center select-none"
      >
        {/* Leather/Velvet Ribbon Body */}
        <div
          className={`w-6.5 shadow-xl transition-all duration-300 ${
            isBookmarked
              ? "h-36 bg-gradient-to-b from-[#72091e] via-[#bd1833] to-[#4d020e] border-x-2 border-dashed border-amber-400/40" // Burgundy velvet with gold borders
              : "h-24 bg-gradient-to-b from-amber-950/20 via-amber-800/25 to-amber-950/30 border-x border-amber-900/10 backdrop-blur-[1px] group-hover:from-amber-800/35 group-hover:to-amber-900/45"
          }`}
        >
          {/* Subtle line pattern on ribbon */}
          <div className="w-full h-full opacity-20 border-x border-white/10" />
        </div>

        {/* Elegant Brass/Gold Medallion at Bottom */}
        <div
          className={`w-9 h-9 rounded-full relative -mt-1 shadow-2xl flex items-center justify-center border-2 transition-all duration-300 ${
            isBookmarked
              ? "bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 border-amber-100 scale-105" // Polished gold/brass
              : "bg-gradient-to-br from-amber-700/30 via-amber-800/20 to-amber-950/40 border-amber-900/20"
          }`}
        >
          {/* Engraving detail */}
          <div className={`w-7 h-7 border rounded-full flex items-center justify-center transition-all ${
            isBookmarked ? "border-amber-200/45 bg-[#72091e]/5" : "border-amber-950/10"
          }`}>
            <span
              className={`text-[10px] font-sans font-extrabold transition-all duration-300 ${
                isBookmarked ? "text-amber-950 drop-shadow-md animate-pulse" : "text-amber-950/20"
              }`}
            >
              ★
            </span>
          </div>
        </div>

        {/* Tassel Connection and Body */}
        <div className="flex flex-col items-center -mt-0.5 select-none pointer-events-none">
          {/* Gold loop connection */}
          <div className={`w-[2px] h-2.5 bg-gradient-to-b transition-colors duration-300 ${
            isBookmarked ? "from-amber-400 to-amber-600" : "from-amber-900/20 to-amber-950/20"
          }`} />
          
          {/* Tassel Knot/Head */}
          <div className={`w-4 h-1.5 rounded-sm border-t transition-colors duration-300 ${
            isBookmarked 
              ? "bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-600 border-amber-200 shadow-sm" 
              : "bg-gradient-to-r from-amber-800/30 to-amber-950/30 border-amber-900/10"
          }`} />
          
          {/* Tassel Threads (fringes) */}
          <div 
            className={`w-4.5 h-8 transition-colors duration-300 shadow-lg ${
              isBookmarked 
                ? "bg-gradient-to-b from-[#72091e] via-[#bd1833] to-[#4d020e]" // Deep ruby threads
                : "bg-gradient-to-b from-amber-850/20 to-amber-950/25"
            }`}
            style={{
              clipPath: "polygon(15% 0%, 85% 0%, 100% 100%, 0% 100%)"
            }}
          >
            {/* Fine Thread Details */}
            <div className="w-full h-full opacity-40 border-x border-white/20 flex justify-between px-0.5">
              <div className="w-[0.5px] h-full bg-white/30" />
              <div className="w-[0.5px] h-full bg-white/30" />
              <div className="w-[0.5px] h-full bg-white/30" />
              <div className="w-[0.5px] h-full bg-white/30" />
            </div>
          </div>
        </div>

        {/* Decorative metal string loop on top */}
        <div className="absolute top-0 w-1.5 h-3 border-x border-black/20 rounded-b-full pointer-events-none" />
      </motion.div>
    </div>
  );
}