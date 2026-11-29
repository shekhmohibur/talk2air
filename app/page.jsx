"use client";

import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { FALLBACK_COUNTRIES, detectUserCountry, fetchAllCountries } from "@/lib/constants";
import { useVoiceSession } from "@/hooks/useVoiceSession";
import TopNavbar from "@/components/TopNavbar";
import VoiceStage from "@/components/VoiceStage";
import ChatBox from "@/components/ChatBox";
import FilterDrawer from "@/components/FilterDrawer";
import {
  AuthModal,
  BlockConfirmModal,
  FriendsModal,
  UpgradeModal,
  ProfileModal,
  HistoryModal,
  IncomingRecallModal,
} from "@/components/Modals";

export default function HomePage() {
  const [countries, setCountries] = useState(FALLBACK_COUNTRIES);
  const [detectedCountry, setDetectedCountry] = useState(null);

  const [activeDrawer, setActiveDrawer] = useState(null); // "filters" | "friends" | "history" | null
  const [authOpen, setAuthOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);

  const countryMap = useMemo(() => {
    const map = new Map();
    countries.forEach((c) => map.set(c.code, c));
    return map;
  }, [countries]);

  const session = useVoiceSession(countryMap);

  useEffect(() => {
    if (session.callState === "connected") {
      setActiveDrawer((prev) => (prev === "history" || prev === "friends" ? null : prev));
    }
  }, [session.callState]);
  

  useEffect(() => {
    let active = true;
    (async () => {
      const [all, autoCode] = await Promise.all([fetchAllCountries(), detectUserCountry()]);
      if (!active) return;
      setCountries(all);
      setDetectedCountry(autoCode);

      const hasCached = Boolean(localStorage.getItem("Talk2Air_detected_country"));
      if (hasCached || autoCode !== "US") {
        session.updateProfile({ country: autoCode });
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let unsubSnapshot = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (user?.email) {
        const userRef = doc(db, "users", user.uid);
        const snap = await getDoc(userRef);

        if (!snap.exists()) {
          await setDoc(userRef, {
            email: user.email.toLowerCase(),
            isPremium: false,
            planType: "free",
            createdAt: new Date().toISOString(),
          });
        }

        unsubSnapshot = onSnapshot(userRef, (docSnap) => {
          const data = docSnap.data() || {};
          const isPro = Boolean(data.isPremium);
          const expired =
            isPro && data.planType === "monthly" && data.expiresAt
              ? new Date(data.expiresAt) < new Date()
              : false;

          session.updateProfile({
            email: user.email.toLowerCase(),
            isAccount: true,
            userId: `fb_${user.uid}`,
            isPremium: isPro && !expired,
            planType: expired ? "free" : data.planType || "free",
          });
        });
      }
    });

    return () => {
      if (unsubSnapshot) unsubSnapshot();
      unsubAuth();
    };
  }, []);

  const isFriendMatch = (friendEntry, targetUser) => {
    if (!targetUser) return false;
    if (typeof friendEntry === "object") {
      return Boolean(
        (targetUser.userId && friendEntry.userId === targetUser.userId) ||
          (targetUser.username && friendEntry.username?.toLowerCase() === targetUser.username.toLowerCase())
      );
    }
    return Boolean(targetUser.username && friendEntry.toLowerCase() === targetUser.username.toLowerCase());
  };

  const isAlreadyFriend = Boolean(
    session.partner &&
      (session.profile?.friends || []).some((f) => isFriendMatch(f, session.partner))
  );

  const toggleDrawer = (name) => {
    setActiveDrawer((prev) => (prev === name ? null : name));
  };

  const handleLogout = async () => {
    await signOut(auth);
    localStorage.removeItem("Talk2Air_profile");
    session.updateProfile({
      email: null,
      isAccount: false,
      isPremium: false,
      planType: "free",
    });
  };

  return (
    <div className="min-h-screen w-full pt-14 flex flex-col bg-[#090B10] text-zinc-100">
      <audio ref={session.remoteAudioRef} autoPlay playsInline />

      {session.incomingFriendReq && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md bg-[#111521] border border-emerald-500/50 rounded-2xl px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
          <div className="text-xs text-zinc-200">
            <strong className="text-emerald-300">{session.incomingFriendReq.username}</strong> wants to add you as a friend!
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={session.acceptFriendRequest}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs"
            >
              Accept
            </button>
            <button
              onClick={() => session.setIncomingFriendReq(null)}
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-zinc-300 text-xs"
            >
              Ignore
            </button>
          </div>
        </div>
      )}

      <TopNavbar
        onlineCount={session.onlineCount}
        profile={session.profile}
        usernameError={session.usernameError}
        historyCount={session.callHistory.length}
        activeDrawer={activeDrawer}
        onToggleDrawer={toggleDrawer}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenUpgrade={() => setUpgradeOpen(true)}
        onLogout={handleLogout}
      />

      <FilterDrawer
        open={activeDrawer === "filters"}
        onClose={() => setActiveDrawer(null)}
        profile={session.profile}
        countries={countries}
        countryMap={countryMap}
        onUpdateProfile={session.updateProfile}
        onOpenUpgrade={() => setUpgradeOpen(true)}
      />

      <main className="max-w-6xl w-full mx-auto px-3 sm:px-4 pt-6 pb-20 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center flex-1">
        <div className="lg:col-span-5">
          <VoiceStage
            callState={session.callState}
            partner={session.partner}
            countryMap={countryMap}
            voiceStatus={session.voiceStatus}
            audioLevel={session.audioLevel}
            callSeconds={session.callSeconds}
            isMuted={session.isMuted}
            onToggleMute={session.toggleMute}
            onStartOrNext={session.startOrNextCall}
            onStop={session.stopCall}
            friendSent={session.friendSent}
            onAddFriend={session.sendFriendRequest}
            onOpenBlock={() => setBlockModalOpen(true)}
            autoCall={session.autoCall}
            onToggleAutoCall={session.setAutoCall}
            detectedCountry={detectedCountry}
            isAlreadyFriend={isAlreadyFriend}
            reconnectSeconds={session.reconnectSeconds}
            partnerMuted={session.partnerMuted}
          />
        </div>

        <div className="lg:col-span-7">
          <ChatBox
            callState={session.callState}
            partner={session.partner}
            partnerTyping={session.partnerTyping}
            onTyping={session.sendTyping}
            messages={session.messages}
            onSendMessage={session.sendMessage}
            onSendImage={session.sendImage}
            isPremium={Boolean(session.profile?.isPremium)}
            freePicsUsed={session.freePicsUsed}
            onOpenUpgrade={() => setUpgradeOpen(true)}
          />
        </div>
      </main>

      {/* Compact Crawlable Overview & FAQ */}
      <section className="max-w-6xl w-full mx-auto px-3 sm:px-4 pt-6 pb-10 space-y-6 border-t border-white/[0.08]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-[#111521]/70 border border-white/[0.07] space-y-1">
            <h2 className="text-xs font-bold text-white">1-on-1 Browser Voice & Chat</h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Practice spoken languages and connect globally via instant peer-to-peer WebRTC audio with no downloads.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#111521]/70 border border-white/[0.07] space-y-1">
            <h2 className="text-xs font-bold text-white">Private & Unrecorded Calls</h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Audio streams directly between browsers and is never recorded or saved on our servers.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#111521]/70 border border-white/[0.07] space-y-1">
            <h2 className="text-xs font-bold text-white">18+ Safety & Instant Block</h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Use instant Mute, Skip, or Block controls at any time to stay in full control of your conversations.
            </p>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 pt-4 text-xs text-zinc-400 border-t border-white/[0.08]">
          <span>© 2026 Talk2Air — 1-on-1 P2P Voice & Live Text Chat</span>
          <nav className="flex flex-wrap gap-5">
            <a href="/about" className="hover:text-white">About</a>
            <a href="/contact" className="hover:text-white">Contact</a>
            <a href="/privacy" className="hover:text-white">Privacy Policy</a>
            <a href="/terms" className="hover:text-white">Terms of Service</a>
            <a href="/safety" className="hover:text-white">Safety Guidelines</a>
          </nav>
        </footer>
      </section>

      <FriendsModal
        open={activeDrawer === "friends"}
        onClose={() => setActiveDrawer(null)}
        friends={session.profile?.friends}
        notice={session.historyNotice}
        onCallFriend={session.recallUser}
        onUnfriend={session.unfriendUser}
      />

      <HistoryModal
        open={activeDrawer === "history"}
        onClose={() => setActiveDrawer(null)}
        history={session.callHistory}
        friends={session.profile?.friends}
        countryMap={countryMap}
        notice={session.historyNotice}
        onSendFriend={session.sendFriendRequestByUsername}
        onRecall={session.recallUser}
        onClear={session.clearHistory}
      />

      <IncomingRecallModal
        caller={session.incomingRecall}
        onAccept={session.acceptRecall}
        onDecline={() => session.setIncomingRecall(null)}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={session.profile}
        detectedCountry={detectedCountry}
        countryMap={countryMap}
        onUpdateProfile={session.updateProfile}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenUpgrade={() => setUpgradeOpen(true)}
        onLogout={handleLogout}
        onDeleteAllImages={session.deleteAllMyImages}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onLoginSuccess={({ email, userId }) =>
          session.updateProfile({ email, isAccount: true, userId })
        }
      />

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        profile={session.profile}
        detectedCountry={detectedCountry}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <BlockConfirmModal
        partner={blockModalOpen ? session.partner : null}
        onCancel={() => setBlockModalOpen(false)}
        onConfirm={() => {
          session.blockPartner();
          setBlockModalOpen(false);
        }}
      />
    </div>
  );
}