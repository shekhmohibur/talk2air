"use client";

import { useEffect, useState } from "react";
import { Phone, PhoneOff, Mic, MicOff, UserPlus, ShieldBan, Crown, Volume2, Globe, AlertCircle, SkipForward } from "lucide-react";

export default function VoiceStage({
  callState,
  partner,
  countryMap,
  voiceStatus,
  partnerMuted = false,
  audioLevel,
  callSeconds,
  reconnectSeconds = 0,
  isMuted,
  onToggleMute,
  onStartOrNext,
  onStop,
  friendSent,
  onAddFriend,
  onOpenBlock,
  autoCall,
  onToggleAutoCall,
  detectedCountry,
  isAlreadyFriend,
}) {
  const [confirmEnd, setConfirmEnd] = useState(false);

  // Reset "Sure?" state if call ends or after 3.5 seconds of no click
  useEffect(() => {
    if (callState !== "connected") {
      setConfirmEnd(false);
      return;
    }
    if (!confirmEnd) return;
    const timer = setTimeout(() => setConfirmEnd(false), 3500);
    return () => clearTimeout(timer);
  }, [callState, confirmEnd]);

  const handleConfirmEndClick = () => {
    setConfirmEnd(false);
    if (autoCall) {
      // Auto Call is checked -> immediately look for the next person
      onStartOrNext();
    } else {
      // Auto Call is unchecked -> stop and return to idle
      onStop();
    }
  };

  const formatDuration = (secs) => {
    const mins = Math.floor(secs / 60).toString().padStart(2, "0");
    const rem = (secs % 60).toString().padStart(2, "0");
    return `${mins}:${rem}`;
  };

  const partnerCountry = partner ? countryMap.get(partner.country) : null;

  return (
    <div className="flex flex-col items-center text-center space-y-6">
      {/* Ambient Radial Glow + Voice Orb */}
      <div className="relative flex items-center justify-center py-2">
        <div
          className={`absolute w-64 h-64 rounded-full blur-3xl transition-opacity duration-500 pointer-events-none ${
            callState === "connected"
              ? reconnectSeconds > 0
                ? "bg-amber-500/20 opacity-100"
                : partnerMuted
                ? "bg-rose-500/25 opacity-100"
                : "bg-emerald-500/20 opacity-100"
              : callState === "searching"
              ? "bg-indigo-500/25 opacity-100"
              : "bg-indigo-500/10 opacity-80"
          }`}
        />

        <div
          style={{
            transform:
              callState === "connected" && reconnectSeconds === 0 && !partnerMuted
                ? `scale(${1 + audioLevel / 260})`
                : "scale(1)",
          }}
          className={`relative w-44 h-44 sm:w-52 sm:h-52 rounded-full flex flex-col items-center justify-center transition-all duration-200 ${
            callState === "connected"
              ? reconnectSeconds > 0
                ? "bg-gradient-to-b from-[#2b2112] to-[#14110d] border-2 border-amber-400/60 shadow-[0_0_50px_rgba(245,158,11,0.25)] animate-pulse"
                : partnerMuted
                ? "bg-gradient-to-b from-[#2c1219] to-[#140b0e] border-2 border-rose-500/75 shadow-[0_0_50px_rgba(244,63,94,0.3)]"
                : "bg-gradient-to-b from-[#132a27] to-[#0c131d] border-2 border-emerald-400/60 shadow-[0_0_50px_rgba(16,185,129,0.25)]"
              : callState === "searching"
              ? "bg-gradient-to-b from-[#191d3a] to-[#0d101d] border-2 border-indigo-400/60 shadow-[0_0_50px_rgba(99,102,241,0.25)] animate-pulse"
              : "bg-gradient-to-b from-[#161b2e] to-[#0c0f1a] border border-white/[0.1] shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-2.5 transition-colors ${
              callState === "connected"
                ? reconnectSeconds > 0
                  ? "bg-amber-400/15 text-amber-300"
                  : partnerMuted
                  ? "bg-rose-500/20 text-rose-400"
                  : "bg-emerald-400/15 text-emerald-300"
                : callState === "searching"
                ? "bg-indigo-400/15 text-indigo-300 animate-bounce"
                : "bg-white/[0.04] text-indigo-400"
            }`}
          >
            {callState === "connected" && partnerMuted && reconnectSeconds === 0 ? (
              <MicOff className="w-7 h-7" />
            ) : (
              <Volume2 className="w-7 h-7" />
            )}
          </div>

          <span className="font-extrabold tracking-[0.2em] text-base text-white">Talk2Air</span>

          {callState === "connected" && partner ? (
            <span
              className={`mt-1.5 text-xs font-mono px-2.5 py-0.5 rounded-full border ${
                reconnectSeconds > 0
                  ? "text-amber-300 bg-amber-500/10 border-amber-500/20"
                  : partnerMuted
                  ? "text-rose-300 bg-rose-500/15 border-rose-500/30"
                  : "text-emerald-300 bg-emerald-500/10 border-emerald-500/20"
              }`}
            >
              {reconnectSeconds > 0
                ? `00:${String(reconnectSeconds).padStart(2, "0")}`
                : partnerMuted
                ? "Partner Muted"
                : formatDuration(callSeconds)}
            </span>
          ) : (
            <span className="mt-1 text-[11px] text-zinc-500">1-on-1 P2P Audio</span>
          )}
        </div>
      </div>

      {/* Partner Status */}
      {callState === "connected" && partner ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-2">
            <span className="font-bold text-lg text-white">{partner.username}</span>
            {partner.isPremium ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                <Crown className="w-3 h-3 fill-amber-300" /> PRO
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/[0.06] text-zinc-400 font-semibold">
                FREE
              </span>
            )}
          </div>

          <p className="text-xs text-zinc-400 flex items-center justify-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-cyan-400" />
            <span>{partnerCountry?.name || partner.country}</span>
            <span>•</span>
            <span
              className={
                reconnectSeconds > 0
                  ? "text-amber-300 font-medium"
                  : partnerMuted
                  ? "text-rose-400 font-medium"
                  : "text-emerald-400 font-medium"
              }
            >
              {reconnectSeconds > 0
                ? "Partner offline"
                : partnerMuted
                ? "Partner mic muted"
                : voiceStatus}
            </span>
          </p>

          {reconnectSeconds > 0 && (
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                <span>Reconnecting in {reconnectSeconds}s</span>
              </div>
              <button
                onClick={onStartOrNext}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-zinc-200 text-xs font-semibold transition"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Skip Now</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-zinc-400">
          {callState === "searching" ? (
            <span className="text-indigo-300 font-medium">Searching for a live speaker...</span>
          ) : (
            <>
              Tap <span className="text-emerald-400 font-semibold">Call</span> to start a 1-on-1 voice & text session
            </>
          )}
        </p>
      )}

      {/* 4 Round Action Buttons */}
      <div className="flex items-center justify-center gap-5 sm:gap-6">
        {/* 1. Primary Call / Stop / End Call / Sure? Button */}
        {callState === "idle" && (
          <button onClick={onStartOrNext} className="flex flex-col items-center gap-2 group">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-zinc-950 flex items-center justify-center shadow-[0_0_25px_rgba(16,185,129,0.4)] group-hover:scale-105 transition">
              <Phone className="w-6 h-6 fill-zinc-950" />
            </div>
            <span className="text-xs font-semibold text-zinc-200">Call</span>
          </button>
        )}

        {callState === "searching" && (
          <button onClick={onStop} className="flex flex-col items-center gap-2 group">
            <div className="w-14 h-14 rounded-full bg-rose-500 hover:bg-rose-400 text-white flex items-center justify-center shadow-[0_0_25px_rgba(244,63,94,0.4)] group-hover:scale-105 transition">
              <PhoneOff className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-rose-300">Stop</span>
          </button>
        )}

        {callState === "connected" && !confirmEnd && (
          <button onClick={() => setConfirmEnd(true)} className="flex flex-col items-center gap-2 group">
            <div className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-[0_0_25px_rgba(225,29,72,0.4)] group-hover:scale-105 transition">
              <PhoneOff className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-rose-300">End Call</span>
          </button>
        )}

        {callState === "connected" && confirmEnd && (
          <button onClick={handleConfirmEndClick} className="flex flex-col items-center gap-2 group">
            <div className="w-14 h-14 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 flex items-center justify-center shadow-[0_0_25px_rgba(245,158,11,0.5)] animate-pulse transition">
              <AlertCircle className="w-6 h-6" />
            </div>
            <span className="text-xs font-extrabold text-amber-300">Sure?</span>
          </button>
        )}

        {/* 2. Mute */}
        <button
          onClick={onToggleMute}
          disabled={callState !== "connected"}
          className="flex flex-col items-center gap-2 disabled:opacity-35 group"
        >
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center border transition ${
              isMuted
                ? "bg-rose-500/20 border-rose-500/60 text-rose-300"
                : "bg-white/[0.04] border-white/[0.09] text-zinc-200 group-hover:bg-white/[0.08]"
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </div>
          <span className="text-xs font-medium text-zinc-400">{isMuted ? "Unmute" : "Mute"}</span>
        </button>

        {/* 3. Add Friend (Hidden when already friends) */}
        {!isAlreadyFriend && (
          <button
            onClick={onAddFriend}
            disabled={callState !== "connected" || friendSent}
            className="flex flex-col items-center gap-2 disabled:opacity-35 group"
          >
            <div className="w-14 h-14 rounded-full bg-white/[0.04] border border-white/[0.09] text-emerald-300 group-hover:bg-white/[0.08] flex items-center justify-center transition">
              <UserPlus className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-zinc-400">{friendSent ? "Sent" : "Add Friend"}</span>
          </button>
        )}

        {/* 4. Block */}
        <button
          onClick={onOpenBlock}
          disabled={callState !== "connected"}
          className="flex flex-col items-center gap-2 disabled:opacity-35 group"
        >
          <div className="w-14 h-14 rounded-full bg-white/[0.04] border border-white/[0.09] text-rose-400 group-hover:bg-white/[0.08] flex items-center justify-center transition">
            <ShieldBan className="w-5 h-5" />
          </div>
          <span className="text-xs font-medium text-zinc-400">Block</span>
        </button>
      </div>

      {/* Auto-Call Toggle & IP-Detected Region */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-400">
        <label className="flex items-center gap-2 cursor-pointer select-none hover:text-zinc-200">
          <input
            type="checkbox"
            checked={autoCall}
            onChange={(e) => onToggleAutoCall(e.target.checked)}
            className="w-4 h-4 rounded accent-emerald-400"
          />
          <span>Enable Auto Call</span>
        </label>

        {detectedCountry && (
          <>
            <span className="text-zinc-700">•</span>
            <span className="text-zinc-400">
              Location: <strong className="text-zinc-200">{countryMap.get(detectedCountry)?.name || detectedCountry}</strong>
            </span>
          </>
        )}
      </div>

      {/* Clean Guidelines Card */}
      <div className="w-full max-w-md text-left p-4 rounded-2xl bg-white/[0.025] border border-white/[0.06] space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">Community Guidelines</h3>
        <ul className="text-xs text-zinc-400 space-y-1 list-disc pl-4">
          <li>Must be 18+ to start a voice or text session</li>
          <li>Be respectful and never share private personal info</li>
          <li>Use instant Block or End Call if anyone breaks rules</li>
        </ul>
      </div>
    </div>
  );
}