"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { addDoc, collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DEFAULT_SITE_CONTENT } from "@/lib/siteDefaults";
import { ArrowLeft, Mail, MapPin, Clock, Send, ShieldAlert, CheckCircle2 } from "lucide-react";

export default function ContactPage() {
  const [content, setContent] = useState(DEFAULT_SITE_CONTENT);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("General Inquiry");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "settings", "site"), (snap) => {
      if (snap.exists()) {
        setContent((prev) => ({ ...prev, ...snap.data() }));
      }
    });
    return () => unsub();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !message.trim()) return;
    setSubmitting(true);
    try {
      await addDoc(collection(db, "contact_messages"), {
        name: name.trim() || "Anonymous",
        email: email.trim(),
        subject,
        message: message.trim(),
        createdAt: new Date().toISOString(),
      });
      setSubmitted(true);
      setName("");
      setEmail("");
      setMessage("");
    } catch {
      // Fallback to mailto if Firestore write rules restrict public writes
      window.location.href = `mailto:${content.supportEmail}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(message)}`;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-zinc-100 px-4 py-10 sm:py-14">
      <div className="max-w-4xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold text-zinc-200 transition"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Talk2Air
        </Link>

        <header className="space-y-2 border-b border-white/[0.08] pb-6">
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white">{content.contactTitle}</h1>
          <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">{content.contactSubtitle}</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Info Cards */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-3xl bg-[#111521] border border-white/[0.08] space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Direct Email</h2>
                  <a
                    href={`mailto:${content.supportEmail}`}
                    className="text-sm font-semibold text-indigo-300 hover:underline break-all"
                  >
                    {content.supportEmail}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Support Hours</h2>
                  <p className="text-sm text-zinc-200">{content.responseTimeText}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Location</h2>
                  <p className="text-sm text-zinc-200">{content.businessLocation}</p>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-200/90 leading-relaxed">{content.safetyNoticeText}</p>
            </div>
          </div>

          {/* Right Contact Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 p-6 rounded-3xl bg-[#111521] border border-white/[0.08] space-y-4"
          >
            <h2 className="text-base font-bold text-white">Send a Message</h2>

            {submitted && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Message received! We will get back to you via email soon.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Your Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex"
                  className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Your Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Topic</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="General Inquiry">General Inquiry</option>
                <option value="Pro Membership / Billing">Pro Membership / Billing</option>
                <option value="Safety & Abuse Report">Safety & Abuse Report</option>
                <option value="Bug Report / Feedback">Bug Report / Feedback</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Message *</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message here..."
                className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? "Sending..." : "Send Message"}</span>
            </button>
          </form>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 pt-6 text-xs text-zinc-400 border-t border-white/[0.08]">
          <span>© 2026 Talk2Air</span>
          <nav className="flex flex-wrap gap-4">
            <Link href="/about" className="hover:text-white">About</Link>
            <Link href="/contact" className="text-white font-semibold">Contact</Link>
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white">Terms of Service</Link>
            <Link href="/safety" className="hover:text-white">Safety Guidelines</Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}