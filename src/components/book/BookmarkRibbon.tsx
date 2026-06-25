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
          y: isBookmarked ? 0 : -35,
          rotate: isBookmarked ? [0, -2, 2, -1, 1, 0] : 0,
        }}
        transition={{
          type: "spring",
          stiffness: 120,
          damping: 12,
          rotate: {
            duration: 1.5,
            ease: "easeInOut",
          },
        }}
        className="relative flex flex-col items-center select-none"
      >
        {/* Leather/Velvet Ribbon Body */}
        <div
          className={`w-5 shadow-lg transition-colors duration-300 ${
            isBookmarked
              ? "h-36 bg-gradient-to-b from-[#800020] to-[#b3002d]" // Burgundy red velvet
              : "h-24 bg-gradient-to-b from-amber-700/50 to-amber-800/60 group-hover:from-amber-600 group-hover:to-amber-700"
          }`}
        >
          {/* Subtle line pattern on ribbon */}
          <div className="w-full h-full opacity-10 border-x border-white/20" />
        </div>

        {/* Brass Weighted Tag at Bottom */}
        <div
          className={`w-7 h-5 rounded-sm relative -mt-0.5 shadow-md flex items-center justify-center border transition-all duration-300 ${
            isBookmarked
              ? "bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 border-amber-400" // Polished Gold/Brass
              : "bg-gradient-to-br from-amber-600/50 via-amber-700/50 to-amber-900/50 border-amber-800/30"
          }`}
        >
          {/* Engraving detail */}
          <div className="w-5 h-3 border border-black/10 rounded-sm flex items-center justify-center">
            <span
              className={`text-[8px] font-sans font-extrabold ${
                isBookmarked ? "text-amber-950/80" : "text-amber-950/40"
              }`}
            >
              ★
            </span>
          </div>

          {/* Ribbon Tail Ribbon Cut Out */}
          <div
            className={`absolute bottom-[-6px] left-0 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[6px] border-transparent transition-colors duration-300 ${
              isBookmarked ? "border-t-[#d4af37]" : "border-t-amber-800/40"
            }`}
          />
        </div>

        {/* Decorative metal string loop on top */}
        <div className="absolute top-0 w-1.5 h-3 border-x border-black/20 rounded-b-full pointer-events-none" />
      </motion.div>
    </div>
  );
}