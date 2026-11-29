import Link from "next/link";
import { ArrowLeft, Volume2 } from "lucide-react";

export default function LegalLayout({ title, updatedDate, children }) {
  return (
    <div className="min-h-screen bg-[#1a1738] text-slate-200">
      <header className="border-b border-indigo-950 bg-[#121024]">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-white">
            <Volume2 className="w-5 h-5 text-indigo-400" />
            <span>Talk2Air</span>
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold text-indigo-300 hover:text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Voice Chat
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10 space-y-6">
        <div className="border-b border-indigo-900/70 pb-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{title}</h1>
          <p className="text-xs text-slate-400 mt-1">Last Updated: {updatedDate}</p>
        </div>
        <div className="space-y-5 text-sm text-slate-300 leading-relaxed">{children}</div>
      </main>
    </div>
  );
}