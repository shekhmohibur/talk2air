"use client";

import { useMemo, useState } from "react";
import { X, Globe, Target, Crown, Users } from "lucide-react";
import { INTEREST_TAGS } from "@/lib/constants";

export default function FilterDrawer({
  open,
  onClose,
  profile,
  countries,
  countryMap,
  onUpdateProfile,
  onOpenUpgrade,
}) {
  const [prefQuery, setPrefQuery] = useState("");
  const [nonPrefQuery, setNonPrefQuery] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);

  const prefList = profile?.prefCountries || [];
  const nonPrefList = profile?.nonPrefCountries || [];
  const maxCountries = profile?.isPremium ? 250 : 3;

  const prefSuggestions = useMemo(() => {
    const q = prefQuery.trim().toLowerCase();
    if (!q) return [];
    return countries
      .filter((c) => !prefList.includes(c.code) && (c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [countries, prefQuery, prefList]);

  const nonPrefSuggestions = useMemo(() => {
    const q = nonPrefQuery.trim().toLowerCase();
    if (!q) return [];
    return countries
      .filter(
        (c) => !nonPrefList.includes(c.code) && (c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [countries, nonPrefQuery, nonPrefList]);

  if (!open || !profile) return null;

  const triggerSaved = () => {
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  };

  const addCountry = (code, type) => {
    if (type === "pref") {
      if (prefList.length >= maxCountries) return;
      const updatedPref = [...prefList, code];
      const updatedNonPref = nonPrefList.filter((c) => c !== code);
      onUpdateProfile({ prefCountries: updatedPref, nonPrefCountries: updatedNonPref });
      setPrefQuery("");
    } else {
      if (nonPrefList.length >= maxCountries) return;
      const updatedNonPref = [...nonPrefList, code];
      const updatedPref = prefList.filter((c) => c !== code);
      onUpdateProfile({ prefCountries: updatedPref, nonPrefCountries: updatedNonPref });
      setNonPrefQuery("");
    }
    triggerSaved();
  };

  const removeCountry = (code, type) => {
    if (type === "pref") {
      onUpdateProfile({ prefCountries: prefList.filter((c) => c !== code) });
    } else {
      onUpdateProfile({ nonPrefCountries: nonPrefList.filter((c) => c !== code) });
    }
    triggerSaved();
  };

  const toggleInterest = (tag) => {
    if (!profile.isPremium) {
      onOpenUpgrade?.();
      return;
    }
    const current = profile.interests || [];
    const updated = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
    onUpdateProfile({ interests: updated });
    triggerSaved();
  };

  return (
    <>
      {/* Click outside to close */}
      <div onClick={onClose} className="fixed inset-0 top-14 z-30 bg-black/60 backdrop-blur-[2px]" />

      {/* Sleek Obsidian Slide-Over Drawer */}
      <aside className="fixed left-0 top-14 bottom-0 z-40 w-[295px] sm:w-[330px] bg-[#0D1017] border-r border-white/[0.08] overflow-y-auto overscroll-contain p-4 space-y-5 shadow-2xl">
        {/* Your Gender Only (Own Country is strictly IP-locked, no selector) */}
        <div className="pb-3.5 border-b border-white/[0.08]">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
            Your Gender
          </label>
          <select
            value={profile.gender || "unspecified"}
            onChange={(e) => {
              onUpdateProfile({ gender: e.target.value });
              triggerSaved();
            }}
            className="w-full bg-[#151A26] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
          >
            <option value="unspecified">Prefer not to say</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </div>

        {/* PARTNER GENDER FILTER */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" /> Partner Gender
            </span>
            {!profile.isPremium && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
                <Crown className="w-2.5 h-2.5 fill-amber-300" /> Pro
              </span>
            )}
          </div>

          <div
            onClick={() => {
              if (!profile.isPremium) onOpenUpgrade?.();
            }}
            className={`bg-[#151A26] rounded-2xl p-3.5 space-y-2.5 border border-white/[0.07] ${
              !profile.isPremium ? "cursor-pointer hover:border-amber-400/40 transition" : ""
            }`}
          >
            {[
              { value: "any", label: "Both (Everyone)" },
              { value: "female", label: "Female ♀" },
              { value: "male", label: "Male ♂" },
            ].map((opt) => (
              <label
                key={opt.value}
                className={`flex items-center gap-2.5 text-xs ${
                  !profile.isPremium && opt.value !== "any"
                    ? "opacity-50 pointer-events-none text-zinc-400"
                    : "cursor-pointer text-zinc-100"
                }`}
              >
                <input
                  type="radio"
                  name="genderFilter"
                  disabled={!profile.isPremium && opt.value !== "any"}
                  checked={(profile.genderFilter || "any") === opt.value}
                  onChange={() => {
                    onUpdateProfile({ genderFilter: opt.value });
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-indigo-500"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* COUNTRY FILTERS (3 Free Preferred + 3 Free Non-Preferred) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" /> Match Countries
            </span>
            <span className="text-[11px] text-zinc-400">
              {profile.isPremium ? "Unlimited Pro" : "3 Free each"}
            </span>
          </div>

          {/* Preferred Countries */}
          <div className="bg-[#151A26] rounded-2xl p-3.5 space-y-2 border border-white/[0.07]">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span className="font-medium">Preferred Countries</span>
              <span className="text-emerald-400 font-bold">
                {prefList.length}/{profile.isPremium ? "∞" : "3"}
              </span>
            </div>

            {prefList.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {prefList.map((code) => {
                  const item = countryMap.get(code);
                  return (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-semibold"
                    >
                      <span>{item?.name || code}</span>
                      <button onClick={() => removeCountry(code, "pref")} className="hover:text-white">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <input
              type="text"
              value={prefQuery}
              onChange={(e) => setPrefQuery(e.target.value)}
              disabled={prefList.length >= maxCountries}
              placeholder={prefList.length >= maxCountries ? "3/3 Free limit reached" : "Type country name..."}
              className="w-full bg-[#090B10] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none border border-white/[0.06] focus:border-emerald-500/50 disabled:opacity-50"
            />

            {prefSuggestions.length > 0 && (
              <div className="bg-[#090B10] border border-white/[0.1] rounded-xl overflow-hidden divide-y divide-white/[0.06]">
                {prefSuggestions.map((c) => (
                  <button
                    key={c.code}
                    onClick={() => addCountry(c.code, "pref")}
                    className="w-full text-left px-3 py-2 text-xs text-zinc-200 hover:bg-emerald-500/20 flex items-center justify-between"
                  >
                    <span>{c.name}</span>
                    <span className="text-[10px] text-zinc-500">{c.code}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Non-Preferred (Excluded) Countries */}
          <div className="bg-[#151A26] rounded-2xl p-3.5 space-y-2 border border-white/[0.07]">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span className="font-medium">Non-Preferred Countries</span>
              <span className="text-rose-400 font-bold">
                {nonPrefList.length}/{profile.isPremium ? "∞" : "3"}
              </span>
            </div>

            {nonPrefList.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {nonPrefList.map((code) => {
                  const item = countryMap.get(code);
                  return (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-semibold"
                    >
                      <span>{item?.name || code}</span>
                      <button onClick={() => removeCountry(code, "nonPref")} className="hover:text-white">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <input
              type="text"
              value={nonPrefQuery}
              onChange={(e) => setNonPrefQuery(e.target.value)}
              disabled={nonPrefList.length >= maxCountries}
              placeholder={nonPrefList.length >= maxCountries ? "3/3 Free limit reached" : "Type country to exclude..."}
              className="w-full bg-[#090B10] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none border border-white/[0.06] focus:border-rose-500/50 disabled:opacity-50"
            />

            {nonPrefSuggestions.length > 0 && (
              <div className="bg-[#090B10] border border-white/[0.1] rounded-xl overflow-hidden divide-y divide-white/[0.06]">
                {nonPrefSuggestions.map((c) => (
                  <button
                    key={c.code}
                    onClick={() => addCountry(c.code, "nonPref")}
                    className="w-full text-left px-3 py-2 text-xs text-zinc-200 hover:bg-rose-500/20 flex items-center justify-between"
                  >
                    <span>{c.name}</span>
                    <span className="text-[10px] text-zinc-500">{c.code}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* INTERESTS */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-indigo-400" /> Interests
            </span>
            {!profile.isPremium && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
                <Crown className="w-2.5 h-2.5 fill-amber-300" /> Pro
              </span>
            )}
          </div>

          <div className="bg-[#151A26] rounded-2xl p-3.5 space-y-2.5 border border-white/[0.07]">
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_TAGS.map((tag) => {
                const active = (profile.interests || []).includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterest(tag)}
                    className={`px-2.5 py-1 rounded-full text-xs border transition ${
                      !profile.isPremium
                        ? "opacity-55 bg-[#090B10] border-white/[0.06] text-zinc-400 hover:border-amber-400/40"
                        : active
                        ? "bg-indigo-600 border-indigo-400 text-white font-semibold"
                        : "bg-[#090B10] border-white/[0.08] text-zinc-300 hover:border-white/[0.2]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Done / Saved Button */}
        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
        >
          {savedFlash ? "Saved ✓" : "Done"}
        </button>

        {/* Filter Rules Summary */}
        <div className="space-y-2 text-[11px] text-zinc-400 leading-relaxed pt-2 border-t border-white/[0.07]">
          <p>
            <strong className="text-zinc-200">Preferred Countries:</strong> Matches you only with users from your
            selected countries.
          </p>
          <p>
            <strong className="text-zinc-200">Non-Preferred Countries:</strong> Excludes users from those countries.
          </p>
          <p>
            <strong className="text-zinc-200">No Filters:</strong> Leaving fields empty connects you globally.
          </p>
        </div>
      </aside>
    </>
  );
}