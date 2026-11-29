"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Crown, MessageSquare, X, ImagePlus, Loader2 } from "lucide-react";

export default function ChatBox({
  callState,
  partner,
  partnerTyping,
  onTyping,
  messages,
  onSendMessage,
  onSendImage,
  isPremium = false,
  freePicsUsed = 0,
  onOpenUpgrade,
}) {
  const [input, setInput] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [picNotice, setPicNotice] = useState(null);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  const fileInputRef = useRef(null);
  const prevLenRef = useRef(messages.length);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);
  const desktopEndRef = useRef(null);
  const mobileEndRef = useRef(null);

  useEffect(() => {
    if (messages.length > prevLenRef.current) {
      const added = messages.slice(prevLenRef.current);
      const newIncoming = added.filter((m) => !m.isMe && !m.system).length;
      if (newIncoming > 0 && !mobileOpen) {
        setUnreadCount((c) => c + newIncoming);
      }
    }
    if (messages.length === 0) {
      setUnreadCount(0);
    }
    prevLenRef.current = messages.length;
  }, [messages, mobileOpen]);

  useEffect(() => {
    if (callState !== "connected") {
      setPicNotice(null);
      setLightboxUrl(null);
    }
  }, [callState]);

  const openMobileChat = () => {
    setMobileOpen(true);
    setUnreadCount(0);
  };

  useEffect(() => {
    desktopEndRef.current?.scrollIntoView({ behavior: "smooth" });
    if (mobileOpen) {
      mobileEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, partnerTyping, mobileOpen]);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setInput(val);

    if (callState !== "connected" || !onTyping) return;

    if (val.trim().length > 0) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        onTyping(true);
      }
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        isTypingRef.current = false;
        onTyping(false);
      }, 2000);
    } else if (isTypingRef.current) {
      isTypingRef.current = false;
      clearTimeout(typingTimeoutRef.current);
      onTyping(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || callState !== "connected") return;
    clearTimeout(typingTimeoutRef.current);
    if (isTypingRef.current && onTyping) {
      isTypingRef.current = false;
      onTyping(false);
    }
    onSendMessage(input);
    setInput("");
  };

  const handlePickImage = () => {
    if (callState !== "connected" || uploading) return;
    if (!isPremium && freePicsUsed >= 1) {
      setPicNotice({
        text: "Free users can send 1 photo per session. Upgrade to Pro for unlimited permanent storage!",
        showUpgrade: true,
      });
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onSendImage) return;

    setPicNotice(null);
    setUploading(true);
    try {
      const res = await onSendImage(file);
      if (res?.error) {
        setPicNotice({
          text: res.error,
          showUpgrade: Boolean(res.limitReached),
        });
      }
    } catch {
      setPicNotice({ text: "Could not upload image. Please try again.", showUpgrade: false });
    } finally {
      setUploading(false);
    }
  };

  const latestPartnerMsg = [...messages].reverse().find((m) => !m.isMe && !m.system);
  const freeLimitReached = !isPremium && freePicsUsed >= 1;

  const renderChatContent = (endRef, isMobileModal = false) => (
    <div
      className={`flex flex-col bg-[#111521]/95 border border-white/[0.08] shadow-2xl overflow-hidden ${
        isMobileModal ? "h-[82vh] w-full max-w-md rounded-3xl" : "h-[480px] sm:h-[520px] rounded-3xl"
      }`}
    >
      {/* Modal Header (Small Screens) */}
      {isMobileModal && (
        <div className="px-4 py-3 bg-[#0D1017] border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-400" />
            <span className="font-bold text-sm text-white">Live Session Chat</span>
            {partnerTyping && (
              <span className="text-[11px] text-emerald-400 animate-pulse">typing...</span>
            )}
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Photo Quota / Error Banner */}
      {picNotice && (
        <div className="px-4 py-2.5 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between gap-2 text-xs text-amber-200">
          <span>{picNotice.text}</span>
          <div className="flex items-center gap-2 shrink-0">
            {picNotice.showUpgrade && onOpenUpgrade && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenUpgrade();
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-400 text-zinc-950 font-bold text-[11px] flex items-center gap-1"
              >
                <Crown className="w-3 h-3" /> Go Pro
              </button>
            )}
            <button
              type="button"
              onClick={() => setPicNotice(null)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-3 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:20px_20px]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-zinc-400 space-y-2 px-6">
            <MessageSquare className="w-10 h-10 text-indigo-400/50" />
            <p className="text-sm font-medium text-zinc-200">Live Text + Voice</p>
            <p className="text-xs leading-relaxed">
              Send messages or share photos during your 1-on-1 voice call.{" "}
              {isPremium
                ? "Pro active: unlimited permanent photo sharing."
                : "Free plan: 1 temporary photo per session (auto-deleted when call ends)."}
            </p>
          </div>
        ) : (
          messages.map((m) =>
            m.system ? (
              <div key={m.id} className="text-center my-2">
                <span className="inline-block text-xs px-3 py-1 rounded-full bg-white/[0.05] border border-white/[0.07] text-zinc-300">
                  {m.text}
                </span>
              </div>
            ) : (
              <div key={m.id} className={`flex flex-col ${m.isMe ? "items-end" : "items-start"}`}>
                <div className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1 px-1">
                  <span>{m.sender}</span>
                  {m.isPremium && <Crown className="w-3 h-3 text-amber-400 fill-amber-400" />}
                </div>

                {m.imageUrl ? (
                  <div
                    className={`max-w-[78%] sm:max-w-[65%] p-1.5 rounded-2xl shadow border ${
                      m.isMe
                        ? "bg-indigo-600/30 border-indigo-500/40 rounded-br-sm"
                        : "bg-[#1A2033] border-white/[0.1] rounded-bl-sm"
                    }`}
                  >
                    <img
                      src={m.imageUrl}
                      alt="Shared in chat"
                      onClick={() => setLightboxUrl(m.imageUrl)}
                      className="rounded-xl max-h-56 w-auto object-cover cursor-zoom-in"
                    />
                    <div className="flex items-center justify-between gap-2 px-1.5 pt-1 text-[10px] text-zinc-400">
                      <span>{m.isEphemeral ? "Deletes when session ends" : "Saved • Pro"}</span>
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(m.imageUrl)}
                        className="text-indigo-300 hover:underline"
                      >
                        View
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`max-w-[82%] px-4 py-2 rounded-2xl text-sm shadow break-words ${
                      m.isMe
                        ? "bg-indigo-600 text-white rounded-br-sm"
                        : "bg-[#1A2033] text-zinc-100 border border-white/[0.08] rounded-bl-sm"
                    }`}
                  >
                    {m.text}
                  </div>
                )}
              </div>
            )
          )
        )}

        {/* Animated Typing Indicator Bubble */}
        {partnerTyping && callState === "connected" && (
          <div className="flex flex-col items-start">
            <span className="text-[11px] text-zinc-400 mb-1 px-1">
              {partner?.username || "Partner"} is typing
            </span>
            <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-[#1A2033] border border-white/[0.08] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" />
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-3.5 bg-[#0D1017] border-t border-white/[0.08] flex items-center gap-2"
      >
        <button
          type="button"
          disabled={callState !== "connected" || uploading}
          onClick={handlePickImage}
          title={
            isPremium
              ? "Share photo (Pro: Unlimited)"
              : freeLimitReached
              ? "Free limit reached (1/1) — Upgrade to Pro"
              : "Share 1 temporary photo (Free)"
          }
          className={`h-10 px-3 rounded-full border flex items-center gap-1.5 text-xs font-bold shrink-0 transition disabled:opacity-40 ${
            freeLimitReached
              ? "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
              : "bg-[#161B29] hover:bg-[#1E2538] border-white/[0.08] text-zinc-200"
          }`}
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          ) : (
            <ImagePlus className="w-4 h-4 text-indigo-400" />
          )}
          <span className="text-[10px]">{isPremium ? "∞" : `${freePicsUsed}/1`}</span>
        </button>

        <input
          type="text"
          disabled={callState !== "connected"}
          value={input}
          onChange={handleInputChange}
          placeholder={callState === "connected" ? "Type a message..." : "Start a call to send messages..."}
          className="flex-1 min-w-0 bg-[#161B29] border border-white/[0.08] rounded-full px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 disabled:opacity-45"
        />

        <button
          type="submit"
          disabled={callState !== "connected" || !input.trim()}
          className="w-10 h-10 rounded-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white flex items-center justify-center shrink-0 shadow-md transition"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Desktop Panel */}
      <div className="hidden lg:block">{renderChatContent(desktopEndRef, false)}</div>

      {/* Mobile Floating Trigger + Typing / Unread Pill */}
      <div className="lg:hidden fixed bottom-5 right-5 z-40 flex items-center gap-2.5">
        {!mobileOpen && partnerTyping && callState === "connected" ? (
          <button
            onClick={openMobileChat}
            className="px-3.5 py-2 rounded-2xl rounded-br-sm bg-[#111521]/95 border border-indigo-500/60 text-xs text-indigo-300 font-medium shadow-xl flex items-center gap-1.5"
          >
            <span>{partner?.username || "Partner"} typing</span>
            <span className="flex gap-0.5">
              <span className="w-1 h-1 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1 h-1 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1 h-1 rounded-full bg-indigo-400 animate-bounce" />
            </span>
          </button>
        ) : (
          unreadCount > 0 &&
          latestPartnerMsg &&
          !mobileOpen && (
            <button
              onClick={openMobileChat}
              className="max-w-[200px] px-3.5 py-2 rounded-2xl rounded-br-sm bg-[#111521]/95 border border-indigo-500/60 text-left shadow-xl"
            >
              <p className="text-[10px] font-bold text-indigo-300 truncate">{latestPartnerMsg.sender}</p>
              <p className="text-xs text-white truncate">
                {latestPartnerMsg.imageUrl ? "📷 Sent a photo" : latestPartnerMsg.text}
              </p>
            </button>
          )
        )}

        <button
          onClick={openMobileChat}
          aria-label="Open text chat"
          className={`relative w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-transform active:scale-95 ${
            unreadCount > 0
              ? "bg-gradient-to-tr from-indigo-600 to-emerald-500 text-white ring-4 ring-emerald-400/40"
              : "bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/40"
          }`}
        >
          <MessageSquare className="w-6 h-6" />

          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-extrabold flex items-center justify-center border-2 border-[#090B10] animate-bounce">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Mobile Chat Modal */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="lg:hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
            {renderChatContent(mobileEndRef, true)}
          </div>
        </div>
      )}

      {/* Lightbox Fullscreen Preview */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}
    </>
  );
}