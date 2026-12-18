import { Order } from '../models/Order.js'
import { TableSession } from '../models/TableSession.js'
import { Restaurant } from '../models/Restaurant.js'

/**
 * Recalculate TableSession totals from all non-cancelled orders using integer paise calculations
 * @param {string|mongoose.Types.ObjectId} sessionId
 * @returns {Promise<TableSession|null>}
 */
export const recalculateSessionTotals = async (sessionId) => {
  const session = await TableSession.findById(sessionId)
  if (!session) return null

  const restaurant = await Restaurant.findById(session.restaurantId)
  const taxPercent = restaurant?.settings?.taxPercent || 0
  const serviceChargePercent = restaurant?.settings?.serviceChargePercent || 0

  // Only non-cancelled orders contribute to the bill
  const nonCancelledOrders = await Order.find({
    sessionId: session._id,
    status: { $ne: 'cancelled' },
  })

  let subtotalPaise = 0
  for (const order of nonCancelledOrders) {
    for (const item of order.items) {
      const basePricePaise = Math.round(item.price * 100)
      const extrasPaise = (item.extras || []).reduce(
        (sum, ex) => sum + Math.round(ex.price * 100),
        0
      )
      const lineItemPaise = (basePricePaise + extrasPaise) * item.quantity
      subtotalPaise += lineItemPaise
    }
  }

  const taxPaise = Math.round((subtotalPaise * taxPercent) / 100)
  const serviceChargePaise = Math.round((subtotalPaise * serviceChargePercent) / 100)
  const totalPaise = subtotalPaise + taxPaise + serviceChargePaise

  session.subtotal = Number((subtotalPaise / 100).toFixed(2))
  session.tax = Number((taxPaise / 100).toFixed(2))
  session.serviceCharge = Number((serviceChargePaise / 100).toFixed(2))
  session.total = Number((totalPaise / 100).toFixed(2))
  session.lastActivityAt = new Date()

  await session.save()
  return session
}
