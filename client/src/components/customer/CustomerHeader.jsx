import React from 'react'
import { FoodMark } from '../ui/StatusPill'

export default function CustomerHeader({
  restaurant,
  table,
  isTableValid,
  lang,
  onToggleLang,
  searchQuery,
  onSearchChange,
  vegOnly,
  onToggleVegOnly,
  headerRef,
}) {
  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 bg-[#F8F6F2]/95 backdrop-blur-md border-b border-stone-200/80 shadow-2xs transition-all"
    >
      {/* ── Top Bar: Identity & Table & Lang ── */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-2.5">
        {/* Left: Restaurant Identity */}
        <div className="flex items-center gap-2.5 min-w-0">
          {restaurant?.logoUrl ? (
            <img
              src={restaurant.logoUrl}
              alt={restaurant.name}
              className="w-11 h-11 rounded-2xl object-contain bg-white border border-stone-200 p-0.5 shrink-0 shadow-xs"
            />
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 via-amber-500 to-orange-600 text-white font-black flex items-center justify-center text-lg shrink-0 shadow-md shadow-orange-500/20">
              {restaurant?.name?.charAt(0) || '🍽️'}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-black text-sm sm:text-base text-stone-900 truncate leading-snug tracking-tight">
              {restaurant?.name || 'TableTap Cafe'}
            </h1>
            <p className="text-[11px] text-amber-900/80 font-bold flex items-center gap-1">
              <span>✨</span>
              <span>{lang === 'hi' ? 'डिजिटल मेन्यू • लाइव ऑर्डर' : 'Dine-in • Live Ordering'}</span>
            </p>
          </div>
        </div>

        {/* Right: Table Chip & Language Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          {table?.number ? (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black border transition-colors shadow-2xs ${
                isTableValid
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-950'
                  : 'bg-stone-100 border-stone-200 text-stone-600'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isTableValid ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
              <span>{lang === 'hi' ? `टेबल ${table.number}` : `Table ${table.number}`}</span>
            </div>
          ) : null}

          {/* Language Toggle (Min 44px Touch Target) */}
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[44px] min-w-[44px] px-2.5 py-2 rounded-2xl text-xs font-extrabold border border-stone-200/90 bg-white hover:bg-stone-50 text-stone-700 transition-colors flex items-center justify-center cursor-pointer select-none shadow-2xs"
            aria-label={lang === 'en' ? 'Switch to Hindi' : 'Switch to English'}
          >
            {lang === 'en' ? (
              <span>
                <strong className="text-orange-600 font-black">EN</strong> / हि
              </span>
            ) : (
              <span>
                EN / <strong className="text-orange-600 font-black">हि</strong>
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Search & Filter Controls Bar ── */}
      <div className="px-4 pb-3 pt-1 flex items-center gap-2.5">
        {/* Search Field */}
        <div className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              lang === 'hi'
                ? 'व्यंजन खोजें... (उदा. पनीर, चाय, पिज्जा)'
                : 'Search dishes... (e.g. Paneer, Chai, Burger)'
            }
            className="w-full min-h-[44px] pl-10 pr-9 py-2 bg-white border border-stone-200 rounded-2xl text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none transition-all shadow-2xs"
          />
          {/* Magnifying Glass SVG */}
          <svg
            className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35M16.65 11a5.65 5.65 0 11-11.3 0 5.65 5.65 0 0111.3 0z"
            />
          </svg>
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-400 hover:text-stone-600 text-xs cursor-pointer"
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* "Veg only" Switch Button (Green when ON, min 44px touch target) */}
        <button
          type="button"
          onClick={onToggleVegOnly}
          className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center gap-2 transition-all cursor-pointer shrink-0 select-none shadow-2xs ${
            vegOnly
              ? 'bg-emerald-50 text-emerald-950 border-emerald-500 font-black shadow-xs ring-1 ring-emerald-500/40'
              : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200 font-bold'
          }`}
          aria-pressed={vegOnly}
          aria-label={lang === 'hi' ? 'केवल शाकाहारी' : 'Veg Only Filter'}
        >
          <FoodMark isVeg={true} size="sm" />
          <span className="text-xs">{lang === 'hi' ? 'शुद्ध शाकाहारी' : 'Veg only'}</span>
          <span
            className={`w-7 h-4 rounded-full flex items-center p-0.5 transition-colors ${
              vegOnly ? 'bg-[#0F8A3B] justify-end' : 'bg-stone-300 justify-start'
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
          </span>
        </button>
      </div>
    </header>
  )
}
