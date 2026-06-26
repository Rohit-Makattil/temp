"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";
import Link from "next/link";
import { BookOpen, KeyRound, Mail, ArrowLeft, AlertCircle } from "lucide-react";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        alert(error.message);
        return;
      }

      window.location.href = "/dashboard";
    } finally {
      setLoading(false);
    }
  }

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-6 relative select-none"
      style={{
        backgroundImage: "radial-gradient(#FAF8F5 30%, #EADDC9 90%)" // Warm light desk/paper style background
      }}
    >
      {/* Decorative Blur Shapes for Glassmorphism Contrast */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-amber-200/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-amber-800/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-[#FCFAF5] border border-amber-900/15 p-8 rounded-2xl shadow-[0_15px_30px_rgba(62,39,20,0.1)] flex flex-col items-center relative text-[#2b1f13] font-serif z-10">
        
        {/* Home Link */}
        <Link 
          href="/" 
          className="absolute top-6 left-6 text-amber-900/60 hover:text-amber-950 flex items-center gap-1.5 text-xs font-sans transition"
        >
          <ArrowLeft size={14} />
          <span>Home</span>
        </Link>

        {/* Brand Icon */}
        <div className="w-14 h-14 bg-gradient-to-br from-amber-700 to-amber-900 rounded-xl flex items-center justify-center shadow-md border border-amber-950/10 mb-4 mt-4">
          <BookOpen className="text-amber-100" size={28} />
        </div>

        <h1 className="text-3xl font-bold tracking-wide text-[#3E2714]">
          FlipPages
        </h1>
        <p className="text-xs text-amber-900/60 font-sans tracking-wide mt-1 mb-6">
          Access your digital hardcover library
        </p>

        {/* Forgot password note */}
        <div className="w-full bg-amber-800/5 border border-amber-900/10 rounded-xl p-3 mb-6 flex gap-2.5 items-start font-sans text-xs text-amber-900/80 leading-relaxed">
          <AlertCircle className="text-amber-850 flex-shrink-0 mt-0.5" size={14} />
          <div>
            <strong>Forgot password?</strong> Since registration is active, feel free to register a new account on the signup page.
          </div>
        </div>

        {/* Inputs */}
        <div className="w-full space-y-4 font-sans">
          <div className="relative">
            <input
              type="email"
              placeholder="Email address"
              className="w-full bg-[#FAF6EE] border border-amber-900/15 focus:border-amber-800 focus:bg-white p-3.5 pl-11 rounded-xl text-sm focus:outline-none transition placeholder-amber-900/40 text-amber-950"
              onChange={(e) => setEmail(e.target.value)}
            />
            <Mail className="absolute left-3.5 top-4 text-amber-900/40" size={16} />
          </div>

          <div className="relative">
            <input
              type="password"
              placeholder="Password"
              className="w-full bg-[#FAF6EE] border border-amber-900/15 focus:border-amber-800 focus:bg-white p-3.5 pl-11 rounded-xl text-sm focus:outline-none transition placeholder-amber-900/40 text-amber-950"
              onChange={(e) => setPassword(e.target.value)}
            />
            <KeyRound className="absolute left-3.5 top-4 text-amber-900/40" size={16} />
          </div>
        </div>

        <button
          onClick={handleLogin}
          disabled={loading}
          className="bg-gradient-to-br from-amber-700 to-amber-900 hover:from-amber-800 hover:to-amber-950 text-white font-sans font-bold py-3.5 rounded-xl w-full shadow-md hover:shadow-lg transition duration-200 mt-6 cursor-pointer active:scale-98 disabled:opacity-50 disabled:pointer-events-none"
        >
          {loading ? "Signing In..." : "Sign In"}
        </button>

        {/* Footer links */}
        <div className="mt-8 text-xs font-sans text-amber-900/50 flex justify-between w-full border-t border-amber-900/10 pt-4">
          <span>Don&apos;t have an account?</span>
          <Link href="/register" className="text-amber-850 hover:text-amber-950 font-bold transition">
            Sign Up
          </Link>
        </div>

      </div>
    </div>
  );
}