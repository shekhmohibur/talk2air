"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { DEFAULT_SITE_CONTENT } from "@/lib/siteDefaults";
import { collection, doc, onSnapshot, updateDoc, setDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  Crown,
  Search,
  ShieldCheck,
  ArrowLeft,
  Ban,
  Infinity as InfinityIcon,
  Calendar,
  Users,
  Activity,
  PhoneCall,
  RefreshCw,
  TrendingUp,
  FileText,
  Save,
  CheckCircle2,
  Trash2,
} from "lucide-react";

const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || "").toLowerCase();

export default function AdminPage() {
  const [currentUser, setCurrentUser] = useState(undefined); // undefined = checking, null = logged out
  const [users, setUsers] = useState([]);
  const [liveStats, setLiveStats] = useState({
    totalUniqueUsers: 0,
    currentActiveUsers: 0,
    loggedInActive: 0,
    guestActive: 0,
    proActive: 0,
    inCallUsers: 0,
    searchingUsers: 0,
  });
  const [trafficHistory, setTrafficHistory] = useState([]);
  const [todayBase, setTodayBase] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [adminTab, setAdminTab] = useState("overview"); // "overview" | "pages"
  const [siteForm, setSiteForm] = useState(DEFAULT_SITE_CONTENT);
  const [savingSite, setSavingSite] = useState(false);
  const [siteSavedToast, setSiteSavedToast] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"); // "all" | "pro" | "free"
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    setTodayBase(Date.now());
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setCurrentUser(u || null));
    return () => unsub();
  }, []);

  const isAdmin = Boolean(currentUser?.email && currentUser.email.toLowerCase() === ADMIN_EMAIL);

  // Firestore site settings listener
  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(doc(db, "settings", "site"), (snap) => {
      if (snap.exists()) {
        setSiteForm((prev) => ({ ...prev, ...snap.data() }));
      }
    });
    return () => unsub();
  }, [isAdmin]);

  // Firestore registered users listener
  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(collection(db, "users"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      setUsers(list);
    });
    return () => unsub();
  }, [isAdmin]);

  const handleDeleteUser = async (uid) => {
    setBusyId(uid);
    try {
      await deleteDoc(doc(db, "users", uid));
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSiteContent = async (e) => {
    e.preventDefault();
    setSavingSite(true);
    try {
      await setDoc(doc(db, "settings", "site"), siteForm, { merge: true });
      setSiteSavedToast(true);
      setTimeout(() => setSiteSavedToast(false), 3000);
    } finally {
      setSavingSite(false);
    }
  };

  // Live server telemetry polling (Unique IDs + Active Users + In-Call)
  const fetchLiveStats = async (email) => {
    if (!email) return;
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin-stats", {
        headers: { "x-admin-email": email },
      });
      if (!res.ok) return;
      const data = await res.json();
      setLiveStats(data);
      setTrafficHistory((prev) => {
        const label = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        const next = [
          ...prev,
          {
            time: label,
            active: data.currentActiveUsers || 0,
            inCall: data.inCallUsers || 0,
          },
        ];
        return next.slice(-16);
      });
    } catch {
      // ignore transient network error
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!isAdmin || !currentUser?.email) return;
    fetchLiveStats(currentUser.email);
    const interval = setInterval(() => fetchLiveStats(currentUser.email), 5000);
    return () => clearInterval(interval);
  }, [isAdmin, currentUser?.email]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === "pro" && !u.isPremium) return false;
      if (filter === "free" && u.isPremium) return false;
      if (!q) return true;
      return (u.email || "").toLowerCase().includes(q) || u.id.toLowerCase().includes(q);
    });
  }, [users, query, filter]);

  // Last 7 days signup chart data (client-only timestamp for Next.js 16 prerender safety)
  const signupChartData = useMemo(() => {
    if (!todayBase) return { days: [], max: 1 };
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayBase - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString([], { weekday: "short" });
      days.push({ key, label, count: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    users.forEach((u) => {
      if (!u.createdAt) return;
      const key = u.createdAt.slice(0, 10);
      if (dayMap.has(key)) dayMap.get(key).count += 1;
    });
    const max = Math.max(1, ...days.map((d) => d.count));
    return { days, max };
  }, [users, todayBase]);

  const setUserPlan = async (uid, planType) => {
    setBusyId(uid);
    try {
      const userRef = doc(db, "users", uid);
      if (planType === "monthly") {
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        await updateDoc(userRef, { isPremium: true, planType: "monthly", expiresAt });
      } else if (planType === "lifetime") {
        await updateDoc(userRef, { isPremium: true, planType: "lifetime", expiresAt: null });
      } else {
        await updateDoc(userRef, { isPremium: false, planType: "free", expiresAt: null });
      }
    } finally {
      setBusyId(null);
    }
  };

  if (currentUser === undefined) {
    return (
      <div className="min-h-screen bg-[#090B10] text-zinc-400 flex items-center justify-center text-sm">
        Checking admin session...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#090B10] text-zinc-200 flex flex-col items-center justify-center p-4 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-rose-400" />
        <h1 className="text-xl font-bold text-white">Admin Access Only</h1>
        <p className="text-xs text-zinc-400 max-w-sm">
          Sign in on the main page with your authorized admin Gmail ({ADMIN_EMAIL || "not configured"}) to manage Pro subscriptions.
        </p>
        <Link href="/" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">
          Back to Talk2Air
        </Link>
      </div>
    );
  }

  const proCount = users.filter((u) => u.isPremium).length;
  const monthlyProCount = users.filter((u) => u.isPremium && u.planType === "monthly").length;
  const lifetimeProCount = users.filter((u) => u.isPremium && u.planType !== "monthly").length;
  const freeAccountCount = Math.max(0, users.length - proCount);
  const totalUnique = Math.max(liveStats.totalUniqueUsers, users.length);

  // SVG Sparkline Coordinates
  const chartWidth = 460;
  const chartHeight = 135;
  const maxTraffic = Math.max(2, ...trafficHistory.map((p) => p.active));
  const activePoints = trafficHistory
    .map((p, idx) => {
      const x =
        trafficHistory.length <= 1
          ? chartWidth / 2
          : (idx / (trafficHistory.length - 1)) * (chartWidth - 24) + 12;
      const y = chartHeight - 16 - (p.active / maxTraffic) * (chartHeight - 32);
      return `${x},${y}`;
    })
    .join(" ");

  const inCallPoints = trafficHistory
    .map((p, idx) => {
      const x =
        trafficHistory.length <= 1
          ? chartWidth / 2
          : (idx / (trafficHistory.length - 1)) * (chartWidth - 24) + 12;
      const y = chartHeight - 16 - (p.inCall / maxTraffic) * (chartHeight - 32);
      return `${x},${y}`;
    })
    .join(" ");

  const areaPoints =
    trafficHistory.length > 1
      ? `12,${chartHeight - 16} ${activePoints} ${chartWidth - 12},${chartHeight - 16}`
      : "";

  // Donut breakdown percentages
  const totalBreakdown = Math.max(1, totalUnique);
  const guestOnlyCount = Math.max(0, totalUnique - users.length);
  const guestPct = (guestOnlyCount / totalBreakdown) * 100;
  const freePct = (freeAccountCount / totalBreakdown) * 100;
  const proPct = (proCount / totalBreakdown) * 100;

  return (
    <div className="min-h-screen bg-[#090B10] text-zinc-100 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
              <Crown className="w-6 h-6 text-amber-400 fill-amber-400" />
              <span>Talk2Air Analytics & Admin</span>
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Logged in as <strong className="text-zinc-200">{currentUser.email}</strong> • Live updates every 5s
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchLiveStats(currentUser.email)}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${refreshing ? "animate-spin" : ""}`} />
              <span>Sync</span>
            </button>

            <Link
              href="/"
              className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <ArrowLeft className="w-4 h-4" /> Back to App
            </Link>
          </div>
        </div>

        {/* Admin Mode Switcher */}
        <div className="flex flex-wrap gap-2 bg-[#111521] p-1.5 rounded-2xl border border-white/[0.08] w-fit">
          <button
            onClick={() => setAdminTab("overview")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              adminTab === "overview" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            Analytics & Pro Users
          </button>
          <button
            onClick={() => setAdminTab("pages")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              adminTab === "pages" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Edit About & Contact Pages
          </button>
        </div>

        {/* TAB 1: ANALYTICS & PRO USERS */}
        {adminTab === "overview" && (
          <>
            {/* 4 KPI Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-gradient-to-br from-[#131829] to-[#0E121D] border border-indigo-500/25 rounded-2xl p-4 sm:p-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                    Total Unique Users
                  </span>
                  <Users className="w-4 h-4 text-indigo-400" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold text-white">{totalUnique}</p>
                <p className="text-[11px] text-zinc-400">
                  {users.length} registered • {guestOnlyCount} guest IDs
                </p>
              </div>

              <div className="bg-gradient-to-br from-[#10221E] to-[#0D1318] border border-emerald-500/30 rounded-2xl p-4 sm:p-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Current Active
                  </span>
                  <Activity className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold text-emerald-300">
                  {liveStats.currentActiveUsers}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {liveStats.loggedInActive} accounts • {liveStats.guestActive} guests online
                </p>
              </div>

              <div className="bg-gradient-to-br from-[#111926] to-[#0D111A] border border-cyan-500/25 rounded-2xl p-4 sm:p-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    Live In Calls
                  </span>
                  <PhoneCall className="w-4 h-4 text-cyan-400" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold text-white">{liveStats.inCallUsers}</p>
                <p className="text-[11px] text-zinc-400">
                  {liveStats.searchingUsers} waiting in queue
                </p>
              </div>

              <div className="bg-gradient-to-br from-[#211B11] to-[#12100E] border border-amber-400/30 rounded-2xl p-4 sm:p-5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Active Pro Plans
                  </span>
                  <Crown className="w-4 h-4 text-amber-400 fill-amber-400" />
                </div>
                <p className="text-2xl sm:text-3xl font-extrabold text-amber-300">{proCount}</p>
                <p className="text-[11px] text-zinc-400">
                  {monthlyProCount} monthly • {lifetimeProCount} permanent
                </p>
              </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* 1. Real-Time Active Traffic & Call Line Chart */}
              <div className="lg:col-span-5 bg-[#111521] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span>Live Concurrency Stream</span>
                    </h2>
                    <p className="text-[11px] text-zinc-400">Active users vs. speakers in call</p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1 text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" /> Active
                    </span>
                    <span className="flex items-center gap-1 text-cyan-300">
                      <span className="w-2 h-2 rounded-full bg-cyan-400" /> In Call
                    </span>
                  </div>
                </div>

                <div className="relative w-full h-36 bg-[#090B10] rounded-xl border border-white/[0.06] overflow-hidden">
                  <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full">
                    <defs>
                      <linearGradient id="activeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Guide Lines */}
                    {[0.25, 0.5, 0.75].map((ratio) => (
                      <line
                        key={ratio}
                        x1="12"
                        y1={chartHeight * ratio}
                        x2={chartWidth - 12}
                        y2={chartHeight * ratio}
                        stroke="rgba(255,255,255,0.05)"
                        strokeDasharray="4 4"
                      />
                    ))}

                    {areaPoints && <polygon points={areaPoints} fill="url(#activeGrad)" />}

                    {trafficHistory.length > 1 && (
                      <>
                        <polyline
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={activePoints}
                        />
                        <polyline
                          fill="none"
                          stroke="#22d3ee"
                          strokeWidth="2"
                          strokeDasharray="4 3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={inCallPoints}
                        />
                      </>
                    )}

                    {trafficHistory.map((p, idx) => {
                      const x =
                        trafficHistory.length <= 1
                          ? chartWidth / 2
                          : (idx / (trafficHistory.length - 1)) * (chartWidth - 24) + 12;
                      const y = chartHeight - 16 - (p.active / maxTraffic) * (chartHeight - 32);
                      return <circle key={idx} cx={x} cy={y} r="3" fill="#34d399" />;
                    })}
                  </svg>
                </div>

                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>{trafficHistory[0]?.time || "Starting..."}</span>
                  <span>Peak: {maxTraffic} online</span>
                  <span>{trafficHistory[trafficHistory.length - 1]?.time || "Now"}</span>
                </div>
              </div>

              {/* 2. 7-Day New Account Signups Bar Chart */}
              <div className="lg:col-span-4 bg-[#111521] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white">7-Day Account Signups</h2>
                  <p className="text-[11px] text-zinc-400">New Google accounts registered per day</p>
                </div>

                <div className="h-36 bg-[#090B10] rounded-xl border border-white/[0.06] px-3 pt-4 pb-2 flex items-end justify-between gap-2">
                  {signupChartData.days.map((d) => {
                    const heightPct = Math.max(8, Math.round((d.count / signupChartData.max) * 100));
                    return (
                      <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[10px] font-bold text-zinc-300">{d.count}</span>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className="w-full max-w-[26px] rounded-t-lg bg-gradient-to-t from-indigo-600 to-cyan-400 transition-all duration-500"
                        />
                        <span className="text-[10px] text-zinc-500">{d.label}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="text-[11px] text-zinc-400 flex justify-between">
                  <span>Last 7 days total</span>
                  <strong className="text-indigo-300">
                    {signupChartData.days.reduce((sum, d) => sum + d.count, 0)} signups
                  </strong>
                </div>
              </div>

              {/* 3. User Audience Composition Donut Chart */}
              <div className="lg:col-span-3 bg-[#111521] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white">Audience Mix</h2>
                  <p className="text-[11px] text-zinc-400">Unique ID distribution</p>
                </div>

                <div className="flex items-center justify-center my-auto">
                  <div
                    style={{
                      background: `conic-gradient(
                        #fbbf24 0% ${proPct}%,
                        #6366f1 ${proPct}% ${proPct + freePct}%,
                        #27272a ${proPct + freePct}% 100%
                      )`,
                    }}
                    className="w-28 h-28 rounded-full flex items-center justify-center shadow-inner"
                  >
                    <div className="w-20 h-20 rounded-full bg-[#111521] flex flex-col items-center justify-center">
                      <span className="text-base font-extrabold text-white">{totalUnique}</span>
                      <span className="text-[9px] uppercase tracking-wider text-zinc-400">Unique</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-zinc-300">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Pro Accounts
                    </span>
                    <strong className="text-amber-300">{proCount}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-zinc-300">
                      <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" /> Free Accounts
                    </span>
                    <strong className="text-indigo-300">{freeAccountCount}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-zinc-400">
                      <span className="w-2.5 h-2.5 rounded-sm bg-zinc-700" /> Guest Visitors
                    </span>
                    <strong className="text-zinc-300">{guestOnlyCount}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Search & Filter Controls */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search buyer by Gmail or UID..."
                  className="w-full bg-[#111521] border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-1.5 bg-[#111521] p-1 rounded-xl border border-white/[0.08] self-start">
                {["all", "pro", "free"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                      filter === tab ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* User List */}
            <div className="bg-[#111521] border border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-white/[0.06]">
              {filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">No matching users found.</div>
              ) : (
                filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">{u.email}</span>
                        {u.isPremium ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30 uppercase">
                            <Crown className="w-2.5 h-2.5 fill-amber-300" />
                            {u.planType === "monthly" ? "Monthly" : "Permanent"}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/[0.06] text-zinc-400 font-semibold">
                            FREE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Joined: {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "N/A"}
                        {u.expiresAt && u.planType === "monthly" && (
                          <> • Expires: {new Date(u.expiresAt).toLocaleDateString()}</>
                        )}
                      </p>
                    </div>

                    {/* One-Click Activation Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        disabled={busyId === u.id}
                        onClick={() => setUserPlan(u.id, "monthly")}
                        className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <Calendar className="w-3.5 h-3.5" /> Monthly (30d)
                      </button>

                      <button
                        disabled={busyId === u.id}
                        onClick={() => setUserPlan(u.id, "lifetime")}
                        className="px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <InfinityIcon className="w-3.5 h-3.5" /> Permanent
                      </button>

                      {u.isPremium && (
                        <button
                          disabled={busyId === u.id}
                          onClick={() => setUserPlan(u.id, "free")}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
                        >
                          <Ban className="w-3.5 h-3.5" /> Revoke
                        </button>
                      )}
                      {u.email?.toLowerCase() !== ADMIN_EMAIL && (
                    confirmDeleteId === u.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={busyId === u.id}
                          onClick={() => handleDeleteUser(u.id)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Confirm Delete
                        </button>
                        <button
                          disabled={busyId === u.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-semibold transition"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        disabled={busyId === u.id}
                        onClick={() => setConfirmDeleteId(u.id)}
                        title="Delete user record"
                        className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.08] hover:border-rose-500/30 text-zinc-400 hover:text-rose-300 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    )
                  )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* TAB 2: EDIT ABOUT & CONTACT PAGES */}
        {adminTab === "pages" && (
          <form onSubmit={handleSaveSiteContent} className="space-y-6">
            {/* About Page Fields */}
            <div className="bg-[#111521] border border-white/[0.08] rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">/about Page Fields</h2>
                <Link href="/about" target="_blank" className="text-xs text-indigo-400 hover:underline">
                  Preview /about →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Badge Label</label>
                  <input
                    type="text"
                    value={siteForm.aboutBadge}
                    onChange={(e) => setSiteForm({ ...siteForm, aboutBadge: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Main Headline</label>
                  <input
                    type="text"
                    value={siteForm.aboutTitle}
                    onChange={(e) => setSiteForm({ ...siteForm, aboutTitle: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Intro Subtitle</label>
                <textarea
                  rows={2}
                  value={siteForm.aboutSubtitle}
                  onChange={(e) => setSiteForm({ ...siteForm, aboutSubtitle: e.target.value })}
                  className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs text-zinc-400">Card 1 Title & Body</label>
                  <input
                    type="text"
                    value={siteForm.aboutMissionTitle}
                    onChange={(e) => setSiteForm({ ...siteForm, aboutMissionTitle: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                  <textarea
                    rows={4}
                    value={siteForm.aboutMissionBody}
                    onChange={(e) => setSiteForm({ ...siteForm, aboutMissionBody: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs text-zinc-400">Card 2 Title & Body</label>
                  <input
                    type="text"
                    value={siteForm.aboutPrivacyTitle}
                    onChange={(e) => setSiteForm({ ...siteForm, aboutPrivacyTitle: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                  <textarea
                    rows={4}
                    value={siteForm.aboutPrivacyBody}
                    onChange={(e) => setSiteForm({ ...siteForm, aboutPrivacyBody: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Bottom Platform Note</label>
                <textarea
                  rows={2}
                  value={siteForm.aboutFounderNote}
                  onChange={(e) => setSiteForm({ ...siteForm, aboutFounderNote: e.target.value })}
                  className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Contact Page Fields */}
            <div className="bg-[#111521] border border-white/[0.08] rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">/contact Page Fields</h2>
                <Link href="/contact" target="_blank" className="text-xs text-indigo-400 hover:underline">
                  Preview /contact →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Support Email</label>
                  <input
                    type="email"
                    value={siteForm.supportEmail}
                    onChange={(e) => setSiteForm({ ...siteForm, supportEmail: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Response Time</label>
                  <input
                    type="text"
                    value={siteForm.responseTimeText}
                    onChange={(e) => setSiteForm({ ...siteForm, responseTimeText: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Location</label>
                  <input
                    type="text"
                    value={siteForm.businessLocation}
                    onChange={(e) => setSiteForm({ ...siteForm, businessLocation: e.target.value })}
                    className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Contact Subtitle</label>
                <textarea
                  rows={2}
                  value={siteForm.contactSubtitle}
                  onChange={(e) => setSiteForm({ ...siteForm, contactSubtitle: e.target.value })}
                  className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Safety Notice Box</label>
                <textarea
                  rows={2}
                  value={siteForm.safetyNoticeText}
                  onChange={(e) => setSiteForm({ ...siteForm, safetyNoticeText: e.target.value })}
                  className="w-full bg-[#090B10] border border-white/[0.08] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={savingSite}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs inline-flex items-center gap-2 transition"
              >
                <Save className="w-4 h-4" />
                <span>{savingSite ? "Saving..." : "Save Page Changes"}</span>
              </button>

              {siteSavedToast && (
                <span className="text-xs text-emerald-300 font-semibold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Updated live on /about & /contact!
                </span>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}