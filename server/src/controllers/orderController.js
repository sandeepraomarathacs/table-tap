import crypto from 'crypto'
import mongoose from 'mongoose'
import { Restaurant } from '../models/Restaurant.js'
import { Table } from '../models/Table.js'
import { MenuItem } from '../models/MenuItem.js'
import { TableSession } from '../models/TableSession.js'
import { Order } from '../models/Order.js'
import { getNextSequence } from '../models/Counter.js'
import { getIO } from '../config/socket.js'
import { recalculateSessionTotals } from '../utils/orderCalculations.js'
import { safeTokenCompare } from '../utils/qrHelper.js'
import { checkQrFailureLimit, recordQrFailure } from '../middleware/rateLimiter.js'

// Format order response for public customer view (never leak internal ids)
const formatPublicOrder = (order, restaurant = null) => {
  const taxPercent = restaurant?.settings?.taxPercent || 0
  const serviceChargePercent = restaurant?.settings?.serviceChargePercent || 0

  let subtotalPaise = 0
  const formattedItems = (order.items || []).map((item) => {
    const basePaise = Math.round(item.price * 100)
    const extrasPaise = (item.extras || []).reduce(
      (sum, ex) => sum + Math.round(ex.price * 100),
      0
    )
    subtotalPaise += (basePaise + extrasPaise) * item.quantity

    return {
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      spiceLevel: item.spiceLevel || '',
      extras: item.extras || [],
      notes: item.notes || '',
    }
  })

  const taxPaise = Math.round((subtotalPaise * taxPercent) / 100)
  const serviceChargePaise = Math.round((subtotalPaise * serviceChargePercent) / 100)
  const totalPaise = subtotalPaise + taxPaise + serviceChargePaise

  return {
    orderNumber: order.orderNumber,
    tableNumber: order.tableNumber,
    status: order.status,
    items: formattedItems,
    subtotal: Number((subtotalPaise / 100).toFixed(2)),
    tax: Number((taxPaise / 100).toFixed(2)),
    serviceCharge: Number((serviceChargePaise / 100).toFixed(2)),
    total: Number((totalPaise / 100).toFixed(2)),
    isReorder: Boolean(order.isReorder),
  }
}

/**
 * @route   POST /api/public/:slug/orders
 * @desc    Place a customer table order (public, recalculates all prices on server)
 * @access  Public
 */
export const createPublicOrder = async (req, res, next) => {
  try {
    const { slug } = req.params
    const {
      tableNumber,
      idempotencyKey,
      items,
      note,
      customerName,
      customerPhone,
      sessionToken: clientSessionToken,
      qrToken,
    } = req.body

    // Check failed QR attempt rate limit (max 20 per 10 minutes per IP)
    if (checkQrFailureLimit(req.ip)) {
      return res.status(429).json({
        success: false,
        message: 'Too many invalid QR attempts. Please wait 10 minutes.',
      })
    }

    // 1. Basic validation
    if (!slug || !slug.trim()) {
      return res.status(400).json({ success: false, message: 'Restaurant slug is required' })
    }

    if (!tableNumber || typeof tableNumber !== 'string' || !tableNumber.trim()) {
      return res.status(400).json({ success: false, message: 'Table number is required' })
    }

    if (!idempotencyKey || typeof idempotencyKey !== 'string' || !idempotencyKey.trim()) {
      return res.status(400).json({ success: false, message: 'Idempotency key is required' })
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Order must contain at least one item' })
    }

    if (items.length > 30) {
      return res.status(400).json({ success: false, message: 'Order cannot contain more than 30 items' })
    }

    // Optional phone validation
    const trimmedPhone = typeof customerPhone === 'string' ? customerPhone.trim() : ''
    if (trimmedPhone && !/^[6-9][0-9]{9}$/.test(trimmedPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid phone number. Must be a valid 10-digit Indian mobile number starting with 6-9.',
      })
    }

    const trimmedName = typeof customerName === 'string' ? customerName.trim().slice(0, 60) : ''
    const trimmedNote = typeof note === 'string' ? note.trim().slice(0, 300) : ''
    const normalizedTableNumber = tableNumber.trim()

    // 2. Load restaurant
    const restaurant = await Restaurant.findOne({
      slug: slug.toLowerCase().trim(),
      isActive: true,
    })

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: 'Restaurant not found or is currently inactive',
      })
    }

    // 3. Load and validate table with QR token verification
    const table = await Table.findOne({
      restaurantId: restaurant._id,
      number: normalizedTableNumber,
      isActive: true,
    }).select('+qrToken')

    if (
      !table ||
      !qrToken ||
      !table.qrToken ||
      !safeTokenCompare(String(qrToken).trim(), table.qrToken)
    ) {
      recordQrFailure(req.ip)
      return res.status(403).json({
        success: false,
        message: 'Please scan the QR code on your table',
      })
    }

    // 4. Idempotency Check: if identical idempotencyKey was already submitted for this restaurant
    const existingOrder = await Order.findOne({
      restaurantId: restaurant._id,
      idempotencyKey: idempotencyKey.trim(),
    })

    if (existingOrder) {
      const existingSession = await TableSession.findById(existingOrder.sessionId)
      return res.status(200).json({
        success: true,
        order: formatPublicOrder(existingOrder, restaurant),
        sessionToken: existingSession?.sessionToken || null,
        idempotent: true,
      })
    }

    // 5. Load all menu items from database scoped to this restaurant
    const itemIds = []
    for (const it of items) {
      if (!it.menuItemId || !mongoose.Types.ObjectId.isValid(it.menuItemId)) {
        return res.status(400).json({ success: false, message: 'Invalid menuItemId in order items' })
      }
      itemIds.push(new mongoose.Types.ObjectId(it.menuItemId))
    }

    const dbItems = await MenuItem.find({
      restaurantId: restaurant._id,
      _id: { $in: itemIds },
    })

    const dbItemMap = new Map(dbItems.map((it) => [it._id.toString(), it]))

    // Check if any requested item does not exist
    for (const it of items) {
      if (!dbItemMap.has(it.menuItemId.toString())) {
        return res.status(400).json({
          success: false,
          message: 'One or more items in the order do not exist on this restaurant menu.',
        })
      }
    }

    // Check item live availability: if any item is not available, return 409
    const unavailableItems = []
    for (const it of items) {
      const dbItem = dbItemMap.get(it.menuItemId.toString())
      if (dbItem.isAvailable === false) {
        if (!unavailableItems.some((u) => u.menuItemId === dbItem._id.toString())) {
          unavailableItems.push({
            menuItemId: dbItem._id.toString(),
            name: dbItem.name,
          })
        }
      }
    }

    if (unavailableItems.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'ITEMS_UNAVAILABLE',
        unavailable: unavailableItems,
        message: 'Some items in your order are currently unavailable. Please review your cart.',
      })
    }

    // 6. Validate item details and recalculate prices on the server (ignore client prices)
    let subtotalPaise = 0
    const validatedOrderItems = []

    for (const clientItem of items) {
      const dbItem = dbItemMap.get(clientItem.menuItemId.toString())

      // Quantity must be integer between 1 and 20
      const qty = parseInt(clientItem.quantity, 10)
      if (isNaN(qty) || qty < 1 || qty > 20) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity for '${dbItem.name}'. Must be an integer between 1 and 20.`,
        })
      }

      // Spice level validation
      let chosenSpice = ''
      if (dbItem.hasSpiceLevel) {
        if (clientItem.spiceLevel) {
          const spiceMatch = (dbItem.spiceLevels || []).find(
            (s) => s.toLowerCase() === String(clientItem.spiceLevel).toLowerCase()
          )
          if (!spiceMatch) {
            return res.status(400).json({
              success: false,
              message: `Invalid spice level '${clientItem.spiceLevel}' for '${dbItem.name}'. Options: ${(dbItem.spiceLevels || []).join(', ')}`,
            })
          }
          chosenSpice = spiceMatch
        } else {
          chosenSpice = (dbItem.spiceLevels && dbItem.spiceLevels[0]) || 'medium'
        }
      }

      // Extras validation (price is strictly taken from database)
      const matchedExtras = []
      if (Array.isArray(clientItem.extras) && clientItem.extras.length > 0) {
        const dbExtrasMap = new Map(
          (dbItem.extras || []).map((ex) => [ex.name.toLowerCase().trim(), ex])
        )

        for (const extraName of clientItem.extras) {
          if (typeof extraName !== 'string' || !extraName.trim()) continue
          const dbExtra = dbExtrasMap.get(extraName.toLowerCase().trim())
          if (!dbExtra) {
            return res.status(400).json({
              success: false,
              message: `Invalid customization option '${extraName}' for item '${dbItem.name}'`,
            })
          }
          matchedExtras.push({
            name: dbExtra.name,
            price: dbExtra.price, // Database price
          })
        }
      }

      const itemNotes = typeof clientItem.notes === 'string' ? clientItem.notes.slice(0, 200).trim() : ''

      // Line item calculation in integer paise
      const basePricePaise = Math.round(dbItem.price * 100)
      const extrasPaise = matchedExtras.reduce(
        (sum, ex) => sum + Math.round(ex.price * 100),
        0
      )
      const lineTotalPaise = (basePricePaise + extrasPaise) * qty
      subtotalPaise += lineTotalPaise

      validatedOrderItems.push({
        menuItemId: dbItem._id,
        name: dbItem.name,
        price: dbItem.price,
        quantity: qty,
        spiceLevel: chosenSpice,
        extras: matchedExtras,
        notes: itemNotes,
      })
    }

    // 7. Calculate tax and service charge in paise
    const taxPercent = restaurant.settings?.taxPercent || 0
    const serviceChargePercent = restaurant.settings?.serviceChargePercent || 0
    const taxPaise = Math.round((subtotalPaise * taxPercent) / 100)
    const serviceChargePaise = Math.round((subtotalPaise * serviceChargePercent) / 100)
    const totalPaise = subtotalPaise + taxPaise + serviceChargePaise

    // 8. Session Management
    const FOUR_HOURS_MS = 4 * 60 * 60 * 1000
    let session = await TableSession.findOne({
      restaurantId: restaurant._id,
      tableNumber: table.number,
      status: 'open',
    })

    if (session) {
      const lastActive = session.lastActivityAt
        ? new Date(session.lastActivityAt).getTime()
        : new Date(session.updatedAt).getTime()

      if (Date.now() - lastActive > FOUR_HOURS_MS) {
        session.status = 'closed'
        await session.save()
        session = null
      }
    }

    let sessionToken = session?.sessionToken
    if (!session) {
      sessionToken = crypto.randomBytes(24).toString('hex')
      session = await TableSession.create({
        restaurantId: restaurant._id,
        tableId: table._id,
        tableNumber: table.number,
        status: 'open',
        sessionToken,
        lastActivityAt: new Date(),
        customerName: trimmedName,
        customerPhone: trimmedPhone,
      })
    } else {
      if (trimmedName && !session.customerName) session.customerName = trimmedName
      if (trimmedPhone && !session.customerPhone) session.customerPhone = trimmedPhone
      session.lastActivityAt = new Date()
      await session.save()
    }

    // 9. Determine isReorder (true if session already has non-cancelled orders)
    const nonCancelledOrdersCount = await Order.countDocuments({
      sessionId: session._id,
      status: { $ne: 'cancelled' },
    })
    const isReorder = nonCancelledOrdersCount > 0

    // 10. Atomic Sequential Order Number
    const orderNumber = await getNextSequence(restaurant._id, 'orderNumber')

    // 11. Create Order
    const order = await Order.create({
      restaurantId: restaurant._id,
      sessionId: session._id,
      tableId: table._id,
      tableNumber: table.number,
      orderNumber,
      idempotencyKey: idempotencyKey.trim(),
      items: validatedOrderItems,
      note: trimmedNote,
      status: 'placed',
      isReorder,
    })

    // 12. Recalculate TableSession totals from non-cancelled orders
    await recalculateSessionTotals(session._id)

    // 13. Emit Socket.io event to restaurant room (never include phone numbers)
    const io = getIO()
    if (io) {
      io.to(`restaurant:${restaurant._id.toString()}`).emit('order:new', {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        itemCount: order.items.reduce((sum, it) => sum + it.quantity, 0),
        isReorder: order.isReorder,
      })
    }

    // 14. Return public response
    return res.status(201).json({
      success: true,
      order: {
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        status: order.status,
        items: order.items.map((it) => ({
          name: it.name,
          price: it.price,
          quantity: it.quantity,
          spiceLevel: it.spiceLevel,
          extras: it.extras,
          notes: it.notes,
        })),
        subtotal: Number((subtotalPaise / 100).toFixed(2)),
        tax: Number((taxPaise / 100).toFixed(2)),
        serviceCharge: Number((serviceChargePaise / 100).toFixed(2)),
        total: Number((totalPaise / 100).toFixed(2)),
        isReorder: order.isReorder,
      },
      sessionToken: session.sessionToken,
    })
  } catch (error) {
    // Handle duplicate key error gracefully if race condition occurs
    if (error.code === 11000 && error.keyPattern?.idempotencyKey) {
      try {
        const restaurant = await Restaurant.findOne({ slug: req.params.slug?.toLowerCase().trim() })
        if (restaurant) {
          const existing = await Order.findOne({
            restaurantId: restaurant._id,
            idempotencyKey: req.body?.idempotencyKey?.trim(),
          })
          if (existing) {
            const session = await TableSession.findById(existing.sessionId)
            return res.status(200).json({
              success: true,
              order: formatPublicOrder(existing, restaurant),
              sessionToken: session?.sessionToken || null,
              idempotent: true,
            })
          }
        }
      } catch (innerErr) {
        return next(innerErr)
      }
    }
    next(error)
  }
}

/**
 * @route   GET /api/public/:slug/orders/status?table=<n>&token=<sessionToken>
 * @desc    Get status of orders in the current table visit
 * @access  Public (Rate limited)
 */
export const getPublicOrderStatus = async (req, res, next) => {
  try {
    const { slug } = req.params
    const { table, token } = req.query

    if (!slug || !slug.trim()) {
      return res.status(400).json({ success: false, message: 'Restaurant slug is required' })
    }

    if (!table || !token) {
      return res.status(400).json({
        success: false,
        message: 'Table number and session token are required',
      })
    }

    const restaurant = await Restaurant.findOne({
      slug: slug.toLowerCase().trim(),
      isActive: true,
    })

    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' })
    }

    const session = await TableSession.findOne({
      restaurantId: restaurant._id,
      tableNumber: table.trim(),
      sessionToken: token.trim(),
      status: 'open',
    })

    if (!session) {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired session token for this table',
      })
    }

    const orders = await Order.find({ sessionId: session._id }).sort({ createdAt: 1 })

    return res.status(200).json({
      success: true,
      session: {
        status: session.status,
        subtotal: session.subtotal,
        tax: session.tax,
        serviceCharge: session.serviceCharge,
        total: session.total,
      },
      orders: orders.map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        items: o.items.map((it) => ({
          name: it.name,
          quantity: it.quantity,
        })),
        createdAt: o.createdAt,
      })),
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   GET /api/orders?status=&active=true&since=
 * @desc    Get restaurant orders (staff / management)
 * @access  Private (Staff / Reception / Manager / Owner)
 */
export const getStaffOrders = async (req, res, next) => {
  try {
    const restaurantId = req.user.restaurantId
    const role = req.user.role

    const filter = { restaurantId }

    // Role-based visibility:
    // "the 'staff' role sees only orders with status 'with_staff' or 'ready'"
    if (role === 'staff') {
      filter.status = { $in: ['with_staff', 'ready'] }
    } else {
      // Owner, Manager, Reception
      if (req.query.status) {
        filter.status = req.query.status
      } else if (req.query.active === 'true') {
        filter.status = { $in: ['placed', 'with_staff', 'ready'] }
      }
    }

    if (req.query.since) {
      const sinceDate = new Date(req.query.since)
      if (!isNaN(sinceDate.getTime())) {
        filter.createdAt = { $gt: sinceDate }
      }
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   PATCH /api/orders/:id/status
 * @desc    Update order status
 * @access  Private (Owner, Manager, Reception, Staff with role-based limits)
 */
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params
    const { status: targetStatus, reason } = req.body
    const userRole = req.user.role
    const restaurantId = req.user.restaurantId

    const allowedStatuses = ['placed', 'with_staff', 'ready', 'served', 'cancelled']
    if (!targetStatus || !allowedStatuses.includes(targetStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}`,
      })
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID' })
    }

    // Always filter by both order _id AND restaurantId (tenant isolation)
    const order = await Order.findOne({
      _id: id,
      restaurantId,
    })

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      })
    }

    const currentStatus = order.status

    if (currentStatus === targetStatus) {
      return res.status(200).json({ success: true, order })
    }

    // 1. Cancellation rules
    if (targetStatus === 'cancelled') {
      // "Cancelling is allowed only from 'placed' or 'with_staff' and only for owner, manager and reception."
      if (userRole === 'staff') {
        return res.status(403).json({
          success: false,
          message: 'Staff role is not authorized to cancel orders',
        })
      }

      if (currentStatus !== 'placed' && currentStatus !== 'with_staff') {
        return res.status(400).json({
          success: false,
          message: `Cannot cancel an order that is already '${currentStatus}'`,
        })
      }
    } else {
      // 2. Forward transition rules: placed -> with_staff -> ready -> served
      const validTransitions = {
        placed: ['with_staff'],
        with_staff: ['ready'],
        ready: ['served'],
        served: [],
        cancelled: [],
      }

      if (!validTransitions[currentStatus]?.includes(targetStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid status transition from '${currentStatus}' to '${targetStatus}'. Allowed: ${(validTransitions[currentStatus] || []).join(', ') || 'none'}`,
        })
      }

      // 3. Staff role permissions:
      // "the 'staff' role can only do with_staff -> ready and ready -> served."
      if (userRole === 'staff') {
        const staffAllowed =
          (currentStatus === 'with_staff' && targetStatus === 'ready') ||
          (currentStatus === 'ready' && targetStatus === 'served')

        if (!staffAllowed) {
          return res.status(403).json({
            success: false,
            message: 'Staff role can only transition orders from with_staff to ready, or ready to served',
          })
        }
      }
    }

    // Apply status update
    order.status = targetStatus
    if (targetStatus === 'cancelled' && typeof reason === 'string') {
      order.cancelReason = reason.slice(0, 200).trim()
    }

    await order.save()

    // Recompute session totals (cancelled order is excluded from total)
    await recalculateSessionTotals(order.sessionId)

    // Emit Socket.io update to restaurant room
    const io = getIO()
    if (io) {
      io.to(`restaurant:${restaurantId.toString()}`).emit('order:updated', {
        orderId: order._id.toString(),
        status: order.status,
      })
    }

    return res.status(200).json({
      success: true,
      order,
    })
  } catch (error) {
    next(error)
  }
}
