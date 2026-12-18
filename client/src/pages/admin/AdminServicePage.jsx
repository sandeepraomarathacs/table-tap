import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  ChefHat,
  CheckCircle2,
  RefreshCw,
  Bell,
  Clock,
  UtensilsCrossed,
} from 'lucide-react'
import api from '../../services/api'
import { useSocket } from '../../context/SocketContext'
import { playOrderChime } from '../../utils/audioAlert'
import { useToast } from '../../components/ui/Toast'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'

export default function AdminServicePage() {
  const { subscribe, reconnectTrigger } = useSocket()
  const { success: toastSuccess, error: toastError } = useToast()

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionLoadingId, setActionLoadingId] = useState(null)

  // Fetch active orders
  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await api.get('/api/orders?active=true')
      setOrders(res.data?.orders || [])
      setLoading(false)
    } catch (err) {
      console.error('Failed to load service orders:', err)
      setError('Unable to load orders. Please retry.')
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders, reconnectTrigger])

  // Socket subscription
  useEffect(() => {
    const unsubNew = subscribe('order:new', () => {
      fetchOrders()
    })

    const unsubUpdate = subscribe('order:updated', (payload) => {
      // If an order moved to ready, chime to alert floor staff
      if (payload.status === 'ready') {
        playOrderChime()
        toastSuccess(`🔔 Table ${payload.tableNumber}: Order #${payload.orderNumber} is READY to serve!`)
      }

      setOrders((prev) =>
        prev
          .map((ord) => (ord._id === payload.orderId ? { ...ord, status: payload.status } : ord))
          .filter((ord) => ord.status !== 'served' && ord.status !== 'cancelled')
      )
    })

    return () => {
      unsubNew()
      unsubUpdate()
    }
  }, [subscribe, fetchOrders, toastSuccess])

  // Transition handler
  const handleStatusChange = async (orderId, targetStatus) => {
    const prevOrders = [...orders]
    setActionLoadingId(orderId)

    // Optimistic UI update
    setOrders((current) =>
      current
        .map((o) => (o._id === orderId ? { ...o, status: targetStatus } : o))
        .filter((o) => targetStatus !== 'served' && targetStatus !== 'cancelled')
    )

    try {
      await api.patch(`/api/orders/${orderId}/status`, { status: targetStatus })
      toastSuccess(
        targetStatus === 'ready'
          ? 'Order marked ready for pickup!'
          : 'Order marked served to table!'
      )
    } catch (err) {
      setOrders(prevOrders)
      toastError(err.message || 'Failed to update order status')
    } finally {
      setActionLoadingId(null)
    }
  }

  // Filter only `with_staff` and `ready`
  const serviceOrders = useMemo(() => {
    return orders.filter((o) => o.status === 'with_staff' || o.status === 'ready')
  }, [orders])

  // Group by table number
  const groupedByTable = useMemo(() => {
    const map = {}
    for (const ord of serviceOrders) {
      const tNum = ord.tableNumber || 'Unknown'
      if (!map[tNum]) {
        map[tNum] = []
      }
      map[tNum].push(ord)
    }
    // Sort tables numerically
    return Object.keys(map)
      .sort((a, b) => Number(a) - Number(b))
      .map((tNum) => ({
        tableNumber: tNum,
        orders: map[tNum],
      }))
  }, [serviceOrders])

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      {/* Header Action Bar */}
      <div className="flex items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-card">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Kitchen & Floor Service</span>
            {serviceOrders.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-800 tabular-nums">
                {serviceOrders.length} In Progress
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            One-touch order status updates grouped by table
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={fetchOrders}
          icon={RefreshCw}
          aria-label="Refresh orders"
        >
          Refresh
        </Button>
      </div>

      {/* Error state */}
      {error && <ErrorState message={error} onRetry={fetchOrders} />}

      {/* Loading Skeleton */}
      {loading && serviceOrders.length === 0 ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-slate-200/70 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : groupedByTable.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-card">
          <EmptyState
            icon={UtensilsCrossed}
            title="All Caught Up!"
            description="No active orders waiting in the kitchen or ready to serve. New orders passed to staff will appear here immediately."
          />
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByTable.map((group) => (
            <div
              key={group.tableNumber}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-card overflow-hidden"
            >
              {/* Table Header Bar */}
              <div className="bg-slate-900 px-5 py-3.5 flex items-center justify-between text-white">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
                  <span className="font-extrabold text-base tracking-tight">
                    TABLE {group.tableNumber}
                  </span>
                </div>
                <span className="text-xs font-semibold text-slate-300">
                  {group.orders.length} {group.orders.length === 1 ? 'order' : 'orders'} active
                </span>
              </div>

              {/* Table's Active Orders */}
              <div className="p-4 sm:p-5 divide-y divide-slate-100">
                {group.orders.map((ord) => {
                  const isReady = ord.status === 'ready'
                  const isWithStaff = ord.status === 'with_staff'
                  const isLoading = actionLoadingId === ord._id

                  return (
                    <article
                      key={ord._id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      {/* Left: Order Info & Items */}
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-slate-500">
                            #{ord.orderNumber}
                          </span>

                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase flex items-center gap-1 ${
                              isReady
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 animate-pulse'
                                : 'bg-sky-50 text-sky-700 border border-sky-200'
                            }`}
                          >
                            {isReady ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" /> Ready for pickup
                              </>
                            ) : (
                              <>
                                <ChefHat className="w-3 h-3" /> Cooking with staff
                              </>
                            )}
                          </span>

                          {ord.isReorder && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-orange-100 text-orange-700">
                              REORDER
                            </span>
                          )}
                        </div>

                        {/* Items list */}
                        <div className="space-y-1.5">
                          {ord.items.map((it, idx) => (
                            <div key={idx} className="text-xs text-slate-800">
                              <span className="font-black text-slate-900 mr-2 text-sm tabular-nums">
                                {it.quantity}×
                              </span>
                              <span className="font-semibold text-sm text-slate-900">{it.name}</span>

                              {it.spiceLevel && (
                                <span className="ml-2 text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  {it.spiceLevel}
                                </span>
                              )}

                              {it.extras?.length > 0 && (
                                <span className="text-slate-500 text-[11px] ml-2">
                                  (+{it.extras.map((e) => e.name).join(', ')})
                                </span>
                              )}

                              {it.notes && (
                                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded p-1.5 mt-1 font-medium">
                                  <span className="font-bold">Note: </span>
                                  {it.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>

                        {ord.note && (
                          <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-200 inline-block">
                            <span className="font-bold">Order Note: </span>
                            {ord.note}
                          </p>
                        )}
                      </div>

                      {/* Right: Big Touch Target Action Button (52px min-height for thumb) */}
                      <div className="shrink-0 flex items-center">
                        {isWithStaff && (
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleStatusChange(ord._id, 'ready')}
                            className="w-full md:w-auto min-h-[52px] px-6 bg-sky-600 hover:bg-sky-700 active:scale-97 text-white font-bold rounded-xl text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            <Bell className="w-5 h-5" />
                            <span>{isLoading ? 'Updating...' : 'Mark Ready'}</span>
                          </button>
                        )}

                        {isReady && (
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleStatusChange(ord._id, 'served')}
                            className="w-full md:w-auto min-h-[52px] px-6 bg-emerald-600 hover:bg-emerald-700 active:scale-97 text-white font-bold rounded-xl text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                            <span>{isLoading ? 'Updating...' : 'Mark Served to Table'}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
