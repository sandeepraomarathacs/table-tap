import React, { useState, useEffect } from 'react'

export default function CartBar({
  cartItemCount = 0,
  cartTotal = 0,
  onOpenCart,
  lang = 'en',
}) {
  const [bump, setBump] = useState(false)

  // Trigger bump on count or price changes
  useEffect(() => {
    if (cartItemCount > 0) {
      setBump(true)
      const timer = setTimeout(() => setBump(false), 220)
      return () => clearTimeout(timer)
    }
  }, [cartItemCount, cartTotal])

  if (cartItemCount === 0) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 p-3 sm:pb-4 pointer-events-none animate-slide-up">
      <div className="max-w-xl mx-auto pointer-events-auto bg-gradient-to-r from-orange-600 via-orange-500 to-amber-600 text-white rounded-2xl sm:rounded-3xl p-3 sm:p-3.5 shadow-2xl shadow-orange-600/35 border border-white/20 flex items-center justify-between gap-3">
        {/* Left summary with bump */}
        <div
          className={`flex items-center gap-3 transition-transform duration-200 ${
            bump ? 'animate-bump scale-102' : ''
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0 border border-white/20">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-base sm:text-lg text-white tabular-nums tracking-tight">
                ₹{cartTotal}
              </span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/25 text-white font-extrabold uppercase tracking-wider">
                {cartItemCount} {lang === 'hi' ? 'आइटम' : cartItemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            <span className="text-[10px] text-orange-100 font-medium block leading-tight">
              {lang === 'hi' ? 'कर शामिल • तुरंत किचन ऑर्डर' : 'Taxes included • Live Kitchen'}
            </span>
          </div>
        </div>

        {/* View Cart Button */}
        <button
          type="button"
          onClick={onOpenCart}
          className="min-h-[44px] px-5 bg-white text-orange-600 hover:bg-orange-50 active:scale-95 font-black rounded-xl text-xs sm:text-sm transition-all shadow-md flex items-center gap-2 cursor-pointer select-none tracking-wider uppercase shrink-0"
        >
          <span>{lang === 'hi' ? 'ऑर्डर देखें' : 'View Cart'}</span>
          <span className="font-bold text-base">→</span>
        </button>
      </div>
    </div>
  )
}
