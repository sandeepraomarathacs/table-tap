import React from 'react'
import BottomSheet from '../ui/BottomSheet'
import { FoodMark } from '../ui/StatusPill'

export default function CartSheet({
  isOpen = false,
  onClose,
  cart = [],
  tableNumber,
  taxPercent = 0,
  subtotal = 0,
  tax = 0,
  total = 0,
  customerName = '',
  onChangeCustomerName,
  customerPhone = '',
  onChangeCustomerPhone,
  orderNote = '',
  onChangeOrderNote,
  onUpdateQty,
  onPlaceOrder,
  isSubmitting = false,
  submitError = null,
  lang = 'en',
  loc,
}) {
  const hasUnavailableItems = cart.some((it) => it.isUnavailable)

  const footer = (
    <div className="space-y-2">
      {hasUnavailableItems && (
        <p className="text-xs text-rose-600 font-semibold text-center">
          {lang === 'hi'
            ? 'कृपया आगे बढ़ने से पहले अनुपलब्ध व्यंजन हटाएं।'
            : 'Please remove unavailable items before placing order.'}
        </p>
      )}

      <button
        type="button"
        onClick={onPlaceOrder}
        disabled={isSubmitting || cart.length === 0 || hasUnavailableItems}
        className="w-full min-h-[50px] bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 disabled:opacity-50 text-white font-bold rounded-2xl text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
      >
        {isSubmitting ? (
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>
              {lang === 'hi' ? 'ऑर्डर भेजा जा रहा है...' : 'Sending order to kitchen...'}
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between w-full px-4">
            <span>{lang === 'hi' ? 'ऑर्डर भेजें' : 'Place Order'}</span>
            <span className="tabular-nums font-black text-base">₹{total}</span>
          </div>
        )}
      </button>
    </div>
  )

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={lang === 'hi' ? 'ऑर्डर समीक्षा' : 'Your Order'}
      subtitle={
        tableNumber
          ? lang === 'hi'
            ? `टेबल ${tableNumber}`
            : `Table ${tableNumber}`
          : undefined
      }
      maxHeight="max-h-[92vh]"
      footer={footer}
    >
      <div className="space-y-5 pb-2">
        {/* Error Callout */}
        {submitError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2.5 leading-snug">
            <span className="text-base shrink-0">⚠️</span>
            <div className="flex-1">
              <p className="font-bold">
                {lang === 'hi' ? 'ऑर्डर नहीं भेजा जा सका' : 'Could not place order'}
              </p>
              <p className="mt-0.5 text-rose-700">{submitError}</p>
            </div>
          </div>
        )}

        {/* ── Line Items List ── */}
        <div className="divide-y divide-slate-100">
          {cart.map((item) => (
            <div
              key={item.cartItemId}
              className={`py-3 first:pt-0 flex items-start justify-between gap-3 ${
                item.isUnavailable ? 'opacity-85 bg-rose-50/40 p-2 rounded-xl' : ''
              }`}
            >
              {/* Item Info */}
              <div className="flex-1 min-w-0 pr-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <FoodMark isVeg={item.isVeg} size="sm" />
                  <span className="font-bold text-sm text-slate-900 leading-snug">
                    {loc ? loc(item.name, item.nameHi) : item.name}
                  </span>
                </div>

                {/* Unavailable Badge */}
                {item.isUnavailable && (
                  <span className="inline-block mt-1 text-[10px] font-bold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-full border border-rose-200">
                    {lang === 'hi' ? 'अब अनुपलब्ध (हटाएं)' : 'No longer available (remove)'}
                  </span>
                )}

                {/* Options summary */}
                <div className="text-[11px] text-slate-500 space-y-0.5 mt-0.5">
                  {item.spiceLevel && (
                    <p className="text-amber-800 font-medium capitalize">
                      🌶️ {item.spiceLevel}
                    </p>
                  )}
                  {item.extras?.length > 0 && (
                    <p className="text-slate-600">
                      +{item.extras.join(', ')}
                    </p>
                  )}
                  {item.notes && (
                    <p className="text-slate-400 italic">
                      "{item.notes}"
                    </p>
                  )}
                </div>

                <span className="font-extrabold text-xs text-slate-900 tabular-nums block mt-1">
                  ₹{item.unitPrice * item.quantity}
                </span>
              </div>

              {/* Stepper (+ / -) */}
              <div className="flex items-center gap-1.5 shrink-0 bg-slate-100 rounded-xl p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.cartItemId, item.quantity - 1)}
                  className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-black flex items-center justify-center text-sm shadow-2xs cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="font-black text-xs w-6 text-center tabular-nums text-slate-900">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.cartItemId, item.quantity + 1)}
                  className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-black flex items-center justify-center text-sm shadow-2xs cursor-pointer"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* ── Cooking Instructions ── */}
        <div className="pt-2 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
            {lang === 'hi' ? 'रसोई के लिए निर्देश' : 'Cooking Instructions'}
          </label>
          <input
            type="text"
            maxLength={300}
            value={orderNote}
            onChange={(e) => onChangeOrderNote(e.target.value)}
            placeholder={
              lang === 'hi'
                ? 'उदा. कम तीखा बनाएं, बर्तन अलग रखें...'
                : 'e.g. make it mild, serve drinks first...'
            }
            className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-orange-500 focus:outline-none transition-colors"
          />
        </div>

        {/* ── Optional Guest Details ── */}
        <div className="space-y-2">
          <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            {lang === 'hi' ? 'संपर्क जानकारी (वैकल्पिक)' : 'Contact details (optional)'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={60}
              value={customerName}
              onChange={(e) => onChangeCustomerName(e.target.value)}
              placeholder={lang === 'hi' ? 'आपका नाम' : 'Your name'}
              className="min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-orange-500 focus:outline-none"
            />
            <input
              type="tel"
              maxLength={10}
              value={customerPhone}
              onChange={(e) => onChangeCustomerPhone(e.target.value)}
              placeholder={lang === 'hi' ? 'फ़ोन नंबर' : 'Phone number'}
              className="min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        {/* ── Bill Details ── */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2 text-xs">
          <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] pb-1 border-b border-slate-200/60">
            {lang === 'hi' ? 'बिल विवरण' : 'Bill Details'}
          </h4>

          <div className="flex justify-between text-slate-600">
            <span>{lang === 'hi' ? 'व्यंजन योग (Subtotal)' : 'Item total'}</span>
            <span className="tabular-nums font-semibold text-slate-900">₹{subtotal}</span>
          </div>

          {taxPercent > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'hi' ? `टैक्स (${taxPercent}%)` : `Taxes (${taxPercent}%)`}</span>
              <span className="tabular-nums font-semibold text-slate-900">₹{tax}</span>
            </div>
          )}

          <div className="flex justify-between font-extrabold text-sm text-slate-900 pt-2 border-t border-slate-200">
            <span>{lang === 'hi' ? 'भुगतान योग्य राशि' : 'To pay'}</span>
            <span className="tabular-nums text-base text-orange-600">₹{total}</span>
          </div>

          <p className="text-[10px] text-slate-400 leading-tight pt-1">
            {lang === 'hi'
              ? 'अनुमानित राशि। अंतिम बिल काउंटर पर दिया जाएगा।'
              : 'Estimated. The final bill is given at the counter.'}
          </p>
        </div>
      </div>
    </BottomSheet>
  )
}
