"use client";

import { useState } from "react";
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";
import {
  X,
  Users,
  ShieldBan,
  Crown,
  Check,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sparkles,
  ShieldCheck,
  MessageCircle,
  Copy,
  User,
  Globe,
  Edit3,
  LogOut,
  LogIn,
  History,
  PhoneCall,
  UserPlus,
  Trash2,
  Clock,
  UserMinus,
} from "lucide-react";

const WHATSAPP_NUMBER = "8801849314613";

export function FriendsModal({
  open,
  onClose,
  friends = [],
  notice,
  onCallFriend,
  onUnfriend,
}) {
  const [confirmKey, setConfirmKey] = useState(null);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#111521] border border-white/[0.1] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" /> Saved Friends ({friends.length})
            </h3>
            <p className="text-[11px] text-zinc-400">Call online friends directly or manage your list</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {notice && (
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border ${
              notice.type === "error"
                ? "bg-rose-500/15 border-rose-500/30 text-rose-200"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {friends.length === 0 ? (
            <p className="text-sm text-zinc-400 py-8 text-center">
              No friends saved yet. Tap &ldquo;Add Friend&rdquo; during a call or from your call history!
            </p>
          ) : (
            friends.map((friend, idx) => {
              const displayName = typeof friend === "object" ? friend.username : friend;
              const friendKey = typeof friend === "object" ? friend.userId || friend.username : friend;

              return (
                <div
                  key={friendKey || idx}
                  className="px-3.5 py-3 rounded-2xl bg-[#090B10] border border-white/[0.07] flex items-center justify-between gap-2.5"
                >
                  <span className="text-sm font-bold text-zinc-100 truncate">{displayName}</span>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onCallFriend(friend)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Call</span>
                    </button>

                    {confirmKey === friendKey ? (
                      <button
                        onClick={() => {
                          onUnfriend(friend);
                          setConfirmKey(null);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
                      >
                        Sure?
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirmKey(friendKey)}
                        title="Unfriend"
                        className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/20 border border-white/[0.08] text-zinc-400 hover:text-rose-300 text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>Unfriend</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function HistoryModal({
  open,
  onClose,
  history = [],
  friends = [],
  countryMap,
  notice,
  onSendFriend,
  onRecall,
  onClear,
}) {
  if (!open) return null;

  const formatSecs = (s) => {
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#111521] border border-white/[0.1] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl max-h-[88vh] flex flex-col"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="font-bold text-base text-white">Recent Calls (Last 10)</h3>
              <p className="text-[11px] text-zinc-400">Recall online speakers or add them as friends</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {history.length > 0 && (
              <button
                onClick={onClear}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-white/[0.06]"
                title="Clear history"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {notice && (
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border ${
              notice.type === "error"
                ? "bg-rose-500/15 border-rose-500/30 text-rose-200"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {history.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <History className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-xs text-zinc-400">
                No recent calls yet. Start a voice session to build your history.
              </p>
            </div>
          ) : (
            history.map((item) => {
              const isFriend = friends.includes(item.username);
              const countryName = countryMap?.get(item.country)?.name || item.country;
              return (
                <div
                  key={item.id}
                  className="bg-[#090B10] border border-white/[0.07] rounded-2xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-white truncate">{item.username}</span>
                      {item.isPremium && <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1 truncate">
                        <Globe className="w-3 h-3 text-cyan-400 shrink-0" />
                        {countryName}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3" />
                        {formatSecs(item.duration)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isFriend ? (
                      <button
                        onClick={() => onSendFriend(item.username)}
                        title="Send Friend Request"
                        className="p-2 rounded-xl bg-white/[0.05] hover:bg-indigo-500/20 border border-white/[0.08] text-indigo-300 transition"
                      >
                        <UserPlus className="w-4 h-4" />
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-300">
                        Friend
                      </span>
                    )}

                    <button
                      onClick={() => onRecall(item.username)}
                      title="Recall User"
                      className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Recall</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function IncomingRecallModal({ caller, onAccept, onDecline }) {
  if (!caller) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#111521] border border-emerald-500/40 rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
        <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center mx-auto animate-bounce">
          <PhoneCall className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-bold text-lg text-white">{caller.username} is recalling you</h3>
          <p className="text-xs text-zinc-400 mt-1">From your recent call history</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onDecline}
            className="flex-1 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-bold"
          >
            Decline
          </button>
          <button
            onClick={onAccept}
            className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold"
          >
            Answer Call
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfileModal({
  open,
  onClose,
  profile,
  detectedCountry,
  countryMap,
  onUpdateProfile,
  onOpenAuth,
  onOpenUpgrade,
  onLogout,
  onDeleteAllImages,
}) {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [confirmClearPics, setConfirmClearPics] = useState(false);
  const [deletingPics, setDeletingPics] = useState(false);
  const [picDeleteResult, setPicDeleteResult] = useState("");

  if (!open || !profile) return null;

  const startEdit = () => {
    setNameInput(profile.username || "");
    setEditing(true);
  };

  const saveEdit = () => {
    if (nameInput.trim()) {
      onUpdateProfile({ username: nameInput.trim() });
    }
    setEditing(false);
  };

  const handleConfirmDeletePics = async () => {
    if (!onDeleteAllImages) return;
    setDeletingPics(true);
    setPicDeleteResult("");
    try {
      const res = await onDeleteAllImages();
      if (res?.error) {
        setPicDeleteResult(res.error);
      } else {
        setPicDeleteResult(
          res.deletedCount > 0
            ? `Deleted ${res.deletedCount} saved photo${res.deletedCount === 1 ? "" : "s"} from server.`
            : "No saved photos found on server."
        );
      }
      setConfirmClearPics(false);
    } finally {
      setDeletingPics(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#111521] border border-white/[0.1] rounded-3xl max-w-sm w-full p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              {profile.isPremium ? (
                <Crown className="w-5 h-5 text-amber-400 fill-amber-400" />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Your Profile</h3>
              <p className="text-[11px] text-zinc-400">
                {profile.isAccount ? profile.email : "Guest Session (Minimal Mode)"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Editable Display Username */}
        <div className="bg-[#090B10] border border-white/[0.08] rounded-2xl p-3.5 space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Display Username
          </label>
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                className="flex-1 bg-[#111521] border border-indigo-500 rounded-xl px-3 py-1.5 text-sm text-white focus:outline-none"
                autoFocus
              />
              <button
                onClick={saveEdit}
                className="px-3 py-1.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> Save
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">{profile.username}</span>
              <button
                onClick={startEdit}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit
              </button>
            </div>
          )}
        </div>

        {/* IP Region & Membership Status */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-[#090B10] border border-white/[0.08] rounded-2xl p-3">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
              IP Location
            </span>
            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5 truncate">
              <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">
                {countryMap.get(detectedCountry)?.name || detectedCountry || "Detecting..."}
              </span>
            </span>
          </div>

          <div className="bg-[#090B10] border border-white/[0.08] rounded-2xl p-3">
            <span className="block text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
              Membership
            </span>
            {profile.isPremium ? (
              <span className="text-xs font-bold flex items-center gap-1 text-amber-300">
                <Crown className="w-3.5 h-3.5 fill-amber-300" />
                <span>{profile.planType === "monthly" ? "Pro Monthly" : "Pro Permanent"}</span>
              </span>
            ) : (
              <button
                onClick={() => {
                  onClose();
                  onOpenUpgrade();
                }}
                className="text-xs font-bold flex items-center gap-1 text-indigo-400 hover:underline"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Free Plan</span>
              </button>
            )}
          </div>
        </div>

        {/* Pro Photo Storage Management */}
        {profile.isPremium && (
          <div className="p-3.5 rounded-2xl bg-[#090B10] border border-amber-400/20 space-y-2.5">
            <div>
              <h4 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 fill-amber-300" /> Pro Photo Storage
              </h4>
              <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                Permanently delete all chat photos you have sent from server storage.
              </p>
            </div>

            {picDeleteResult && (
              <p className="text-[11px] font-medium text-emerald-300">{picDeleteResult}</p>
            )}

            {confirmClearPics ? (
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={deletingPics}
                  onClick={handleConfirmDeletePics}
                  className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold transition"
                >
                  {deletingPics ? "Deleting..." : "Confirm Delete"}
                </button>
                <button
                  type="button"
                  disabled={deletingPics}
                  onClick={() => setConfirmClearPics(false)}
                  className="py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold transition"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPicDeleteResult("");
                  setConfirmClearPics(true);
                }}
                className="w-full py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete All My Sent Photos</span>
              </button>
            )}
          </div>
        )}

        {/* Account Actions */}
        <div className="pt-1 space-y-2">
          {!profile.isAccount ? (
            <button
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-2 transition"
            >
              <LogIn className="w-4 h-4" />
              <span>Link Gmail / Sign In</span>
            </button>
          ) : (
            <button
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-xs flex items-center justify-center gap-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AuthModal({ open, onClose, onLoginSuccess }) {
  const [mode, setMode] = useState("login");
  const [gmail, setGmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const isValidGmail = (email) =>
    /^[a-z0-9](\.?[a-z0-9]){5,}@gmail\.com$/.test(email.trim().toLowerCase());

  const handleGoogleSignIn = async () => {
    setError("");
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const email = (result.user.email || "").toLowerCase();
      if (!isValidGmail(email)) {
        await auth.signOut();
        throw new Error("Please select a valid @gmail.com Google account.");
      }
      onLoginSuccess({ email, userId: `fb_${result.user.uid}` });
      onClose();
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const email = gmail.trim().toLowerCase();

    if (!isValidGmail(email)) {
      setError("Please enter a valid @gmail.com address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const cred =
        mode === "signup"
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);

      onLoginSuccess({ email, userId: `fb_${cred.user.uid}` });
      onClose();
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#111521] border border-white/[0.1] rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg text-white">
              {mode === "login" ? "Welcome Back" : "Create Account"}
            </h3>
            <p className="text-xs text-zinc-400">No personal info required — Gmail only</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-sm flex items-center justify-center gap-2.5 transition shadow disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-white/[0.08] w-full" />
          <span className="bg-[#111521] px-3 text-[11px] uppercase tracking-wider text-zinc-500">or</span>
          <div className="border-t border-white/[0.08] w-full" />
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#090B10] border border-white/[0.07]">
          <button
            type="button"
            onClick={() => { setMode("login"); setError(""); }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === "login" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => { setMode("signup"); setError(""); }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === "signup" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={gmail}
              onChange={(e) => setGmail(e.target.value)}
              placeholder="yourname@gmail.com"
              className="w-full bg-[#090B10] border border-white/[0.09] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showPass ? "text" : "password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="w-full bg-[#090B10] border border-white/[0.09] rounded-xl pl-10 pr-10 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-semibold text-sm text-white transition"
          >
            {loading ? "Please wait..." : mode === "login" ? "Log In with Gmail" : "Create Gmail Account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function UpgradeModal({ open, onClose, profile, detectedCountry, onOpenAuth }) {
  const [selectedPlan, setSelectedPlan] = useState("lifetime");
  const [copiedOrder, setCopiedOrder] = useState(false);

  if (!open) return null;

  const isBD = (detectedCountry || profile?.country || "").toUpperCase() === "BD";
  const isLoggedIn = Boolean(profile?.isAccount && profile?.email);

  const plans = [
    {
      id: "monthly",
      name: "Monthly",
      price: isBD ? "৳249" : "$1.99",
      period: "/mo",
      tag: null,
      note: isBD ? "30 days access • bKash / Nagad" : "Billed monthly • Cancel anytime",
    },
    {
      id: "lifetime",
      name: "Lifetime",
      price: isBD ? "৳1,199" : "$9.99",
      period: "once",
      tag: "SAVE 50%",
      note: isBD ? "One-time payment • Yours forever" : "Pay once • Permanent Pro access",
    },
  ];

  const activePlan = plans.find((p) => p.id === selectedPlan) || plans[1];

  const perks = [
    { title: "Unlimited country matching", sub: "No 3-country cap on preferred or excluded regions" },
    { title: "Gender & interest filters", sub: "Connect with people who share your vibe" },
    { title: "Gold Pro badge", sub: "Stand out in voice sessions and live chat" },
    { title: "Zero banner ads", sub: "Clean, distraction-free interface" },
  ];

  const buildOrderMessage = () => {
    const userLabel = profile?.username || "Guest";
    const accountLabel = profile?.email ? ` (${profile.email})` : "";
    return [
      `Hi, I'd like to activate Talk2Air Pro:`,
      `Plan: ${activePlan.name} (${activePlan.price} ${activePlan.period})`,
      `Account: ${userLabel}${accountLabel}`,
    ].join("\n");
  };

  const handleOrderOnWhatsApp = () => {
    if (!isLoggedIn) {
      onClose();
      onOpenAuth?.();
      return;
    }
    const encodedText = encodeURIComponent(buildOrderMessage());
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodedText}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-[#0E1117] border border-white/[0.09] rounded-2xl max-w-2xl w-full overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
      >
        {/* Top subtle accent hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />

        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Column: Brand Value & Features */}
          <div className="md:col-span-5 p-6 sm:p-7 bg-[#121620] border-b md:border-b-0 md:border-r border-white/[0.07] flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-400/10 border border-amber-400/20 text-amber-300 text-[11px] font-semibold tracking-wide">
                <Crown className="w-3.5 h-3.5 fill-amber-300" />
                <span>Talk2Air PRO</span>
              </div>

              <div>
                <h3 className="text-xl font-bold tracking-tight text-white">
                  {profile?.isPremium ? "You're on Pro" : "Unlock the full experience"}
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  {profile?.isPremium
                    ? "All filters, unlimited countries, and your Pro badge are active."
                    : "Match faster with exact country, gender, and shared interest controls."}
                </p>
              </div>

              <ul className="space-y-3 pt-2">
                {perks.map((item) => (
                  <li key={item.title} className="flex items-start gap-2.5">
                    <div className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-zinc-100 leading-snug">{item.title}</p>
                      <p className="text-[11px] text-zinc-500 leading-snug mt-0.5">{item.sub}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {isBD && !profile?.isPremium && (
              <div className="pt-3 border-t border-white/[0.06] text-[11px] text-zinc-400">
                Local BDT pricing applied • bKash & Nagad supported via WhatsApp
              </div>
            )}
          </div>

          {/* Right Column: Plan Selector & Checkout */}
          <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between space-y-5">
            {profile?.isPremium ? (
              <div className="my-auto py-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-400/10 border border-amber-400/25 text-amber-300 flex items-center justify-center mx-auto">
                  <Crown className="w-6 h-6 fill-amber-300" />
                </div>
                <div>
                  <p className="text-base font-bold text-white">
                    {profile.planType === "monthly" ? "Pro Monthly Plan" : "Pro Lifetime Plan"}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    Active on <span className="text-zinc-200">{profile.email}</span>
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Choose a plan
                  </label>

                  <div className="space-y-2.5">
                    {plans.map((plan) => {
                      const active = selectedPlan === plan.id;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => {
                            setSelectedPlan(plan.id);
                            setCopiedOrder(false);
                          }}
                          className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between gap-3 ${
                            active
                              ? "bg-white/[0.05] border-amber-400/80 ring-1 ring-amber-400/30"
                              : "bg-transparent border-white/[0.08] hover:border-white/[0.16] hover:bg-white/[0.02]"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {/* Custom Radio Circle */}
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                active ? "border-amber-400 bg-amber-400" : "border-zinc-600"
                              }`}
                            >
                              {active && <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />}
                            </div>

                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white">{plan.name}</span>
                                {plan.tag && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300">
                                    {plan.tag}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-400 mt-0.5">{plan.note}</p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-lg font-bold text-white">{plan.price}</span>
                            <span className="block text-[10px] text-zinc-500">{plan.period}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="space-y-3 pt-1">
                  {!isLoggedIn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAuth?.();
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Sign in with Gmail to continue</span>
                      </button>
                      <p className="text-[11px] text-center text-zinc-500">
                        Required so your Pro status syncs permanently to your account.
                      </p>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleOrderOnWhatsApp}
                        className="w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition"
                      >
                        <MessageCircle className="w-4 h-4 fill-zinc-950" />
                        <span>Continue to WhatsApp • {activePlan.price}</span>
                      </button>

                      <div className="flex items-center justify-between text-[11px] text-zinc-500 px-0.5">
                        <span className="truncate max-w-[210px]">{profile.email}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(buildOrderMessage());
                            setCopiedOrder(true);
                          }}
                          className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition shrink-0"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedOrder ? "Copied details" : "Copy order details"}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function BlockConfirmModal({ partner, onCancel, onConfirm }) {
  if (!partner) return null;
  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#111521] border border-white/[0.1] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center gap-2 text-rose-400 font-bold text-base">
          <ShieldBan className="w-5 h-5" /> Block {partner.username}?
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed">
          This will end your current call immediately and prevent you from ever matching with this user again.
        </p>
        <div className="flex gap-2.5 pt-2">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-zinc-200"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white"
          >
            Block & End
          </button>
        </div>
      </div>
    </div>
  );
}