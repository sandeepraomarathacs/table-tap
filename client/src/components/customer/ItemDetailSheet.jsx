import React, { useState, useEffect, useMemo } from 'react'
import BottomSheet from '../ui/BottomSheet'
import { FoodMark } from '../ui/StatusPill'
import FoodPlaceholder from './FoodPlaceholder'
import { resolveImageUrl } from '../../utils/imageUrl'

export default function ItemDetailSheet({
  isOpen = false,
  item = null,
  onClose,
  onAddToCart,
  lang = 'en',
  loc,
}) {
  const [spice, setSpice] = useState('')
  const [extras, setExtras] = useState([])
  const [notes, setNotes] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [imgError, setImgError] = useState(false)

  // Reset local state whenever sheet opens with an item
  useEffect(() => {
    if (item && isOpen) {
      setSpice(item.hasSpiceLevel && item.spiceLevels?.length ? item.spiceLevels[0] : '')
      setExtras([])
      setNotes('')
      setQuantity(1)
      setImgError(false)
    }
  }, [item, isOpen])

  // Live Unit Price calculation including selected extras
  const unitPrice = useMemo(() => {
    if (!item) return 0
    let total = item.price || 0
    if (item.extras && extras.length > 0) {
      for (const exName of extras) {
        const found = item.extras.find((e) => e.name === exName)
        if (found) total += found.price
      }
    }
    return total
  }, [item, extras])

  const totalPrice = unitPrice * quantity

  if (!item) return null

  // Resolve hero image (prefer full URL over thumbUrl for sheet view)
  const rawImg = item.image?.url || item.image?.thumbUrl || item.imageUrl
  const imgSrc = !imgError && rawImg ? resolveImageUrl(rawImg) : null

  const handleExtraToggle = (extraName) => {
    if (extras.includes(extraName)) {
      setExtras(extras.filter((n) => n !== extraName))
    } else {
      setExtras([...extras, extraName])
    }
  }

  const handleSubmit = () => {
    onAddToCart?.({
      item,
      spice,
      extras: [...extras],
      notes: notes.trim(),
      quantity,
      unitPrice,
    })
    onClose?.()
  }

  const footer = (
    <button
      type="button"
      onClick={handleSubmit}
      className="w-full min-h-[48px] bg-orange-500 hover:bg-orange-600 active:scale-98 text-white font-bold rounded-2xl text-sm transition-all shadow-md flex items-center justify-between px-6 cursor-pointer"
    >
      <span>
        {lang === 'hi' ? 'ऑर्डर में जोड़ें' : 'Add item to order'}
      </span>
      <span className="tabular-nums font-black text-base">
        ₹{totalPrice}
      </span>
    </button>
  )

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      maxHeight="max-h-[90vh]"
      footer={footer}
    >
      <div className="space-y-5 pb-2">
        {/* ── Top Hero Image / Placeholder Tile ── */}
        <div className="w-full h-44 sm:h-52 rounded-2xl overflow-hidden relative border border-slate-200/80 bg-slate-100 shadow-2xs">
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={item.name}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <FoodPlaceholder isVeg={item.isVeg} dishName={item.name} />
          )}
        </div>

        {/* ── Dish Title, Veg Mark & Price ── */}
        <div className="border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 mb-1">
            <FoodMark isVeg={item.isVeg} size="sm" />
            <span className="font-extrabold text-base text-slate-900 tabular-nums">
              ₹{item.price}
            </span>
          </div>

          <h3 className="font-bold text-lg text-slate-900 leading-snug">
            {loc ? loc(item.name, item.nameHi) : item.name}
          </h3>

          {lang === 'hi' && item.name && item.name !== item.nameHi && (
            <p className="text-xs text-slate-400 font-normal mt-0.5">{item.name}</p>
          )}

          {item.description && (
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {item.description}
            </p>
          )}
        </div>

        {/* ── Spice Level Radio Chips ── */}
        {item.hasSpiceLevel && item.spiceLevels?.length > 0 && (
          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              {lang === 'hi' ? 'तीखापन चुनें' : 'Choose Spice Level'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {item.spiceLevels.map((lvl) => {
                const isSelected = spice === lvl
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSpice(lvl)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer capitalize flex items-center justify-center gap-1.5 ${
                      isSelected
                        ? 'bg-orange-50 border-orange-500 text-orange-700 ring-2 ring-orange-500/20'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>🌶️</span>
                    <span>{lvl}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ── Add-ons & Extras Checkboxes ── */}
        {item.extras && item.extras.length > 0 && (
          <div>
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              {lang === 'hi' ? 'कस्टम विकल्प (वैकल्पिक)' : 'Add-ons & Extras'}
            </label>
            <div className="space-y-2">
              {item.extras.map((ex) => {
                const isChecked = extras.includes(ex.name)
                return (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => handleExtraToggle(ex.name)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-xs transition-all cursor-pointer ${
                      isChecked
                        ? 'bg-orange-50/80 border-orange-400 text-orange-900 ring-1 ring-orange-400'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] ${
                          isChecked
                            ? 'bg-orange-500 border-orange-500 text-white font-bold'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isChecked ? '✓' : ''}
                      </span>
                      <span className="font-semibold">{ex.name}</span>
                    </div>
                    <span className="font-bold tabular-nums text-slate-900">
                      +₹{ex.price}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ── Cooking Instructions Notes Field ── */}
        <div>
          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
            {lang === 'hi' ? 'खास निर्देश (वैकल्पिक)' : 'Cooking Note'}
          </label>
          <input
            type="text"
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              lang === 'hi'
                ? 'उदा. कम तेल, बिना प्याज/लहसुन'
                : 'e.g. no onion, no garlic, extra crispy'
            }
            className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-orange-500 focus:outline-none transition-colors"
          />
        </div>

        {/* ── Quantity Stepper ── */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            {lang === 'hi' ? 'मात्रा' : 'Quantity'}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-black flex items-center justify-center text-lg cursor-pointer"
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span className="font-black text-sm w-7 text-center tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity(Math.min(20, quantity + 1))}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black flex items-center justify-center text-lg cursor-pointer"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  )
}
