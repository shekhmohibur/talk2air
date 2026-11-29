const { createServer } = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const next = require("next");
const { Server } = require("socket.io");

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handler = app.getRequestHandler();

// Persistent Unique User Tracking
const STATS_DIR = path.join(__dirname, "data");
const STATS_FILE = path.join(STATS_DIR, "users-stats.json");
const PRO_UPLOADS_FILE = path.join(STATS_DIR, "pro-uploads.json");

function loadProUploadsIndex() {
  try {
    if (fs.existsSync(PRO_UPLOADS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PRO_UPLOADS_FILE, "utf8"));
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch (err) {
    console.error("Failed to load pro uploads index:", err);
  }
  return {};
}

const proUploadsIndex = loadProUploadsIndex(); // { [userId]: ["pro_...jpg", ...] }

function saveProUploadsIndex() {
  try {
    if (!fs.existsSync(STATS_DIR)) fs.mkdirSync(STATS_DIR, { recursive: true });
    fs.writeFileSync(PRO_UPLOADS_FILE, JSON.stringify(proUploadsIndex, null, 2));
  } catch (err) {
    console.error("Failed to save pro uploads index:", err);
  }
}

function recordProUpload(userId, fileName) {
  if (!userId || !fileName) return;
  if (!Array.isArray(proUploadsIndex[userId])) {
    proUploadsIndex[userId] = [];
  }
  proUploadsIndex[userId].push(fileName);
  saveProUploadsIndex();
}

async function deleteAllProUploadsForUser(userId) {
  if (!userId) return 0;
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "");
  const indexedFiles = Array.isArray(proUploadsIndex[userId]) ? proUploadsIndex[userId] : [];
  const toDelete = new Set(indexedFiles);

  // Also match any files on disk tagged with pro_<safeId>_
  try {
    const allFiles = await fs.promises.readdir(CHAT_UPLOAD_DIR);
    for (const f of allFiles) {
      if (safeId && f.startsWith(`pro_${safeId}_`)) {
        toDelete.add(f);
      }
    }
  } catch {}

  let deletedCount = 0;
  for (const fileName of toDelete) {
    const safeName = path.basename(fileName);
    const fullPath = path.join(CHAT_UPLOAD_DIR, safeName);
    try {
      await fs.promises.unlink(fullPath);
      deletedCount++;
    } catch {
      // ignore already-removed files
    }
  }

  delete proUploadsIndex[userId];
  saveProUploadsIndex();
  return deletedCount;
}


const CHAT_UPLOAD_DIR = path.join(__dirname, "public", "uploads", "chat");
if (!fs.existsSync(CHAT_UPLOAD_DIR)) {
  fs.mkdirSync(CHAT_UPLOAD_DIR, { recursive: true });
}

const sessionPicCounts = new Map(); // socket.id -> number of images sent in current call
const ephemeralSessionFiles = new Map(); // socket.id -> Set<filepath> (free-user pics to delete on session end)

function cleanupEphemeralFilesForSocket(socketId) {
  sessionPicCounts.delete(socketId);
  const files = ephemeralSessionFiles.get(socketId);
  if (!files) return;
  ephemeralSessionFiles.delete(socketId);

  for (const filePath of files) {
    fs.promises.unlink(filePath).catch(() => {});
  }
}

function loadUniqueUserIds() {
  try {
    if (fs.existsSync(STATS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATS_FILE, "utf8"));
      if (Array.isArray(parsed.uniqueUserIds)) {
        return new Set(parsed.uniqueUserIds);
      }
    }
  } catch (err) {
    console.error("Failed to load user stats:", err);
  }
  return new Set();
}

const uniqueUserIds = loadUniqueUserIds();
let saveStatsTimer = null;

function recordUniqueUser(userId) {
  if (!userId || typeof userId !== "string" || userId.startsWith("guest_socket_")) return;
  if (!uniqueUserIds.has(userId)) {
    uniqueUserIds.add(userId);
    clearTimeout(saveStatsTimer);
    saveStatsTimer = setTimeout(() => {
      try {
        if (!fs.existsSync(STATS_DIR)) fs.mkdirSync(STATS_DIR, { recursive: true });
        fs.writeFileSync(
          STATS_FILE,
          JSON.stringify({ uniqueUserIds: Array.from(uniqueUserIds) }, null, 2)
        );
      } catch (err) {
        console.error("Failed to save user stats:", err);
      }
    }, 1000);
  }
}

const activeUsers = new Map();
const waitingQueue = [];
const activePairs = new Map();
const userSockets = new Map(); // username.toLowerCase() -> socket.id
const userIdSockets = new Map(); // userId -> socket.id
const takenUsernames = new Set();
// reconnectKey (userId or username.toLowerCase()) -> { timer, waitingSocketId, disconnectedUser }
const pendingReconnects = new Map();

const ADJECTIVES = ["Swift", "Calm", "Neon", "Solar", "Lunar", "Cyber", "Echo", "Vivid", "Brave", "Nova"];
const NOUNS = ["Falcon", "Fox", "Wolf", "Hawk", "Lynx", "Otter", "Tiger", "Raven", "Panda", "Orbit"];

function generateUniqueUsername() {
  for (let i = 0; i < 50; i++) {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const num = Math.floor(100 + Math.random() * 900);
    const candidate = `${adj}${noun}${num}`;
    if (!takenUsernames.has(candidate.toLowerCase())) {
      takenUsernames.add(candidate.toLowerCase());
      return candidate;
    }
  }
  return `User${Date.now().toString().slice(-6)}`;
}

function sanitizeFilters(user) {
  const prefCountries = Array.isArray(user.prefCountries) ? user.prefCountries : [];
  const nonPrefCountries = Array.isArray(user.nonPrefCountries) ? user.nonPrefCountries : [];
  if (!user.isPremium) {
    return {
      prefCountries: prefCountries.slice(0, 3),
      nonPrefCountries: nonPrefCountries.slice(0, 3),
      genderFilter: "any",
      interests: [],
    };
  }
  return {
    prefCountries,
    nonPrefCountries,
    genderFilter: user.genderFilter || "any",
    interests: Array.isArray(user.interests) ? user.interests : [],
  };
}

function cancelPendingReconnectForSocket(socketId) {
  for (const [key, entry] of pendingReconnects.entries()) {
    if (entry.waitingSocketId === socketId) {
      clearTimeout(entry.timer);
      pendingReconnects.delete(key);
      return true;
    }
  }
  return false;
}

function isCompatible(userA, userB) {
  if (!userA || !userB || userA.socketId === userB.socketId) return false;
  if (userA.blocked?.includes(userB.userId) || userB.blocked?.includes(userA.userId)) return false;

  const filterA = sanitizeFilters(userA);
  const filterB = sanitizeFilters(userB);

  if (filterA.nonPrefCountries.includes(userB.country)) return false;
  if (filterB.nonPrefCountries.includes(userA.country)) return false;
  if (filterA.prefCountries.length > 0 && !filterA.prefCountries.includes(userB.country)) return false;
  if (filterB.prefCountries.length > 0 && !filterB.prefCountries.includes(userA.country)) return false;

  if (filterA.genderFilter !== "any" && userB.gender !== filterA.genderFilter) return false;
  if (filterB.genderFilter !== "any" && userA.gender !== filterB.genderFilter) return false;

  if (filterA.interests.length > 0 && !filterA.interests.some((t) => (userB.interests || []).includes(t))) return false;
  if (filterB.interests.length > 0 && !filterB.interests.some((t) => (userA.interests || []).includes(t))) return false;

  return true;
}

function removeFromQueue(socketId) {
  const idx = waitingQueue.indexOf(socketId);
  if (idx !== -1) waitingQueue.splice(idx, 1);
}

async function resolveClientCountry(socket) {
  // 1. Check Cloudflare / Nginx GeoIP headers first (instant, zero API calls)
  const cfCountry = socket.handshake.headers["cf-ipcountry"];
  if (cfCountry && cfCountry !== "XX" && cfCountry !== "T1" && cfCountry.length === 2) {
    return cfCountry.toUpperCase();
  }

  // 2. Fallback to server-side IP lookup (bypasses browser ad-blockers)
  try {
    const forwarded = socket.handshake.headers["x-forwarded-for"];
    const rawIp = (
      typeof forwarded === "string" ? forwarded.split(",")[0] : socket.handshake.address || ""
    ).trim();
    const cleanIp = rawIp.replace(/^::ffff:/, "");

    if (!cleanIp || cleanIp === "127.0.0.1" || cleanIp === "::1") return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`https://ipwho.is/${cleanIp}`, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (data?.success && data?.country_code) {
        return data.country_code.toUpperCase();
      }
    }
  } catch {
    // ignore timeout
  }
  return null;
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    if (req.url?.startsWith("/api/admin-stats")) {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const key = url.searchParams.get("key");
      const emailHeader = (req.headers["x-admin-email"] || "").toLowerCase();
      const adminKey = process.env.ADMIN_SECRET || "talk2air-admin-2026";
      const adminEmail = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || "").toLowerCase();

      const authorizedByKey = key && key === adminKey;
      const authorizedByEmail = adminEmail && emailHeader === adminEmail;

      if (!authorizedByKey && !authorizedByEmail) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Unauthorized" }));
        return;
      }

      const activeList = Array.from(activeUsers.values());
      const loggedInActive = activeList.filter((u) => u.isAccount).length;
      const proActive = activeList.filter((u) => u.isPremium).length;
      const inCallUsers = activePairs.size;
      const searchingUsers = waitingQueue.length;

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          totalUniqueUsers: uniqueUserIds.size,
          currentActiveUsers: activeUsers.size,
          loggedInActive,
          guestActive: activeUsers.size - loggedInActive,
          proActive,
          inCallUsers,
          searchingUsers,
          updatedAt: new Date().toISOString(),
        })
      );
      return;
    }

    // 1. Serve uploaded chat images directly
    if (req.method === "GET" && req.url?.startsWith("/uploads/chat/")) {
      const safeName = path.basename(req.url.split("?")[0]);
      const fullPath = path.join(CHAT_UPLOAD_DIR, safeName);
      if (fs.existsSync(fullPath)) {
        const ext = path.extname(safeName).toLowerCase();
        const mime =
          ext === ".png"
            ? "image/png"
            : ext === ".webp"
            ? "image/webp"
            : ext === ".gif"
            ? "image/gif"
            : "image/jpeg";
        res.writeHead(200, {
          "Content-Type": mime,
          "Cache-Control": "public, max-age=31536000, immutable",
        });
        fs.createReadStream(fullPath).pipe(res);
        return;
      }
      res.writeHead(404);
      res.end("Not found");
      return;
    }

// 2. Upload chat image (JSON { socketId, dataUrl })
    if (req.method === "POST" && req.url === "/api/chat-upload") {
      let body = "";
      let aborted = false;
      const MAX_BYTES = 8 * 1024 * 1024; // 8MB max payload

      req.on("data", (chunk) => {
        if (aborted) return;
        body += chunk;
        if (body.length > MAX_BYTES) {
          aborted = true;
          res.writeHead(413, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Image too large (max 5MB)." }));
          req.destroy();
        }
      });

      req.on("end", async () => {
        if (aborted) return;
        try {
          const { socketId, dataUrl } = JSON.parse(body || "{}");
          const sender = activeUsers.get(socketId);
          const partnerId = activePairs.get(socketId);

          if (!sender || !partnerId) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "You must be in an active call to share images." }));
            return;
          }

          // Enforce 1-pic limit per session for free users
          const sentSoFar = sessionPicCounts.get(socketId) || 0;
          if (!sender.isPremium && sentSoFar >= 1) {
            res.writeHead(403, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                error: "Free users can send 1 image per session. Upgrade to Pro for unlimited permanent photo sharing!",
                limitReached: true,
              })
            );
            return;
          }

          const match = typeof dataUrl === "string" && dataUrl.match(/^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/i);
          if (!match) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Invalid image format (PNG, JPG, WEBP, GIF only)." }));
            return;
          }

          const rawExt = match[1].toLowerCase();
          const ext = rawExt === "jpeg" ? "jpg" : rawExt;
          const buffer = Buffer.from(match[2], "base64");

          const safeUserId = (sender.userId || "unknown").replace(/[^a-zA-Z0-9_-]/g, "");
          const fileName = sender.isPremium
            ? `pro_${safeUserId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`
            : `free_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const filePath = path.join(CHAT_UPLOAD_DIR, fileName);

          await fs.promises.writeFile(filePath, buffer);

          sessionPicCounts.set(socketId, sentSoFar + 1);

          if (sender.isPremium) {
            // Track Pro user's permanent files so they can wipe them from Profile anytime
            recordProUpload(sender.userId, fileName);
          } else {
            // Free user images are marked for auto-deletion when the session ends
            if (!ephemeralSessionFiles.has(socketId)) {
              ephemeralSessionFiles.set(socketId, new Set());
            }
            ephemeralSessionFiles.get(socketId).add(filePath);
          }

          const imageUrl = `/uploads/chat/${fileName}`;
          const msgPayload = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            sender: sender.username,
            isPremium: sender.isPremium,
            text: "",
            imageUrl,
            isEphemeral: !sender.isPremium,
            timestamp: new Date().toISOString(),
          };

          io.to(partnerId).emit("chat-message", msgPayload);

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              ok: true,
              message: { ...msgPayload, isMe: true },
              remainingFreePics: sender.isPremium ? null : 0,
            })
          );
        } catch (err) {
          console.error("Chat image upload failed:", err);
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Failed to upload image." }));
        }
      });
      return;
    }

    // 3. Delete all stored images sent by a Pro user
    if (req.method === "POST" && req.url === "/api/delete-user-images") {
      let body = "";
      req.on("data", (chunk) => {
        body += chunk;
      });
      req.on("end", async () => {
        try {
          const { socketId, userId } = JSON.parse(body || "{}");
          const activeUser = socketId ? activeUsers.get(socketId) : null;
          const targetUserId = activeUser?.userId || userId;

          if (!targetUserId) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "User session not found." }));
            return;
          }

          if (activeUser && !activeUser.isPremium) {
            res.writeHead(403, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Pro membership required." }));
            return;
          }

          const deletedCount = await deleteAllProUploadsForUser(targetUserId);

          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true, deletedCount }));
        } catch (err) {
          console.error("Failed to delete user images:", err);
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Failed to delete stored photos." }));
        }
      });
      return;
    }




    handler(req, res);
  });

  const io = new Server(httpServer, { cors: { origin: "*" } });

  const broadcastOnlineCount = () => {
    io.emit("online-count", activeUsers.size);
  };

function endActivePair(socketId, reason = "partner-left") {
  const partnerId = activePairs.get(socketId);
  cleanupEphemeralFilesForSocket(socketId);
  if (partnerId) {
    cleanupEphemeralFilesForSocket(partnerId);
    activePairs.delete(socketId);
    activePairs.delete(partnerId);
    io.to(partnerId).emit("session-ended", { reason });
  }
}

  io.on("connection", async (socket) => {
    const autoUsername = generateUniqueUsername();
    const detectedServerCountry = await resolveClientCountry(socket);

    if (socket.disconnected) {
      takenUsernames.delete(autoUsername.toLowerCase());
      return;
    }

    const defaultProfile = {
      socketId: socket.id,
      userId: `guest_socket_${socket.id}`,
      username: autoUsername,
      email: null,
      isAccount: false,
      isPremium: false,
      country: detectedServerCountry || "US",
      countryDetected: Boolean(detectedServerCountry),
      gender: "unspecified",
      interests: [],
      prefCountries: [],
      nonPrefCountries: [],
      genderFilter: "any",
      friends: [],
      blocked: [],
    };

    activeUsers.set(socket.id, defaultProfile);
    userSockets.set(autoUsername.toLowerCase(), socket.id);
    userIdSockets.set(defaultProfile.userId, socket.id);
    socket.emit("profile-initialized", defaultProfile);
    broadcastOnlineCount();

    // Real-time Typing Indicator
    socket.on("typing", (isTyping) => {
      const partnerId = activePairs.get(socket.id);
      if (partnerId) {
        io.to(partnerId).emit("partner-typing", Boolean(isTyping));
      }
    });

    // Real-time Mute Indicator
    socket.on("mute-state", (muted) => {
      const partnerId = activePairs.get(socket.id);
      if (partnerId) {
        io.to(partnerId).emit("partner-muted", Boolean(muted));
      }
    });

    socket.on("update-profile", (updates) => {
      const current = activeUsers.get(socket.id);
      if (!current) return;

      const oldUsername = current.username;
      const oldUserId = current.userId;

      if (updates.username && updates.username !== current.username) {
        const cleanName = updates.username.trim().replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20);
        if (cleanName.length >= 3 && !takenUsernames.has(cleanName.toLowerCase())) {
          takenUsernames.delete(current.username.toLowerCase());
          userSockets.delete(current.username.toLowerCase());
          takenUsernames.add(cleanName.toLowerCase());
          userSockets.set(cleanName.toLowerCase(), socket.id);
          current.username = cleanName;
        } else {
          socket.emit("username-error", "Username taken or invalid (3-20 alphanumeric chars).");
        }
      }

      const maxCountries = (updates.isPremium ?? current.isPremium) ? 250 : 3;
      if (Array.isArray(updates.prefCountries)) current.prefCountries = updates.prefCountries.slice(0, maxCountries);
      if (Array.isArray(updates.nonPrefCountries)) current.nonPrefCountries = updates.nonPrefCountries.slice(0, maxCountries);

      // Prevent fallback "US" from overwriting a real server-detected country
      if (
        updates.country === "US" &&
        current.countryDetected &&
        current.country !== "US" &&
        !updates.manualCountry
      ) {
        delete updates.country;
      }

      const allowedKeys = ["country", "gender", "interests", "genderFilter", "isPremium", "email", "isAccount", "userId", "friends"];
      for (const key of allowedKeys) {
        if (updates[key] !== undefined) current[key] = updates[key];
      }

      activeUsers.set(socket.id, current);
      userSockets.set(current.username.toLowerCase(), socket.id);
      if (current.userId) {
        if (oldUserId && oldUserId !== current.userId && userIdSockets.get(oldUserId) === socket.id) {
          userIdSockets.delete(oldUserId);
        }
        userIdSockets.set(current.userId, socket.id);
        recordUniqueUser(current.userId);
      }
      socket.emit("profile-updated", current);

      // Sync new display name to online friends by permanent userId
      if (current.username !== oldUsername && Array.isArray(current.friends)) {
        for (const friend of current.friends) {
          const fId = typeof friend === "object" ? friend.userId : null;
          const fName = typeof friend === "object" ? friend.username : friend;
          const fSocketId = (fId && userIdSockets.get(fId)) || (fName && userSockets.get(fName.toLowerCase()));
          if (fSocketId) {
            io.to(fSocketId).emit("friend-renamed", {
              userId: current.userId,
              oldUsername,
              newUsername: current.username,
            });
          }
        }
      }

      // Resume an interrupted call if this user reconnected within the 30s grace window
      const reconnectKey =
        (current.userId && pendingReconnects.has(current.userId) && current.userId) ||
        (current.username && pendingReconnects.has(current.username.toLowerCase()) && current.username.toLowerCase());

      if (reconnectKey) {
        const pending = pendingReconnects.get(reconnectKey);
        pendingReconnects.delete(reconnectKey);
        clearTimeout(pending.timer);

        const waitingUser = activeUsers.get(pending.waitingSocketId);
        if (waitingUser && !activePairs.has(waitingUser.socketId)) {
          removeFromQueue(socket.id);
          removeFromQueue(waitingUser.socketId);

          activePairs.set(waitingUser.socketId, socket.id);
          activePairs.set(socket.id, waitingUser.socketId);

          io.to(waitingUser.socketId).emit("partner-reconnected", {
            role: "caller",
            partner: {
              userId: current.userId,
              username: current.username,
              country: current.country,
              isPremium: current.isPremium,
              interests: current.interests,
            },
          });

          socket.emit("match-found", {
            role: "callee",
            partner: {
              userId: waitingUser.userId,
              username: waitingUser.username,
              country: waitingUser.country,
              isPremium: waitingUser.isPremium,
              interests: waitingUser.interests,
            },
          });
        }
      }
    });

socket.on("find-match", () => {
      cancelPendingReconnectForSocket(socket.id);
      endActivePair(socket.id, "skipped");
      removeFromQueue(socket.id);

      const me = activeUsers.get(socket.id);
      if (!me) return;

      let matchedPartner = null;
      let matchMode = "filtered";

      // Pass 1: Strict filter match (country, gender, interests, blocks)
      for (let i = 0; i < waitingQueue.length; i++) {
        const candidateId = waitingQueue[i];
        const candidate = activeUsers.get(candidateId);
        if (isCompatible(me, candidate)) {
          waitingQueue.splice(i, 1);
          matchedPartner = candidate;
          break;
        }
      }

      // Pass 2: Fallback to a random waiting user (still respecting block lists)
      if (!matchedPartner && waitingQueue.length > 0) {
        const fallbackIndices = [];
        for (let i = 0; i < waitingQueue.length; i++) {
          const candidate = activeUsers.get(waitingQueue[i]);
          if (
            candidate &&
            candidate.socketId !== me.socketId &&
            !me.blocked?.includes(candidate.userId) &&
            !candidate.blocked?.includes(me.userId)
          ) {
            fallbackIndices.push(i);
          }
        }

        if (fallbackIndices.length > 0) {
          const randomPick = fallbackIndices[Math.floor(Math.random() * fallbackIndices.length)];
          const [pickedId] = waitingQueue.splice(randomPick, 1);
          matchedPartner = activeUsers.get(pickedId);
          matchMode = "random-fallback";
        }
      }

      if (matchedPartner) {
        activePairs.set(socket.id, matchedPartner.socketId);
        activePairs.set(matchedPartner.socketId, socket.id);

        socket.emit("match-found", {
          role: "caller",
          matchMode,
          partner: {
            userId: matchedPartner.userId,
            username: matchedPartner.username,
            country: matchedPartner.country,
            isPremium: matchedPartner.isPremium,
            interests: matchedPartner.interests,
          },
        });

        io.to(matchedPartner.socketId).emit("match-found", {
          role: "callee",
          matchMode,
          partner: {
            userId: me.userId,
            username: me.username,
            country: me.country,
            isPremium: me.isPremium,
            interests: me.interests,
          },
        });
      } else {
        waitingQueue.push(socket.id);
        socket.emit("searching");
      }
    });

    socket.on("stop-search", () => {
      cancelPendingReconnectForSocket(socket.id);
      removeFromQueue(socket.id);
      endActivePair(socket.id, "partner-ended");
    });

    socket.on("webrtc-offer", (offer) => {
      const partnerId = activePairs.get(socket.id);
      if (partnerId) io.to(partnerId).emit("webrtc-offer", offer);
    });

    socket.on("webrtc-answer", (answer) => {
      const partnerId = activePairs.get(socket.id);
      if (partnerId) io.to(partnerId).emit("webrtc-answer", answer);
    });

    socket.on("webrtc-ice-candidate", (candidate) => {
      const partnerId = activePairs.get(socket.id);
      if (partnerId) io.to(partnerId).emit("webrtc-ice-candidate", candidate);
    });

    socket.on("chat-message", (text) => {
      const partnerId = activePairs.get(socket.id);
      const sender = activeUsers.get(socket.id);
      if (!partnerId || !sender || typeof text !== "string") return;
      const cleanText = text.trim().slice(0, 1000);
      if (!cleanText) return;

      io.to(partnerId).emit("chat-message", {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: sender.username,
        isPremium: sender.isPremium,
        text: cleanText,
        timestamp: new Date().toISOString(),
      });
    });

    // In-call friend request
    socket.on("friend-request", () => {
      const partnerId = activePairs.get(socket.id);
      const sender = activeUsers.get(socket.id);
      if (partnerId && sender) {
        io.to(partnerId).emit("friend-request-received", {
          userId: sender.userId,
          username: sender.username,
          isPremium: sender.isPremium,
        });
      }
    });

    // Send friend request from Call History
    socket.on("friend-request-by-username", ({ targetUsername }) => {
      const sender = activeUsers.get(socket.id);
      if (!sender || !targetUsername) return;
      const targetSocketId = userSockets.get(targetUsername.toLowerCase());
      if (targetSocketId && targetSocketId !== socket.id) {
        io.to(targetSocketId).emit("friend-request-received", {
          userId: sender.userId,
          username: sender.username,
          isPremium: sender.isPremium,
        });
        socket.emit("history-feedback", {
          type: "success",
          text: `Friend request sent to ${targetUsername}`,
        });
      } else {
        socket.emit("history-feedback", {
          type: "error",
          text: `${targetUsername} is currently offline`,
        });
      }
    });

    // Accept friend request (stores { userId, username })
    socket.on("friend-accept", (payload) => {
      const accepter = activeUsers.get(socket.id);
      if (!accepter) return;

      let requesterSocketId = activePairs.get(socket.id);
      if (payload?.userId && userIdSockets.has(payload.userId)) {
        requesterSocketId = userIdSockets.get(payload.userId);
      } else if (payload?.username) {
        const byName = userSockets.get(payload.username.toLowerCase());
        if (byName) requesterSocketId = byName;
      }

      const requester = requesterSocketId ? activeUsers.get(requesterSocketId) : null;
      if (requester) {
        const hasFriend = (list, target) =>
          (list || []).some((f) =>
            typeof f === "object"
              ? f.userId === target.userId
              : f.toLowerCase() === target.username.toLowerCase()
          );

        if (!hasFriend(accepter.friends, requester)) {
          accepter.friends.push({ userId: requester.userId, username: requester.username });
        }
        if (!hasFriend(requester.friends, accepter)) {
          requester.friends.push({ userId: accepter.userId, username: accepter.username });
        }

        socket.emit("friend-added", {
          userId: requester.userId,
          username: requester.username,
          isPremium: requester.isPremium,
        });
        io.to(requester.socketId).emit("friend-added", {
          userId: accepter.userId,
          username: accepter.username,
          isPremium: accepter.isPremium,
        });
      }
    });

    // Unfriend user by userId or username
    socket.on("unfriend-user", ({ targetUserId, targetUsername }) => {
      const me = activeUsers.get(socket.id);
      if (!me || (!targetUserId && !targetUsername)) return;

      me.friends = (me.friends || []).filter((f) => {
        if (typeof f === "object") {
          return targetUserId ? f.userId !== targetUserId : f.username.toLowerCase() !== targetUsername?.toLowerCase();
        }
        return f.toLowerCase() !== targetUsername?.toLowerCase();
      });
      socket.emit("friend-removed", { userId: targetUserId, username: targetUsername });

      const targetSocketId =
        (targetUserId && userIdSockets.get(targetUserId)) ||
        (targetUsername && userSockets.get(targetUsername.toLowerCase()));
      const targetUser = targetSocketId ? activeUsers.get(targetSocketId) : null;
      if (targetUser) {
        targetUser.friends = (targetUser.friends || []).filter((f) => {
          if (typeof f === "object") {
            return f.userId !== me.userId && f.username.toLowerCase() !== me.username.toLowerCase();
          }
          return f.toLowerCase() !== me.username.toLowerCase();
        });
        io.to(targetSocketId).emit("friend-removed", { userId: me.userId, username: me.username });
      }
    });

    // Direct Recall by permanent userId (with username fallback)
    socket.on("recall-user", ({ targetUserId, targetUsername }) => {
      const caller = activeUsers.get(socket.id);
      if (!caller || (!targetUserId && !targetUsername)) return;

      if (activePairs.has(socket.id)) {
        socket.emit("history-feedback", {
          type: "error",
          text: "End your current call before recalling.",
        });
        return;
      }

      const targetSocketId =
        (targetUserId && userIdSockets.get(targetUserId)) ||
        (targetUsername && userSockets.get(targetUsername.toLowerCase()));
      const targetUser = targetSocketId ? activeUsers.get(targetSocketId) : null;
      const displayName = targetUser?.username || targetUsername || "User";

      if (!targetSocketId || targetSocketId === socket.id) {
        socket.emit("history-feedback", {
          type: "error",
          text: `${displayName} is currently offline`,
        });
        return;
      }

      if (activePairs.has(targetSocketId)) {
        socket.emit("history-feedback", {
          type: "error",
          text: `${displayName} is busy in another call`,
        });
        return;
      }

      io.to(targetSocketId).emit("incoming-recall", {
        fromSocketId: socket.id,
        userId: caller.userId,
        username: caller.username,
        country: caller.country,
        isPremium: caller.isPremium,
      });

      socket.emit("history-feedback", {
        type: "success",
        text: `Calling ${displayName}...`,
      });
    });

    // Accept Direct Recall
    socket.on("accept-recall", ({ fromSocketId }) => {
      const receiver = activeUsers.get(socket.id);
      const caller = activeUsers.get(fromSocketId);
      if (!receiver || !caller || activePairs.has(socket.id) || activePairs.has(fromSocketId)) return;

      removeFromQueue(socket.id);
      removeFromQueue(fromSocketId);

      activePairs.set(fromSocketId, socket.id);
      activePairs.set(socket.id, fromSocketId);

      io.to(fromSocketId).emit("match-found", {
        role: "caller",
        partner: {
          userId: receiver.userId,
          username: receiver.username,
          country: receiver.country,
          isPremium: receiver.isPremium,
          interests: receiver.interests,
        },
      });

      io.to(socket.id).emit("match-found", {
        role: "callee",
        partner: {
          userId: caller.userId,
          username: caller.username,
          country: caller.country,
          isPremium: caller.isPremium,
          interests: caller.interests,
        },
      });
    });

    socket.on("block-partner", () => {
      const partnerId = activePairs.get(socket.id);
      const me = activeUsers.get(socket.id);
      const partner = partnerId ? activeUsers.get(partnerId) : null;
      if (me && partner) {
        if (!me.blocked.includes(partner.userId)) me.blocked.push(partner.userId);
        socket.emit("profile-updated", me);
        endActivePair(socket.id, "blocked");
      }
    });

    socket.on("disconnect", () => {
      removeFromQueue(socket.id);
      cancelPendingReconnectForSocket(socket.id);

      const partnerId = activePairs.get(socket.id);
      const user = activeUsers.get(socket.id);

      if (user) {
        takenUsernames.delete(user.username.toLowerCase());
        if (userSockets.get(user.username.toLowerCase()) === socket.id) {
          userSockets.delete(user.username.toLowerCase());
        }
        if (user.userId && userIdSockets.get(user.userId) === socket.id) {
          userIdSockets.delete(user.userId);
        }
      }
      activeUsers.delete(socket.id);

      const reconnectKey = user?.userId || user?.username?.toLowerCase();

      // Trigger 30s grace window on unexpected disconnect (supports both guests and accounts)
      if (partnerId && reconnectKey && activeUsers.has(partnerId)) {
        activePairs.delete(socket.id);
        activePairs.delete(partnerId);

        io.to(partnerId).emit("partner-reconnecting", { seconds: 30 });

        const timer = setTimeout(() => {
          pendingReconnects.delete(reconnectKey);
          if (activeUsers.has(partnerId)) {
            io.to(partnerId).emit("session-ended", { reason: "partner-offline" });
          }
        }, 30000);

        pendingReconnects.set(reconnectKey, {
          timer,
          waitingSocketId: partnerId,
          disconnectedUser: user,
        });
      } else if (partnerId) {
        endActivePair(socket.id, "disconnected");
      }

      broadcastOnlineCount();
    });
  });

  httpServer.listen(port, hostname, () => {
    console.log(`> Talk2Air ready on http://localhost:${port}`);
  });
});