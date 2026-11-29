export const FALLBACK_COUNTRIES = [
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "IN", name: "India", flag: "🇮🇳" },
  { code: "BD", name: "Bangladesh", flag: "🇧🇩" },
  { code: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "JP", name: "Japan", flag: "🇯🇵" },
  { code: "KR", name: "South Korea", flag: "🇰🇷" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
];

export const INTEREST_TAGS = [
  "English Practice",
  "Gaming",
  "Coding & Tech",
  "Music",
  "Movies & Anime",
  "Travel",
  "Startups",
  "Study Buddy",
];

export const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    {
      urls: "turn:65.20.81.30:3478",
      username: "voxuser",
      credential: "strong@123",
    },
  ],
};

// Convert 2-letter ISO code (e.g., "BD") to flag emoji ("🇧🇩")
export function codeToFlag(code) {
  if (!code || code.length !== 2) return "🌍";
  return code
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

// Fetch all ~250 countries from free REST Countries API with localStorage cache
export async function fetchAllCountries() {
  try {
    const cached = localStorage.getItem("Talk2Air_countries_v1");
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 50) return parsed;
    }

    const res = await fetch("https://restcountries.com/v3.1/all?fields=name,cca2,flag");
    if (!res.ok) throw new Error("Failed to load countries");
    const data = await res.json();

    const formatted = data
      .filter((item) => item.cca2 && item.name?.common)
      .map((item) => ({
        code: item.cca2.toUpperCase(),
        name: item.name.common,
        flag: item.flag || codeToFlag(item.cca2),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    localStorage.setItem("Talk2Air_countries_v1", JSON.stringify(formatted));
    return formatted;
  } catch {
    return FALLBACK_COUNTRIES;
  }
}

// Auto-detect visitor country with multi-provider fallback + localStorage cache
export async function detectUserCountry() {
  const cached =
    typeof window !== "undefined" ? localStorage.getItem("Talk2Air_detected_country") : null;

  const endpoints = [
    {
      url: "https://ipwho.is/",
      parse: (d) => (d?.success ? d?.country_code : null),
    },
    {
      url: "https://api.country.is/",
      parse: (d) => d?.country,
    },
    {
      url: "https://ipapi.co/json/",
      parse: (d) => d?.country_code,
    },
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = await res.json();
        const code = ep.parse(data);
        if (typeof code === "string" && code.length === 2) {
          const upper = code.toUpperCase();
          if (typeof window !== "undefined") {
            localStorage.setItem("Talk2Air_detected_country", upper);
          }
          return upper;
        }
      }
    } catch {
      // Try next IP provider
    }
  }

  return cached || "US";
}