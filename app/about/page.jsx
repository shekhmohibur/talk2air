"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DEFAULT_SITE_CONTENT } from "@/lib/siteDefaults";
import { ArrowLeft, Globe, Shield, Mic, Sparkles } from "lucide-react";

export default function AboutPage() {
  const [content, setContent] = useState(DEFAULT_SITE_CONTENT);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "settings", "site"), (snap) => {
      if (snap.exists()) {
        setContent((prev) => ({ ...prev, ...snap.data() }));
      }
    });
    return () => unsub();
  }, []);

  return (
    <div className="min-h-screen bg-[#090B10] text-zinc-100 px-4 py-10 sm:py-14">
      <div className="max-w-3xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold text-zinc-200 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Talk2Air
        </Link>

        {/* Hero */}
        <header className="space-y-3 border-b border-white/[0.08] pb-8">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" /> {content.aboutBadge}
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
            {content.aboutTitle}
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            {content.aboutSubtitle}
          </p>
        </header>

        {/* Core Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <section className="p-6 rounded-3xl bg-[#111521] border border-white/[0.08] space-y-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Mic className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-white">{content.aboutMissionTitle}</h2>
            <p className="text-sm text-zinc-400 leading-relaxed whitespace-pre-line">
              {content.aboutMissionBody}
            </p>
          </section>

          <section className="p-6 rounded-3xl bg-[#111521] border border-white/[0.08] space-y-2.5">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-white">{content.aboutPrivacyTitle}</h2>
            <p className="text-sm text-zinc-400 leading-relaxed whitespace-pre-line">
              {content.aboutPrivacyBody}
            </p>
          </section>
        </div>

        {/* Platform Note */}
        <section className="p-6 rounded-3xl bg-[#111521]/70 border border-white/[0.08] flex items-start gap-3.5">
          <Globe className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-white">Built for Global Connection</h2>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed whitespace-pre-line">
              {content.aboutFounderNote}
            </p>
          </div>
        </section>

        {/* Footer Nav */}
        <footer className="flex flex-wrap items-center justify-between gap-4 pt-6 text-xs text-zinc-400 border-t border-white/[0.08]">
          <span>© 2026 Talk2Air</span>
          <nav className="flex flex-wrap gap-4">
            <Link href="/about" className="text-white font-semibold">About</Link>
            <Link href="/contact" className="hover:text-white">Contact</Link>
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white">Terms of Service</Link>
            <Link href="/safety" className="hover:text-white">Safety Guidelines</Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}