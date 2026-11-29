"use client";

import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { ICE_SERVERS, codeToFlag } from "@/lib/constants";

export function useVoiceSession(countryMap) {
  const socketRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const animFrameRef = useRef(null);
  const countryMapRef = useRef(countryMap);
  const autoCallRef = useRef(false);
  const activePartnerRef = useRef(null);
  const callStartRef = useRef(null);
  const iceQueueRef = useRef([]);

  useEffect(() => {
    countryMapRef.current = countryMap;
  }, [countryMap]);

  const [onlineCount, setOnlineCount] = useState(1);
  const [profile, setProfile] = useState(null);
  const [usernameError, setUsernameError] = useState("");
  const [callState, setCallState] = useState("idle"); // idle | searching | connected
  const [partner, setPartner] = useState(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [partnerMuted, setPartnerMuted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("Ready");
  const [audioLevel, setAudioLevel] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const [reconnectSeconds, setReconnectSeconds] = useState(0);
  const reconnectTimerRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [freePicsUsed, setFreePicsUsed] = useState(0);
  const [incomingFriendReq, setIncomingFriendReq] = useState(null);
  const [friendSent, setFriendSent] = useState(false);
  const [autoCall, setAutoCall] = useState(false);

  // Last 10 calls history & recall states
  const [callHistory, setCallHistory] = useState([]);
  const [incomingRecall, setIncomingRecall] = useState(null);
  const [historyNotice, setHistoryNotice] = useState(null);

  useEffect(() => {
    try {
      const savedAuto = localStorage.getItem("Talk2Air_autocall");
      if (savedAuto === "true") {
        setAutoCall(true);
        autoCallRef.current = true;
      }
    } catch {}
  }, []);

  const toggleAutoCall = (checked) => {
    const val = Boolean(checked);
    setAutoCall(val);
    autoCallRef.current = val;
    try {
      localStorage.setItem("Talk2Air_autocall", String(val));
    } catch {}
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("Talk2Air_history") || "[]");
      if (Array.isArray(saved)) setCallHistory(saved.slice(0, 10));
    } catch {}
  }, []);

  useEffect(() => {
    if (callState !== "connected") {
      setCallSeconds(0);
      return;
    }
    const timer = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [callState]);

  const deleteAllMyImages = async () => {
    const res = await fetch("/api/delete-user-images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        socketId: socketRef.current?.id,
        userId: profile?.userId,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { error: data.error || "Could not delete photos." };
    }

    // Also clear any image messages from current local chat feed
    setMessages((prev) => prev.filter((m) => !(m.isMe && m.imageUrl)));
    return { ok: true, deletedCount: data.deletedCount || 0 };
  };

  function clearReconnectCountdown() {
    if (reconnectTimerRef.current) {
      clearInterval(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    setReconnectSeconds(0);
  }

  function recordCallToHistory() {
    const p = activePartnerRef.current;
    if (!p) return;
    const duration = callStartRef.current
      ? Math.max(1, Math.round((Date.now() - callStartRef.current) / 1000))
      : 0;

    const entry = {
      id: `${Date.now()}_${p.userId || p.username}`,
      userId: p.userId,
      username: p.username,
      country: p.country,
      isPremium: Boolean(p.isPremium),
      duration,
      endedAt: new Date().toISOString(),
    };

    setCallHistory((prev) => {
      const filtered = prev.filter((item) =>
        p.userId && item.userId ? item.userId !== p.userId : item.username !== p.username
      );
      const updated = [entry, ...filtered].slice(0, 10);
      localStorage.setItem("Talk2Air_history", JSON.stringify(updated));
      return updated;
    });

    activePartnerRef.current = null;
    callStartRef.current = null;
  }

  function startAudioVisualizer(stream) {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((sum, val) => sum + val, 0) / dataArray.length;
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {}
  }

  async function ensureMicrophone() {
    if (!localStreamRef.current) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;
      startAudioVisualizer(stream);
    }
    return localStreamRef.current;
  }

  function cleanupWebRTC(stopMic = false) {
    iceQueueRef.current = [];
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (stopMic) {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      setAudioLevel(0);
    }
    setVoiceStatus("Ready");
  }

  async function startWebRTC(role) {
    cleanupWebRTC(false);
    setVoiceStatus("Connecting P2P voice...");

    try {
      const stream = await ensureMicrophone();
      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.ontrack = (event) => {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = event.streams[0];
          remoteAudioRef.current.muted = false;
          remoteAudioRef.current.play().catch(() => {});
        }
        setVoiceStatus("Live P2P Voice");
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit("webrtc-ice-candidate", event.candidate);
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
          setVoiceStatus("Live P2P Voice");
        } else if (pc.iceConnectionState === "failed" || pc.iceConnectionState === "disconnected") {
          setVoiceStatus("Reconnecting audio...");
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") setVoiceStatus("Live P2P Voice");
        if (pc.connectionState === "failed") setVoiceStatus("Reconnecting audio...");
      };

      if (role === "caller") {
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        socketRef.current.emit("webrtc-offer", offer);
        if (isMuted && socketRef.current) {
          socketRef.current.emit("mute-state", true);
        }
      }
    } catch {
      setVoiceStatus("Text chat active (Mic off)");
    }
  }

const profileRef = useRef(null);
useEffect(() => {
  profileRef.current = profile;
}, [profile]);


  useEffect(() => {
    const socket = io();
    socketRef.current = socket;

    socket.on("online-count", (count) => setOnlineCount(count));

socket.on("profile-initialized", (serverData) => {
      const detectedCache = localStorage.getItem("Talk2Air_detected_country");
      const saved = localStorage.getItem("Talk2Air_profile");

      if (saved) {
        const parsed = JSON.parse(saved);
        const { country: savedCountry, ...rest } = parsed;
        if (!rest.userId || rest.userId.startsWith("guest_socket_")) {
          rest.userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        }

        // Priority: 1) cached real detected country, 2) saved non-US country, 3) server-detected country
        const bestCountry =
          detectedCache ||
          (savedCountry && savedCountry !== "US" ? savedCountry : null) ||
          (serverData?.countryDetected ? serverData.country : savedCountry);

        if (bestCountry) {
          rest.country = bestCountry;
        }

        socket.emit("update-profile", rest);
      } else {
        const persistentGuestId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const payload = { userId: persistentGuestId };
        if (detectedCache) {
          payload.country = detectedCache;
        }
        socket.emit("update-profile", payload);
      }
    });

    socket.on("profile-updated", (updated) => {
      setProfile(updated);
      localStorage.setItem("Talk2Air_profile", JSON.stringify(updated));
    });

    socket.on("username-error", (msg) => setUsernameError(msg));

    socket.on("searching", () => {
      clearReconnectCountdown();
      recordCallToHistory();
      setCallState("searching");
      setPartner(null);
      setPartnerTyping(false);
      setMessages([]);
      setFreePicsUsed(0);
      setFriendSent(false);
      setIncomingFriendReq(null);
      setPartnerMuted(false);
    });

    socket.on("match-found", async ({ role, partner: matchedPartner }) => {
      clearReconnectCountdown();
      activePartnerRef.current = matchedPartner;
      callStartRef.current = Date.now();
      setPartner(matchedPartner);
      setPartnerTyping(false);
      setCallState("connected");
      setFreePicsUsed(0);
      setFriendSent(false);
      setIncomingFriendReq(null);
      setPartnerMuted(false);
      const cObj = countryMapRef.current.get(matchedPartner.country);
      const label = cObj ? cObj.name : `${codeToFlag(matchedPartner.country)} ${matchedPartner.country}`;

      setMessages([
        {
          id: `sys-${Date.now()}`,
          system: true,
          text: `Connected with ${matchedPartner.username} (${label}). Say hello!`,
        },
      ]);

      await startWebRTC(role);
    });

socket.on("partner-reconnecting", ({ seconds = 30 }) => {
      cleanupWebRTC(false);
      setVoiceStatus("Waiting for partner...");
      setReconnectSeconds(seconds);

      if (reconnectTimerRef.current) clearInterval(reconnectTimerRef.current);
      reconnectTimerRef.current = setInterval(() => {
        setReconnectSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(reconnectTimerRef.current);
            reconnectTimerRef.current = null;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    });

    socket.on("partner-reconnected", async ({ role, partner: resumedPartner }) => {
      clearReconnectCountdown();
      setPartner(resumedPartner);
      setCallState("connected");
      setPartnerMuted(false);
      setMessages((prev) => [
        ...prev,
        { id: `rec-${Date.now()}`, system: true, text: `${resumedPartner.username} reconnected!` },
      ]);
      await startWebRTC(role);
    });

    socket.on("webrtc-offer", async (offer) => {
      let retries = 0;
      while (!pcRef.current && retries < 20) {
        await new Promise((r) => setTimeout(r, 100));
        retries++;
      }
      if (!pcRef.current) return;

      await pcRef.current.setRemoteDescription(new RTCSessionDescription(offer));

      while (iceQueueRef.current.length > 0) {
        const queued = iceQueueRef.current.shift();
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(queued));
        } catch {}
      }

      const answer = await pcRef.current.createAnswer();
      await pcRef.current.setLocalDescription(answer);
      socket.emit("webrtc-answer", answer);
    });

    socket.on("webrtc-answer", async (answer) => {
      if (!pcRef.current) return;
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));

      while (iceQueueRef.current.length > 0) {
        const queued = iceQueueRef.current.shift();
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(queued));
        } catch {}
      }
    });

    socket.on("webrtc-ice-candidate", async (candidate) => {
      if (!candidate) return;
      if (!pcRef.current || !pcRef.current.remoteDescription) {
        iceQueueRef.current.push(candidate);
        return;
      }
      try {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {}
    });
    

    socket.on("partner-typing", (isTyping) => {
      setPartnerTyping(Boolean(isTyping));
    });

    socket.on("partner-muted", (muted) => {
      setPartnerMuted(Boolean(muted));
    });

    socket.on("chat-message", (msg) => {
      setPartnerTyping(false);
      setMessages((prev) => [...prev, { ...msg, isMe: false }]);
    });

    socket.on("friend-request-received", (reqUser) => setIncomingFriendReq(reqUser));

    socket.on("friend-added", ({ userId, username }) => {
      setIncomingFriendReq(null);
      setMessages((prev) => [
        ...prev,
        { id: `fr-${Date.now()}`, system: true, text: `You and ${username} are now friends!` },
      ]);
      setProfile((prev) => {
        if (!prev) return prev;
        const existing = prev.friends || [];
        const alreadyExists = existing.some((f) =>
          typeof f === "object"
            ? f.userId === userId
            : f.toLowerCase() === username.toLowerCase()
        );
        const updatedFriends = alreadyExists
          ? existing
          : [...existing, { userId, username }];

        const updated = { ...prev, friends: updatedFriends };
        localStorage.setItem("Talk2Air_profile", JSON.stringify(updated));
        return updated;
      });
    });

    socket.on("friend-renamed", ({ userId, oldUsername, newUsername }) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const updatedFriends = (prev.friends || []).map((f) => {
          if (typeof f === "object" && (f.userId === userId || f.username.toLowerCase() === oldUsername?.toLowerCase())) {
            return { ...f, userId: userId || f.userId, username: newUsername };
          }
          if (typeof f === "string" && f.toLowerCase() === oldUsername?.toLowerCase()) {
            return { userId, username: newUsername };
          }
          return f;
        });
        const updated = { ...prev, friends: updatedFriends };
        localStorage.setItem("Talk2Air_profile", JSON.stringify(updated));
        return updated;
      });
    });

    socket.on("friend-removed", ({ userId, username }) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          friends: (prev.friends || []).filter((f) => {
            if (typeof f === "object") {
              return userId ? f.userId !== userId : f.username.toLowerCase() !== username?.toLowerCase();
            }
            return f.toLowerCase() !== username?.toLowerCase();
          }),
        };
        localStorage.setItem("Talk2Air_profile", JSON.stringify(updated));
        return updated;
      });
    });

    socket.on("incoming-recall", (data) => {
      setIncomingRecall(data);
    });

    socket.on("history-feedback", (msg) => {
      setHistoryNotice(msg);
      setTimeout(() => setHistoryNotice(null), 3500);
    });

    socket.on("session-ended", ({ reason }) => {
      clearReconnectCountdown();
      recordCallToHistory();
      cleanupWebRTC(false);
      setCallState("idle");
      setPartner(null);
      setPartnerTyping(false);
      setPartnerMuted(false);
      setFreePicsUsed(0);
      setMessages((prev) => [
        ...prev,
        { id: `end-${Date.now()}`, system: true, text: `Call ended (${reason}).` },
      ]);

      if (autoCallRef.current) {
        setTimeout(() => socket.emit("find-match"), 800);
      }
    });

    return () => {
      clearReconnectCountdown();
      cleanupWebRTC(true);
      socket.disconnect();
    };
  }, []);

  const updateProfile = (updates) => {
    setUsernameError("");
    socketRef.current?.emit("update-profile", updates);
  };

  const startOrNextCall = async () => {
    clearReconnectCountdown();
    recordCallToHistory();
    try {
      await ensureMicrophone();
    } catch {}
    socketRef.current?.emit("find-match");
  };

  const stopCall = () => {
    clearReconnectCountdown();
    recordCallToHistory();
    socketRef.current?.emit("stop-search");
    cleanupWebRTC(true);
    setCallState("idle");
    setPartner(null);
    setPartnerTyping(false);
    setPartnerMuted(false);
    setFreePicsUsed(0);
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    setIsMuted(nextMuted);
    socketRef.current?.emit("mute-state", nextMuted);
  };

  const sendMessage = (text) => {
    if (!text.trim() || callState !== "connected") return;
    const clean = text.trim();
    socketRef.current?.emit("chat-message", clean);
    setMessages((prev) => [
      ...prev,
      { id: `me-${Date.now()}`, sender: profile?.username || "You", isPremium: profile?.isPremium, text: clean, isMe: true },
    ]);
  };

  const sendImage = async (file) => {
    if (!file || callState !== "connected" || !socketRef.current?.id) {
      return { error: "Not in an active call." };
    }

    if (!profile?.isPremium && freePicsUsed >= 1) {
      return {
        error: "Free limit reached (1 photo per session). Upgrade to Pro for unlimited permanent photos!",
        limitReached: true,
      };
    }

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1280;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const res = await fetch("/api/chat-upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        socketId: socketRef.current.id,
        dataUrl,
      }),
    });

    const result = await res.json();
    if (!res.ok) {
      return { error: result.error || "Upload failed", limitReached: result.limitReached };
    }

    if (!profile?.isPremium) {
      setFreePicsUsed((c) => c + 1);
    }
    setMessages((prev) => [...prev, result.message]);
    return { ok: true };
  };

  const sendTyping = (isTyping) => {
    if (callState !== "connected") return;
    socketRef.current?.emit("typing", Boolean(isTyping));
  };

  const sendFriendRequest = () => {
    socketRef.current?.emit("friend-request");
    setFriendSent(true);
  };

  const sendFriendRequestByUsername = (targetUsername) => {
    socketRef.current?.emit("friend-request-by-username", { targetUsername });
  };

  const unfriendUser = (target) => {
    if (!target) return;
    const payload = typeof target === "object"
      ? { targetUserId: target.userId, targetUsername: target.username }
      : { targetUsername: target };
    socketRef.current?.emit("unfriend-user", payload);

    setProfile((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        friends: (prev.friends || []).filter((f) => {
          if (typeof f === "object") {
            return payload.targetUserId
              ? f.userId !== payload.targetUserId
              : f.username.toLowerCase() !== payload.targetUsername?.toLowerCase();
          }
          return f.toLowerCase() !== payload.targetUsername?.toLowerCase();
        }),
      };
      localStorage.setItem("Talk2Air_profile", JSON.stringify(updated));
      return updated;
    });
  };

  const recallUser = (target) => {
    const payload = typeof target === "object"
      ? { targetUserId: target.userId, targetUsername: target.username }
      : { targetUsername: target };
    socketRef.current?.emit("recall-user", payload);
  };

  const acceptRecall = () => {
    if (!incomingRecall) return;
    ensureMicrophone().catch(() => {});
    socketRef.current?.emit("accept-recall", { fromSocketId: incomingRecall.fromSocketId });
    setIncomingRecall(null);
  };

  const clearHistory = () => {
    setCallHistory([]);
    localStorage.removeItem("Talk2Air_history");
  };

  const acceptFriendRequest = () => {
    socketRef.current?.emit("friend-accept", {
      username: incomingFriendReq?.username,
      userId: incomingFriendReq?.userId,
    });
  };

  const blockPartner = () => socketRef.current?.emit("block-partner");

  return {
    remoteAudioRef,
    onlineCount,
    profile,
    usernameError,
    updateProfile,
    callState,
    partner,
    partnerTyping,
    isMuted,
    toggleMute,
    voiceStatus,
    audioLevel,
    callSeconds,
    reconnectSeconds,
    messages,
    sendMessage,
    sendImage,
    freePicsUsed,
    sendTyping,
    startOrNextCall,
    stopCall,
    incomingFriendReq,
    setIncomingFriendReq,
    friendSent,
    sendFriendRequest,
    acceptFriendRequest,
    blockPartner,
    autoCall,
    setAutoCall: toggleAutoCall,
    callHistory,
    incomingRecall,
    setIncomingRecall,
    historyNotice,
    sendFriendRequestByUsername,
    recallUser,
    acceptRecall,
    clearHistory,
    unfriendUser,
    partnerMuted,
    deleteAllMyImages
  };
}