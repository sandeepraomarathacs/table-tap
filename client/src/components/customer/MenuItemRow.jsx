import React, { useState } from 'react'
import { FoodMark } from '../ui/StatusPill'
import FoodPlaceholder from './FoodPlaceholder'
import { resolveImageUrl } from '../../utils/imageUrl'

export default function MenuItemRow({
  item,
  lang = 'en',
  loc,
  canOrder = true,
  isTableValid = true,
  cartQty = 0,
  onOpenSheet,
  onDirectAdd,
  onDirectUpdateQty,
}) {
  const [descExpanded, setDescExpanded] = useState(false)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [justBumped, setJustBumped] = useState(false)

  const isAvailable = item.isAvailable !== false
  const hasOptions = Boolean(item.hasSpiceLevel || (item.extras && item.extras.length > 0))

  // Pick thumbnail URL or standard imageUrl
  const rawImg = item.image?.thumbUrl || item.imageUrl
  const imgSrc = !imgError && rawImg ? resolveImageUrl(rawImg) : null

  // Trigger bump animation when cartQty changes
  const handleQtyChange = (newQty) => {
    setJustBumped(true)
    setTimeout(() => setJustBumped(false), 220)
    onDirectUpdateQty?.(item, newQty)
  }

  // Chillies count for spice level
  const renderSpice = () => {
    if (!item.hasSpiceLevel) return null
    let count = 2
    if (Array.isArray(item.spiceLevels)) {
      const levels = item.spiceLevels.map((s) => s.toLowerCase())
      if (levels.length === 1 && levels[0] === 'mild') count = 1
      else if (levels.includes('extra spicy') || levels.includes('very spicy') || (levels.includes('spicy') && levels.length >= 3)) count = 3
      else if (levels.length === 1 && levels[0] === 'spicy') count = 3
    }
    return (
      <span
        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200"
        title={`Spice: ${item.spiceLevels?.join(', ') || 'Customizable'}`}
      >
        <span>{'🌶️'.repeat(count)}</span>
      </span>
    )
  }

  const isLongDesc = (item.description || '').length > 85

  return (
    <article
      className={`relative bg-white rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 shadow-xs ${
        isAvailable
          ? 'border-stone-200/80 hover:border-orange-300 hover:shadow-sm'
          : 'border-stone-200/50 bg-stone-50/60 opacity-75'
      }`}
    >
      <div className="flex items-start justify-between gap-3.5">
        {/* ── Left Column: Dish Metadata ── */}
        <div className="flex-1 min-w-0 pr-1">
          {/* Top badges: Veg/Non-veg, Spice, Tags */}
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <FoodMark isVeg={item.isVeg} size="sm" />
            {renderSpice()}

            {hasOptions && isAvailable && (
              <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200/80 uppercase tracking-wider">
                {lang === 'hi' ? 'कस्टम विकल्प' : 'Customisable'}
              </span>
            )}

            {!isAvailable && (
              <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                {lang === 'hi' ? 'फ़िलहाल अनुपलब्ध' : 'Currently unavailable'}
              </span>
            )}
          </div>

          {/* Dish Name */}
          <h3 className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
            {loc ? loc(item.name, item.nameHi) : item.name}
          </h3>

          {/* Secondary name in Hindi mode */}
          {lang === 'hi' && item.name && item.name !== item.nameHi && (
            <p className="text-[11px] text-slate-400 font-normal leading-tight mt-0.5">
              {item.name}
            </p>
          )}

          {/* Price */}
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-extrabold text-base text-slate-900 tabular-nums">
              ₹{item.price}
            </span>
          </div>

          {/* Description with 2-line clamp & 'more' */}
          {item.description ? (
            <div className="mt-1.5">
              <p
                className={`text-xs text-slate-500 leading-relaxed ${
                  descExpanded ? '' : 'line-clamp-2'
                }`}
              >
                {item.description}
              </p>
              {isLongDesc && (
                <button
                  type="button"
                  onClick={() => setDescExpanded(!descExpanded)}
                  className="text-[11px] font-bold text-slate-600 hover:text-orange-600 mt-0.5 cursor-pointer underline"
                >
                  {descExpanded ? (lang === 'hi' ? 'कम दिखाएं' : 'less') : (lang === 'hi' ? 'और पढ़ें' : 'more')}
                </button>
              )}
            </div>
          ) : null}
        </div>

        {/* ── Right Column: Square Food Image + Clean ADD Button Directly Below ── */}
        <div className="shrink-0 flex flex-col items-center gap-2">
          {/* Food Image Tile */}
          <div
            className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden relative border border-stone-200/80 bg-stone-100 shadow-xs ${
              !isAvailable ? 'grayscale opacity-75' : ''
            }`}
          >
            {imgSrc ? (
              <>
                {/* Shimmer skeleton until image finishes loading */}
                {!imgLoaded && (
                  <div className="absolute inset-0 bg-slate-200 animate-pulse" />
                )}
                <img
                  src={imgSrc}
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  width="112"
                  height="112"
                  onLoad={() => setImgLoaded(true)}
                  onError={() => {
                    setImgError(true)
                    setImgLoaded(true)
                  }}
                  className={`w-full h-full object-cover transition-opacity duration-300 ${
                    imgLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </>
            ) : (
              <FoodPlaceholder isVeg={item.isVeg} dishName={item.name} />
            )}

            {/* Unavailable Overlay */}
            {!isAvailable && (
              <div className="absolute inset-0 bg-stone-900/50 backdrop-blur-[1px] flex items-center justify-center p-1 text-center">
                <span className="text-[10px] font-bold text-white uppercase tracking-wider leading-tight">
                  {lang === 'hi' ? 'अनुपलब्ध' : 'Unavailable'}
                </span>
              </div>
            )}
          </div>

          {/* ── Clean ADD Button / Quantity Stepper (Non-overlapping, directly below image) ── */}
          {isAvailable && isTableValid && canOrder && (
            <div className="w-24 sm:w-28">
              {cartQty > 0 && !hasOptions ? (
                // Direct Stepper for dishes in cart
                <div
                  className={`h-8 bg-orange-600 rounded-xl shadow-xs flex items-center justify-between px-1 text-white transition-transform ${
                    justBumped ? 'animate-bump scale-105' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleQtyChange(cartQty - 1)}
                    className="min-h-[36px] min-w-[28px] flex items-center justify-center font-black text-sm text-white hover:bg-white/20 rounded-lg cursor-pointer"
                    aria-label={`Decrease ${item.name}`}
                  >
                    −
                  </button>
                  <span className="font-black text-xs tabular-nums text-white px-1">
                    {cartQty}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQtyChange(cartQty + 1)}
                    className="min-h-[36px] min-w-[28px] flex items-center justify-center font-black text-sm text-white hover:bg-white/20 rounded-lg cursor-pointer"
                    aria-label={`Increase ${item.name}`}
                  >
                    +
                  </button>
                </div>
              ) : (
                // Clean ADD Button
                <button
                  type="button"
                  onClick={() => {
                    if (hasOptions) {
                      onOpenSheet?.(item)
                    } else {
                      onDirectAdd?.(item)
                    }
                  }}
                  className={`w-full h-8 bg-white hover:bg-orange-50/80 active:scale-95 text-orange-600 border-2 border-orange-500 font-black rounded-xl text-xs transition-all shadow-xs flex items-center justify-center gap-1 cursor-pointer select-none tracking-wider uppercase ${
                    cartQty > 0 ? 'ring-2 ring-orange-500/25 bg-orange-50/60' : ''
                  }`}
                  aria-label={`Add ${item.name}`}
                >
                  <span className="text-sm font-black">+</span>
                  <span>{lang === 'hi' ? 'जोड़ें' : 'ADD'}</span>
                  {cartQty > 0 && (
                    <span className="text-[10px] ml-0.5 bg-orange-500 text-white font-bold rounded-full px-1.5 py-0.2">
                      {cartQty}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
