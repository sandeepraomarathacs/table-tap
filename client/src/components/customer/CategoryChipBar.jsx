import React, { useState } from 'react'
import BottomSheet from '../ui/BottomSheet'

const getCategoryIcon = (catName = '') => {
  const c = catName.toLowerCase()
  if (c.includes('drink') || c.includes('coffee') || c.includes('chai') || c.includes('tea') || c.includes('beverage')) return '☕'
  if (c.includes('starter') || c.includes('snack') || c.includes('appetizer')) return '🥟'
  if (c.includes('curry') || c.includes('sabzi') || c.includes('dal') || c.includes('main')) return '🍛'
  if (c.includes('roti') || c.includes('bread') || c.includes('naan') || c.includes('paratha')) return '🫓'
  if (c.includes('fast') || c.includes('street') || c.includes('pizza') || c.includes('burger')) return '🍕'
  if (c.includes('dessert') || c.includes('sweet') || c.includes('shake') || c.includes('ice')) return '🍨'
  if (c.includes('rice') || c.includes('biryani')) return '🍚'
  return '🍽️'
}

export default function CategoryChipBar({
  categories = [],
  selectedCategory = 'all',
  onSelectCategory,
  headerHeight = 110,
  lang = 'en',
  loc,
  hasCart = false,
}) {
  const [isMenuSheetOpen, setIsMenuSheetOpen] = useState(false)

  const handleChipClick = (catId) => {
    onSelectCategory(catId)
  }

  const handleSheetCategoryClick = (catId) => {
    setIsMenuSheetOpen(false)
    setTimeout(() => {
      onSelectCategory(catId)
    }, 50)
  }

  return (
    <>
      {/* ── Sticky Category Navigation Bar ── */}
      <nav
        style={{ top: `${headerHeight}px` }}
        className="sticky z-20 bg-[#F8F6F2]/95 backdrop-blur-md border-b border-stone-200/80 shadow-2xs px-4 py-2 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-smooth"
        aria-label="Category Navigation"
      >
        {/* All Items Pill */}
        <button
          type="button"
          onClick={() => handleChipClick('all')}
          className={`min-h-[40px] px-3.5 rounded-full text-xs font-black whitespace-nowrap shrink-0 transition-all cursor-pointer flex items-center gap-1.5 border ${
            selectedCategory === 'all'
              ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-transparent shadow-sm shadow-orange-500/25'
              : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200/90 shadow-2xs'
          }`}
        >
          <span>🍽️</span>
          <span>{lang === 'hi' ? 'सभी व्यंजन' : 'All Items'}</span>
        </button>

        {/* Category Specific Chips */}
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id
          const itemCount = cat.items?.length || 0
          const icon = getCategoryIcon(cat.name)

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleChipClick(cat.id)}
              className={`min-h-[40px] px-3.5 rounded-full text-xs font-black whitespace-nowrap shrink-0 transition-all cursor-pointer flex items-center gap-1.5 border ${
                isSelected
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-transparent shadow-sm shadow-orange-500/25'
                  : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200/90 shadow-2xs'
              }`}
            >
              <span>{icon}</span>
              <span>{loc ? loc(cat.name, cat.nameHi) : cat.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                  isSelected ? 'bg-black/20 text-white' : 'bg-stone-100 text-stone-600'
                }`}
              >
                {itemCount}
              </span>
            </button>
          )
        })}
      </nav>

      {/* ── Floating "Menu" Button (Above Cart Bar) ── */}
      <div
        className={`fixed right-4 z-30 transition-all duration-200 ${
          hasCart ? 'bottom-22 sm:bottom-24' : 'bottom-6 sm:bottom-8'
        }`}
      >
        <button
          type="button"
          onClick={() => setIsMenuSheetOpen(true)}
          className="min-h-[46px] px-4 py-2.5 bg-stone-900/95 hover:bg-stone-800 text-amber-300 rounded-full shadow-xl shadow-stone-900/30 border border-amber-500/30 flex items-center gap-2 cursor-pointer transition-transform active:scale-95 select-none"
          aria-label={lang === 'hi' ? 'मेनू श्रेणियां' : 'Menu categories'}
        >
          {/* Menu / Book SVG Icon */}
          <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          <span className="text-xs font-black tracking-wider uppercase text-white">
            {lang === 'hi' ? 'मेनू' : 'Menu'}
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
        </button>
      </div>

      {/* ── Category Quick Jump Bottom Sheet ── */}
      <BottomSheet
        isOpen={isMenuSheetOpen}
        onClose={() => setIsMenuSheetOpen(false)}
        title={lang === 'hi' ? 'मेनू श्रेणियां' : 'Menu Categories'}
        subtitle={
          lang === 'hi'
            ? 'किसी भी श्रेणी पर टैप करके तुरंत वहां पहुंचें'
            : 'Tap any section to jump directly'
        }
      >
        <div className="space-y-1.5 pb-4">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id
            const itemCount = cat.items?.length || 0
            const icon = getCategoryIcon(cat.name)

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSheetCategoryClick(cat.id)}
                className={`w-full p-3.5 rounded-2xl flex items-center justify-between text-left transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-orange-50 border-orange-200 text-orange-950 font-black'
                    : 'bg-white hover:bg-stone-50 border-stone-200/80 text-stone-800 font-bold'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">{icon}</span>
                  <div>
                    <span className="text-sm block">
                      {loc ? loc(cat.name, cat.nameHi) : cat.name}
                    </span>
                    <span className="text-[11px] text-stone-400 font-normal">
                      {itemCount}{' '}
                      {lang === 'hi'
                        ? 'व्यंजन'
                        : itemCount === 1
                        ? 'item'
                        : 'items'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-orange-500" />
                  )}
                  <span className="text-stone-400 text-xs">→</span>
                </div>
              </button>
            )
          })}
        </div>
      </BottomSheet>
    </>
  )
}
