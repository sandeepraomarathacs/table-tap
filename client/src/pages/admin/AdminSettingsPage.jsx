import React, { useState, useEffect } from 'react'
import React, { useState, useEffect, useMemo } from 'react'
import {
  Building2,
  Receipt,
  Sparkles,
  Save,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react'
import api from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/ui/Toast'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Textarea from '../../components/ui/Textarea'
import Card from '../../components/ui/Card'
import Skeleton from '../../components/ui/Skeleton'

export default function AdminSettingsPage() {
  const { user } = useAuth()
  const { success: toastSuccess, error: toastError } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [successMsg, setSuccessMsg] = useState(null)

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    city: '',
    address: '',
    logoUrl: '',
    taxPercent: 5,
    serviceChargePercent: 0,
  })

  const [initialLogoUrl, setInitialLogoUrl] = useState('')
  const [initialData, setInitialData] = useState(null)

  // Read-only server info
  const [readOnlyInfo, setReadOnlyInfo] = useState({
    slug: '',
    planStatus: 'pilot',
    pilotEndsAt: null,
  })

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await api.get('/api/restaurant/me')
        const r = res.data?.restaurant || {}

        setFormData({
        const data = {
          name: r.name || '',
          phone: r.phone || '',
          city: r.city || '',
          address: r.address || '',
          logoUrl: r.logoUrl || '',
          taxPercent: r.settings?.taxPercent ?? 0,
          serviceChargePercent: r.settings?.serviceChargePercent ?? 0,
        })
        setInitialLogoUrl(r.logoUrl || '')
        }

        setFormData(data)
        setInitialData(data)

        setReadOnlyInfo({
          slug: r.slug || '',
          planStatus: r.plan?.status || 'pilot',
          pilotEndsAt: r.plan?.pilotEndsAt || null,
        })

        setLoading(false)
      } catch (err) {
        console.error('Failed to load restaurant settings:', err)
        setError(err.message || 'Unable to load restaurant settings')
        setLoading(false)
      }
    }

    fetchSettings()
  }, [])

  // Check if form has unsaved changes
  const isDirty = useMemo(() => {
    if (!initialData) return false
    return JSON.stringify(formData) !== JSON.stringify(initialData)
  }, [formData, initialData])

  const handleReset = () => {
    if (initialData) {
      setFormData(initialData)
      setError(null)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (e) e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    // 1. Client-side validation
    // Validation
    const trimmedName = formData.name.trim()
    if (!trimmedName || trimmedName.length > 80) {
      setError('Restaurant name must be between 1 and 80 characters.')
      return
    }

    const trimmedPhone = formData.phone.trim()
    if (trimmedPhone !== '' && !/^[6-9]\d{9}$/.test(trimmedPhone)) {
      setError('Phone number must be a valid 10-digit Indian mobile number (e.g. 9876543210) or empty.')
      return
    }

    const logoChanged = formData.logoUrl !== initialLogoUrl
    const trimmedLogo = formData.logoUrl.trim()
    if (logoChanged && trimmedLogo !== '' && !trimmedLogo.startsWith('https://')) {
    if (trimmedLogo !== '' && !trimmedLogo.startsWith('https://')) {
      setError('Logo URL must be an https URL or left empty.')
      return
    }

    const tax = Number(formData.taxPercent)
    if (isNaN(tax) || tax < 0 || tax > 28) {
      setError('Tax percentage must be between 0% and 28%.')
      return
    }

    const sc = Number(formData.serviceChargePercent)
    if (isNaN(sc) || sc < 0 || sc > 20) {
      setError('Service charge percentage must be between 0% and 20%.')
      return
    }

    try {
      setSaving(true)

      const payload = {
        name: trimmedName,
        phone: trimmedPhone,
        city: formData.city.trim(),
        address: formData.address.trim(),
        taxPercent: tax,
        serviceChargePercent: sc,
      }
      if (logoChanged) {
      if (trimmedLogo !== (initialData?.logoUrl || '')) {
        payload.logoUrl = trimmedLogo
      }

      const res = await api.patch('/api/restaurant/me', payload)
      const updated = res.data?.restaurant

      if (updated) {
        setFormData({
        const newData = {
          name: updated.name || '',
          phone: updated.phone || '',
          city: updated.city || '',
          address: updated.address || '',
          logoUrl: updated.logoUrl || '',
          taxPercent: updated.settings?.taxPercent ?? 0,
          serviceChargePercent: updated.settings?.serviceChargePercent ?? 0,
        })
        setInitialLogoUrl(updated.logoUrl || '')
        }
        setFormData(newData)
        setInitialData(newData)
      }

      setSuccessMsg('Restaurant settings updated successfully!')
      setTimeout(() => setSuccessMsg(null), 4000)
      toastSuccess('Restaurant settings updated successfully!')
    } catch (err) {
      setError(err.message || 'Failed to update restaurant settings.')
      toastError(err.message || 'Failed to update settings')
    } finally {
      setSaving(false)
    }
  }

  // Format date helper
  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    if (!dateStr) return 'Active'
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString('en-IN', {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  return (
    <div className="flex-1 flex flex-col p-4 md:p-6 bg-slate-50 min-h-screen">
      {/* ── Page Header ── */}
      <div className="mb-6">
        <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
          <span>⚙️</span>
          <span>Restaurant Settings</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5 font-medium">
          Manage your restaurant profile, contact details, tax rate, and subscription plan
        </p>
      </div>
    <div className="space-y-6 pb-28 max-w-4xl mx-auto">
      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <p className="flex-1 font-medium">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex-1 flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-500">Loading settings...</p>
          </div>
        <div className="space-y-6">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : (
        <div className="max-w-3xl">
          {/* Alerts */}
          {error && (
            <div
              className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-start gap-2.5 animate-in fade-in"
              role="alert"
            >
              <span className="text-sm shrink-0">⚠️</span>
              <p className="flex-1 font-medium leading-relaxed">{error}</p>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* ── Section 1: Restaurant Profile ── */}
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <Building2 className="w-5 h-5 text-orange-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Restaurant Profile
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  General details visible on customer digital menu and receipts
                </p>
              </div>
            </div>
          )}

          {successMsg && (
            <div
              className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-start gap-2.5 animate-in fade-in"
              role="status"
            >
              <span className="text-sm shrink-0">✅</span>
              <p className="flex-1 font-medium leading-relaxed">{successMsg}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Restaurant Name"
                required
                maxLength={80}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Demo Cafe"
              />

              <div>
                <Input
                  label="Restaurant Slug (Identifier)"
                  disabled
                  value={readOnlyInfo.slug}
                  helperText="Permanent identifier used in QR code URLs (read-only)"
                />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* ── Section 1: Profile & Contact ── */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 md:p-6 shadow-xs space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100">
                General Information
              </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Phone Number"
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="10-digit mobile (e.g. 9876500000)"
                helperText="Indian mobile number"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Restaurant Name */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Restaurant Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Demo Cafe"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              <Input
                label="City"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="e.g. Jaipur"
              />
            </div>

                {/* Slug (Read-only) */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Restaurant Slug (URL identifier)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={readOnlyInfo.slug}
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-500 cursor-not-allowed select-all"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Permanent URL identifier used in QR codes (read-only)
                  </span>
                </div>
              </div>
            <Textarea
              label="Full Address"
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Street, Landmark, City, State, PIN"
            />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Phone */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="10-digit mobile number (e.g. 9876500000)"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    10-digit Indian mobile number
                  </span>
                </div>
            <div>
              <Input
                label="Logo URL (https only)"
                type="url"
                value={formData.logoUrl}
                onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
                placeholder="https://example.com/logo.png"
                helperText="External logo image link"
              />
            </div>
          </Card>

                {/* City */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="e.g. Jaipur"
                    className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Address */}
          {/* ── Section 2: Billing & Taxes ── */}
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <Receipt className="w-5 h-5 text-orange-600" />
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Full Address
                </label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Street, Landmark, City, State, PIN"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                />
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Billing, Tax & Service Charge
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure checkout calculation percentages for your restaurant
                </p>
              </div>
            </div>

              {/* Logo URL */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Logo URL (https only)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="url"
                    value={formData.logoUrl}
                    onChange={(e) => setFormData({ ...formData, logoUrl: e.target.value })}
                    placeholder="https://example.com/logo.png"
                    className="flex-1 min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                  />
                  <div className="w-11 h-11 shrink-0 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-xs text-slate-400">
                    {formData.logoUrl ? (
                      <img
                        src={formData.logoUrl}
                        alt="Logo Preview"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                          e.currentTarget.parentElement.innerText = '⚠️'
                        }}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <span>Logo</span>
                    )}
                  </div>
                </div>
              </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="GST / Tax Rate (%)"
                type="number"
                min="0"
                max="28"
                step="0.1"
                required
                value={formData.taxPercent}
                onChange={(e) => setFormData({ ...formData, taxPercent: e.target.value })}
                placeholder="5"
              />

              <Input
                label="Service Charge (%)"
                type="number"
                min="0"
                max="20"
                step="0.5"
                required
                value={formData.serviceChargePercent}
                onChange={(e) => setFormData({ ...formData, serviceChargePercent: e.target.value })}
                placeholder="0"
              />
            </div>

            {/* ── Section 2: Taxes & Service Charges ── */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 md:p-6 shadow-xs space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100">
                Billing, Tax & Service Charge
              </h2>
            {/* Statutory / Accountant Tax Note */}
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Tax rates are used for estimates on the customer bill. Please confirm GST rules with your accountant.
              </p>
            </div>
          </Card>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Tax Percent */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    GST / Tax Rate (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="28"
                      step="0.1"
                      required
                      value={formData.taxPercent}
                      onChange={(e) => setFormData({ ...formData, taxPercent: e.target.value })}
                      className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      %
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                    Tax rates are used for estimates on the customer bill. Please confirm GST rules with your accountant.
                  </p>
                </div>

                {/* Service Charge Percent */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Service Charge (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.5"
                      required
                      value={formData.serviceChargePercent}
                      onChange={(e) => setFormData({ ...formData, serviceChargePercent: e.target.value })}
                      className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm text-slate-900 focus:bg-white focus:border-orange-500 focus:outline-none"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      %
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Optional service fee (0% to 20%) added to customer order subtotals.
                  </p>
                </div>
          {/* ── Section 3: Subscription & Plan ── */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <Sparkles className="w-5 h-5 text-orange-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  Subscription & Plan Status
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Current TableTap licensing and restaurant tier
                </p>
              </div>
            </div>

            {/* ── Section 3: Subscription & Plan Status (Read-Only) ── */}
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 md:p-6 shadow-xs space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100">
                Subscription Plan (Owner View)
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Plan Status
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold capitalize border ${
                        readOnlyInfo.planStatus === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : readOnlyInfo.planStatus === 'pilot'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          readOnlyInfo.planStatus === 'active'
                            ? 'bg-emerald-500'
                            : readOnlyInfo.planStatus === 'pilot'
                            ? 'bg-blue-500'
                            : 'bg-rose-500'
                        }`}
                      />
                      <span>{readOnlyInfo.planStatus}</span>
                    </span>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Pilot Period Valid Until
                  </span>
                  <p className="text-sm font-bold text-slate-800">
                    {formatDate(readOnlyInfo.pilotEndsAt)}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Contact your TableTap representative to renew or upgrade.
                  </span>
                </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                <span className="text-slate-400 font-bold uppercase tracking-wider block">Plan Tier</span>
                <span className="font-extrabold text-slate-900 text-sm uppercase mt-1 block">
                  {readOnlyInfo.planStatus}
                </span>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                <span className="text-slate-400 font-bold uppercase tracking-wider block">Pilot Status</span>
                <span className="font-semibold text-slate-800 text-sm mt-1 block">
                  {readOnlyInfo.pilotEndsAt ? `Ends on ${formatDate(readOnlyInfo.pilotEndsAt)}` : 'Active'}
                </span>
              </div>
            </div>
          </Card>
        </form>
      )}

            {/* Submit Button */}
            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
      {/* ── Sticky Save Bar (Appears only when there are unsaved changes) ── */}
      {isDirty && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 p-4 shadow-lg animate-slide-up">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
              <span className="text-xs font-bold text-slate-800">
                You have unsaved changes in restaurant settings
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                icon={RotateCcw}
                onClick={handleReset}
                disabled={saving}
                className="min-h-[46px] px-6 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold rounded-xl text-xs md:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && (
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                <span>{saving ? 'Saving Settings...' : 'Save Settings'}</span>
              </button>
                Reset
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Save}
                loading={saving}
                onClick={handleSubmit}
              >
                Save Settings
              </Button>
            </div>
          </form>
          </div>
        </div>
      )}
    </div>
  )
}
