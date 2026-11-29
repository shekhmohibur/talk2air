"use client";

import { useEffect, useRef, useState } from "react";
import {
  SlidersHorizontal,
  Users,
  History,
  User,
  LogIn,
  LogOut,
  Crown,
  ChevronDown,
} from "lucide-react";

export default function TopNavbar({
  onlineCount,
  profile,
  usernameError,
  historyCount = 0,
  activeDrawer,
  onToggleDrawer,
  onOpenProfile,
  onOpenAuth,
  onOpenUpgrade,
  onLogout,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-white/[0.08] bg-[#090B10]/90 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
        {/* Left: Online + Filters + Friends + History */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.07] text-xs font-semibold text-zinc-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span className="hidden md:inline text-zinc-400">Online</span>
            <span className="text-white font-bold">{onlineCount}</span>
          </div>

          <button
            onClick={() => onToggleDrawer("filters")}
            className={`px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition ${
              activeDrawer === "filters"
                ? "bg-indigo-500/20 border border-indigo-400/50 text-white"
                : "bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] text-zinc-300"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
            <span>Filters</span>
          </button>

          <button
            onClick={() => onToggleDrawer("friends")}
            className={`px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition ${
              activeDrawer === "friends"
                ? "bg-emerald-500/20 border border-emerald-400/50 text-white"
                : "bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] text-zinc-300"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Friends</span>
            {profile?.friends?.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-400 text-[10px] font-extrabold text-zinc-950">
                {profile.friends.length}
              </span>
            )}
          </button>

          <button
            onClick={() => onToggleDrawer("history")}
            className={`px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition ${
              activeDrawer === "history"
                ? "bg-cyan-500/20 border border-cyan-400/50 text-white"
                : "bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] text-zinc-300"
            }`}
            title="Last 10 Calls"
          >
            <History className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-white/[0.1] text-[10px] font-bold text-zinc-200">
                {historyCount}
              </span>
            )}
          </button>
        </div>

        {/* Right (Desktop md+): Profile Button + Log In + Upgrade */}
        <div className="hidden md:flex items-center gap-2.5">
          <button
            onClick={onOpenProfile}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold text-zinc-100 transition"
          >
            {profile?.isPremium ? (
              <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            ) : (
              <User className="w-3.5 h-3.5 text-indigo-400" />
            )}
            <span>Profile</span>
          </button>

          {!profile?.isAccount && (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] text-xs font-semibold text-zinc-300 hover:text-white transition"
            >
              <LogIn className="w-3.5 h-3.5 text-indigo-400" />
              <span>Log In</span>
            </button>
          )}

          <button
            onClick={onOpenUpgrade}
            className={`px-3.5 py-1.5 rounded-full font-bold text-[11px] tracking-wide uppercase flex items-center gap-1 transition ${
              profile?.isPremium
                ? "bg-amber-400/15 text-amber-300 border border-amber-400/40"
                : "bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 shadow-[0_0_20px_rgba(251,191,36,0.25)] hover:brightness-110"
            }`}
          >
            <Crown className="w-3 h-3 fill-current" />
            <span>{profile?.isPremium ? "PRO" : "UPGRADE"}</span>
          </button>
        </div>

        {/* Right (Small Screens < md): Compact Dropdown Menu */}
        <div ref={menuRef} className="relative md:hidden">
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold text-zinc-100"
          >
            {profile?.isPremium ? (
              <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            ) : (
              <User className="w-3.5 h-3.5 text-indigo-400" />
            )}
            <span>Menu</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#111521] border border-white/[0.1] shadow-2xl py-1.5 z-50 overflow-hidden">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onOpenProfile();
                }}
                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] flex items-center gap-2.5"
              >
                <User className="w-4 h-4 text-indigo-400" />
                <span>Profile</span>
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  onOpenUpgrade();
                }}
                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-amber-300 hover:bg-white/[0.06] flex items-center gap-2.5"
              >
                <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>{profile?.isPremium ? "Pro Plan Active" : "Upgrade to Pro"}</span>
              </button>

              <div className="my-1 border-t border-white/[0.07]" />

              {!profile?.isAccount ? (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-emerald-300 hover:bg-white/[0.06] flex items-center gap-2.5"
                >
                  <LogIn className="w-4 h-4 text-emerald-400" />
                  <span>Log In / Sign Up</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-rose-300 hover:bg-white/[0.06] flex items-center gap-2.5"
                >
                  <LogOut className="w-4 h-4 text-rose-400" />
                  <span>Log Out</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {usernameError && (
        <div className="bg-rose-500/20 border-b border-rose-500/30 text-rose-200 text-xs text-center py-1 px-2">
          {usernameError}
        </div>
      )}
    </header>
  );
}