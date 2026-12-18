import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  ChefHat,
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  AlertCircle,
  X,
  RefreshCw,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import api from '../../services/api'
import { useSocket } from '../../context/SocketContext'
import { playOrderChime, isSoundEnabled, setSoundEnabled } from '../../utils/audioAlert'
import { WaitTimePill } from '../../components/ui/StatusPill'
import Button from '../../components/ui/Button'
import IconButton from '../../components/ui/IconButton'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

// Calculate waiting minutes from order creation
const formatWaitingMin = (createdAt) => {
  if (!createdAt) return 0
  const diffMs = Date.now() - new Date(createdAt).getTime()
  return Math.max(0, Math.floor(diffMs / (1000 * 60)))
}

export default function AdminOrdersPage() {
  const { subscribe, reconnectTrigger } = useSocket()
  const { showToast, error: toastError, success: toastSuccess } = useToast()

  const [orders, setOrders] = useState([])
  const [servedOrders, setServedOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Track newly arrived orders for 3s pulse animation
  const [recentOrderIds, setRecentOrderIds] = useState(new Set())

  // Sound toggle & AudioContext unlock
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())
  const [audioUnlocked, setAudioUnlocked] = useState(false)

  // Cancel dialog state
  const [cancellingOrder, setCancellingOrder] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  // Show / hide "Served today" section
  const [showServedToday, setShowServedToday] = useState(false)

  // Live ticking timer re-render every 15s for wait-times
  const [, setTick] = useState(0)
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 15000)
    return () => clearInterval(interval)
  }, [])

  // Fetch active and served today orders
  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      // Fetch active orders (placed, with_staff, ready)
      const resActive = await api.get('/api/orders?active=true')
      setOrders(resActive.data?.orders || [])

      // Fetch served orders for today
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const resServed = await api.get(`/api/orders?status=served&since=${today.toISOString()}`)
      setServedOrders(resServed.data?.orders || [])

      setLoading(false)
    } catch (err) {
      console.error('Failed to load orders:', err)
      setError('Unable to load orders. Please check your connection.')
      setLoading(false)
    }
  }, [])

  // Refetch on mount or socket reconnect
  useEffect(() => {
    fetchOrders()
  }, [fetchOrders, reconnectTrigger])

  // Real-time socket events: "order:new" and "order:updated"
  useEffect(() => {
    const unsubNew = subscribe('order:new', (payload) => {
      // Play sound chime and trigger toast
      playOrderChime()
      toastSuccess(`🔔 New Order #${payload.orderNumber} placed for Table ${payload.tableNumber}!`)

      // Add to pulse animation tracker for 3 seconds
      if (payload._id || payload.orderId) {
        const id = payload._id || payload.orderId
        setRecentOrderIds((prev) => new Set(prev).add(id))
        setTimeout(() => {
          setRecentOrderIds((prev) => {
            const next = new Set(prev)
            next.delete(id)
            return next
          })
        }, 3000)
      }

      // Refresh orders list
      fetchOrders()
    })

    const unsubUpdate = subscribe('order:updated', (payload) => {
      setOrders((prev) =>
        prev
          .map((ord) => (ord._id === payload.orderId ? { ...ord, status: payload.status } : ord))
          .filter((ord) => ord.status !== 'served' && ord.status !== 'cancelled')
      )

      if (payload.status === 'served') {
        fetchOrders()
      }
    })

    return () => {
      unsubNew()
      unsubUpdate()
    }
  }, [subscribe, fetchOrders, toastSuccess])

  // Document title with new orders count
  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'placed').length,
    [orders]
  )

  useEffect(() => {
    if (newOrdersCount > 0) {
      document.title = `(${newOrdersCount}) New Orders • TableTap`
    } else {
      document.title = 'Orders Counter • TableTap'
    }
    return () => {
      document.title = 'TableTap'
    }
  }, [newOrdersCount])

  // Toggle audio
  const handleToggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundEnabled(next)
    if (next) {
      playOrderChime()
    }
  }

  const handleUnlockAudio = () => {
    playOrderChime()
    setAudioUnlocked(true)
  }

  // Status transitions
  const handleStatusTransition = async (orderId, targetStatus, reason = '') => {
    const prevOrders = [...orders]
    setOrders((current) =>
      current
        .map((o) => (o._id === orderId ? { ...o, status: targetStatus } : o))
        .filter((o) => targetStatus !== 'served' && targetStatus !== 'cancelled')
    )

    try {
      await api.patch(`/api/orders/${orderId}/status`, {
        status: targetStatus,
        reason: reason || undefined,
      })
      toastSuccess(`Order marked as ${targetStatus.replace('_', ' ')}`)
    } catch (err) {
      setOrders(prevOrders)
      toastError(err.message || 'Failed to update order status')
    }
  }

  // Confirm cancellation
  const handleConfirmCancel = async () => {
    if (!cancellingOrder) return
    setActionLoading(true)
    await handleStatusTransition(cancellingOrder._id, 'cancelled', cancelReason)
    setActionLoading(false)
    setCancellingOrder(null)
    setCancelReason('')
  }

  // Filter orders into columns
  const placedList = useMemo(() => orders.filter((o) => o.status === 'placed'), [orders])
  const withStaffList = useMemo(() => orders.filter((o) => o.status === 'with_staff'), [orders])
  const readyList = useMemo(() => orders.filter((o) => o.status === 'ready'), [orders])

  return (
    <div className="space-y-6 pb-12">
      {/* ── Summary Strip of Counts ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">New Placed</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums animate-bump">{placedList.length}</p>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-sky-600 uppercase tracking-wider">With Staff</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{withStaffList.length}</p>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Ready to Serve</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{readyList.length}</p>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-card flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Served Today</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{servedOrders.length}</p>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
        </div>
      </div>

      {/* Control Strip */}
      <div className="flex items-center justify-between gap-3 bg-white p-3 sm:p-4 rounded-xl border border-slate-200/80 shadow-card">
        <div className="flex items-center gap-2">
          {!audioUnlocked && (
            <button
              onClick={handleUnlockAudio}
              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-amber-600" />
              <span>Enable Audio Alerts</span>
            </button>
          )}

          <button
            onClick={handleToggleSound}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${
              soundOn
                ? 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-orange-600" /> : <VolumeX className="w-3.5 h-3.5 text-rose-500" />}
            <span>{soundOn ? 'Chime ON' : 'Muted'}</span>
          </button>
        </div>

        <Button variant="secondary" size="sm" onClick={fetchOrders} icon={RefreshCw}>
          Refresh
        </Button>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchOrders} className="underline font-bold">
            Retry
          </button>
        </div>
      )}

      {/* ── 3-Column Kanban Board (horizontal scroll on tablet with snap) ── */}
      {loading && orders.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 bg-slate-200/70 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="flex md:grid md:grid-cols-3 gap-5 overflow-x-auto snap-x snap-mandatory pb-4">
          {/* Column 1: New / Placed */}
          <div className="w-[85vw] md:w-auto shrink-0 snap-center bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 flex flex-col space-y-3">
            {/* Header strip */}
            <div className="flex items-center justify-between pb-3 border-b-2 border-amber-500">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                <h2 className="font-bold text-xs uppercase tracking-wider text-slate-900">
                  New Orders
                </h2>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {placedList.length}
              </span>
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh]">
              {placedList.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-xs font-medium">
                  No new orders waiting
                </div>
              ) : (
                placedList.map((ord) => {
                  const waitingMin = formatWaitingMin(ord.createdAt)
                  const isRecent = recentOrderIds.has(ord._id)

                  return (
                    <article
                      key={ord._id}
                      className={`bg-white rounded-xl p-4 border shadow-card transition-all relative ${
                        isRecent
                          ? 'border-orange-500 ring-2 ring-orange-400/50 animate-pulse-ring'
                          : 'border-slate-200/90'
                      }`}
                    >
                      {/* Top Row: Table Chip & Order & Wait Time */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg font-black text-sm bg-orange-50 text-orange-700 border border-orange-200 tracking-tight">
                            T-{ord.tableNumber}
                          </span>
                          <div>
                            <span className="text-xs font-bold text-slate-900 block leading-tight">
                              #{ord.orderNumber}
                            </span>
                            {ord.isReorder && (
                              <span className="text-[10px] font-bold text-orange-600 uppercase tracking-wide">
                                REORDER
                              </span>
                            )}
                          </div>
                        </div>

                        <WaitTimePill minutes={waitingMin} />
                      </div>

                      {/* Line Items */}
                      <div className="border-t border-slate-100 pt-2.5 pb-2 space-y-2 text-xs text-slate-800">
                        {ord.items.map((it, idx) => (
                          <div key={idx} className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-bold text-slate-900 mr-1.5">{it.quantity}×</span>
                                <span className="font-medium text-slate-900">{it.name}</span>
                              </div>
                              {it.spiceLevel && (
                                <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shrink-0">
                                  {it.spiceLevel}
                                </span>
                              )}
                            </div>

                            {it.extras?.length > 0 && (
                              <p className="text-[11px] text-slate-500 pl-4">
                                + {it.extras.map((e) => e.name).join(', ')}
                              </p>
                            )}

                            {/* Per-item note callout */}
                            {it.notes && (
                              <div className="bg-amber-50/80 border border-amber-200 rounded-lg p-2 text-[11px] text-amber-900 font-medium">
                                <span className="font-bold">Note: </span>
                                {it.notes}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Order Note */}
                      {ord.note && (
                        <div className="my-2 p-2 bg-slate-50 rounded-lg text-xs text-slate-600 border border-slate-200">
                          <span className="font-bold text-slate-700">Order note: </span>
                          <span>{ord.note}</span>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          icon={ChefHat}
                          onClick={() => handleStatusTransition(ord._id, 'with_staff')}
                          className="flex-1"
                        >
                          Send to Staff
                        </Button>
                        <IconButton
                          variant="danger"
                          size="sm"
                          title="Cancel order"
                          aria-label="Cancel order"
                          icon={X}
                          onClick={() => setCancellingOrder(ord)}
                        />
                      </div>
                    </article>
                  )
                })
              )}
            </div>
          </div>

          {/* Column 2: With Staff */}
          <div className="w-[85vw] md:w-auto shrink-0 snap-center bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 flex flex-col space-y-3">
            <div className="flex items-center justify-between pb-3 border-b-2 border-sky-500">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                <h2 className="font-bold text-xs uppercase tracking-wider text-slate-900">
                  With Staff
                </h2>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                {withStaffList.length}
              </span>
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh]">
              {withStaffList.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-xs font-medium">
                  No orders currently with staff
                </div>
              ) : (
                withStaffList.map((ord) => (
                  <article
                    key={ord._id}
                    className="bg-white rounded-xl p-4 border border-slate-200/90 shadow-card"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg font-black text-sm bg-sky-50 text-sky-700 border border-sky-200">
                          T-{ord.tableNumber}
                        </span>
                        <span className="text-xs font-bold text-slate-900">#{ord.orderNumber}</span>
                      </div>
                      <span className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200 flex items-center gap-1">
                        <ChefHat className="w-3 h-3" /> In Kitchen
                      </span>
                    </div>

                    <div className="border-t border-slate-100 pt-2 pb-2 space-y-1 text-xs text-slate-800">
                      {ord.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>
                            <strong className="text-slate-900 mr-1.5">{it.quantity}×</strong>
                            {it.name}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Bell}
                        onClick={() => handleStatusTransition(ord._id, 'ready')}
                        className="flex-1 border-sky-300 text-sky-700 hover:bg-sky-50"
                      >
                        Mark Ready
                      </Button>
                      <IconButton
                        variant="danger"
                        size="sm"
                        title="Cancel order"
                        aria-label="Cancel order"
                        icon={X}
                        onClick={() => setCancellingOrder(ord)}
                      />
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>

          {/* Column 3: Ready to Serve */}
          <div className="w-[85vw] md:w-auto shrink-0 snap-center bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 flex flex-col space-y-3">
            <div className="flex items-center justify-between pb-3 border-b-2 border-emerald-500">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h2 className="font-bold text-xs uppercase tracking-wider text-slate-900">
                  Ready to Serve
                </h2>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {readyList.length}
              </span>
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto max-h-[70vh]">
              {readyList.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-xs font-medium">
                  No orders waiting for pickup
                </div>
              ) : (
                readyList.map((ord) => (
                  <article
                    key={ord._id}
                    className="bg-white rounded-xl p-4 border border-emerald-300 shadow-card ring-1 ring-emerald-100"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg font-black text-sm bg-emerald-50 text-emerald-700 border border-emerald-200">
                          T-{ord.tableNumber}
                        </span>
                        <span className="text-xs font-bold text-slate-900">#{ord.orderNumber}</span>
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1 animate-pulse">
                        <CheckCircle2 className="w-3 h-3" /> Ready
                      </span>
                    </div>

                    <div className="border-t border-slate-100 pt-2 pb-2 space-y-1 text-xs text-slate-800">
                      {ord.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>
                            <strong className="text-slate-900 mr-1.5">{it.quantity}×</strong>
                            {it.name}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={CheckCircle2}
                        onClick={() => handleStatusTransition(ord._id, 'served')}
                        className="w-full bg-emerald-600 hover:bg-emerald-700"
                      >
                        Mark Served to Table
                      </Button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Collapsible "Served Today" Section ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden">
        <button
          onClick={() => setShowServedToday(!showServedToday)}
          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="font-bold text-sm text-slate-900">
              Served Today ({servedOrders.length})
            </span>
          </div>
          {showServedToday ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showServedToday && (
          <div className="p-4 border-t border-slate-100 divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {servedOrders.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No orders served yet today</p>
            ) : (
              servedOrders.map((ord) => (
                <div key={ord._id} className="py-2.5 first:pt-0 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-slate-900">
                      Table {ord.tableNumber} • Order #{ord.orderNumber}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 font-semibold shrink-0 tabular-nums">
                    {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* ── Cancel Order Dialog Modal ── */}
      <Modal
        isOpen={Boolean(cancellingOrder)}
        onClose={() => {
          setCancellingOrder(null)
          setCancelReason('')
        }}
        title={`Cancel Order #${cancellingOrder?.orderNumber}?`}
        description={`Table ${cancellingOrder?.tableNumber}. This order will be excluded from the session bill.`}
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
              Reason (optional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Guest changed mind, kitchen item out of stock"
              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:bg-white focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setCancellingOrder(null)
                setCancelReason('')
              }}
              disabled={actionLoading}
            >
              Keep Order
            </Button>
            <Button
              variant="danger"
              size="md"
              loading={actionLoading}
              onClick={handleConfirmCancel}
            >
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
