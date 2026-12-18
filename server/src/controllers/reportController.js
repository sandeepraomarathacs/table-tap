import mongoose from 'mongoose'
import { Order } from '../models/Order.js'
import { TableSession } from '../models/TableSession.js'
import { MenuItem } from '../models/MenuItem.js'

const KOLKATA_OFFSET_MS = 5.5 * 60 * 60 * 1000

/**
 * Get date range in Asia/Kolkata timezone
 */
const getKolkataDateRanges = (range) => {
  const now = new Date()
  const kolkataNow = new Date(now.getTime() + KOLKATA_OFFSET_MS)

  const kolkataYear = kolkataNow.getUTCFullYear()
  const kolkataMonth = kolkataNow.getUTCMonth()
  const kolkataDate = kolkataNow.getUTCDate()

  // Start of today in UTC
  const startOfTodayUtc = new Date(
    Date.UTC(kolkataYear, kolkataMonth, kolkataDate) - KOLKATA_OFFSET_MS
  )

  // Start of 7 days ago (6 days prior + today = 7 days) in UTC
  const startOf7dUtc = new Date(
    Date.UTC(kolkataYear, kolkataMonth, kolkataDate - 6) - KOLKATA_OFFSET_MS
  )

  const startTime = range === 'today' ? startOfTodayUtc : startOf7dUtc

  return { startTime, startOfTodayUtc, startOf7dUtc, kolkataYear, kolkataMonth, kolkataDate }
}

/**
 * Format Date to YYYY-MM-DD in Asia/Kolkata
 */
const formatKolkataDate = (date) => {
  const kDate = new Date(date.getTime() + KOLKATA_OFFSET_MS)
  const y = kDate.getUTCFullYear()
  const m = String(kDate.getUTCMonth() + 1).padStart(2, '0')
  const d = String(kDate.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * @route   GET /api/reports/summary?range=today|7d
 * @desc    Get dashboard reports summary
 * @access  Owner, Manager only
 */
export const getReportsSummary = async (req, res, next) => {
  try {
    const { range } = req.query
    const restaurantId = req.user.restaurantId

    // 1. Validate range parameter
    if (!range || (range !== 'today' && range !== '7d')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid range parameter. Valid values are: today, 7d.',
      })
    }

    const { startTime, startOf7dUtc, kolkataYear, kolkataMonth, kolkataDate } =
      getKolkataDateRanges(range)

    // 2. Count non-cancelled orders within range
    const ordersCount = await Order.countDocuments({
      restaurantId,
      status: { $ne: 'cancelled' },
      createdAt: { $gte: startTime },
    })

    // 3. Collection (sum of total of PAID sessions by paidAt within range)
    // Use integer paise internally to avoid floating-point inaccuracies
    const collectionAggregation = await TableSession.aggregate([
      {
        $match: {
          restaurantId,
          paymentStatus: 'paid',
          paidAt: { $gte: startTime },
        },
      },
      {
        $group: {
          _id: null,
          totalRupees: { $sum: '$total' },
        },
      },
    ])

    const rawCollectionRupees = collectionAggregation[0]?.totalRupees || 0
    const collectionPaise = Math.round(rawCollectionRupees * 100)
    const collection = collectionPaise / 100

    // 4. Average Order Value
    const averageOrderValue =
      ordersCount > 0 ? Math.round((collection / ordersCount) * 100) / 100 : 0

    // 5. Open tables currently
    const openTablesNow = await TableSession.countDocuments({
      restaurantId,
      status: { $in: ['open', 'billed'] },
    })

    // 6. 7-day daily series (always 7 days regardless of range for chart view)
    // Generate the 7 days array
    const dateMap = new Map()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.UTC(kolkataYear, kolkataMonth, kolkataDate - i))
      const dateStr = d.toISOString().split('T')[0]
      dateMap.set(dateStr, { date: dateStr, orders: 0, collection: 0, paise: 0 })
    }

    // Aggregate orders by day for the 7 days
    const dailyOrders = await Order.aggregate([
      {
        $match: {
          restaurantId,
          status: { $ne: 'cancelled' },
          createdAt: { $gte: startOf7dUtc },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'Asia/Kolkata',
            },
          },
          count: { $sum: 1 },
        },
      },
    ])

    for (const item of dailyOrders) {
      if (dateMap.has(item._id)) {
        dateMap.get(item._id).orders = item.count
      }
    }

    // Aggregate paid sessions by day for the 7 days
    const dailyCollections = await TableSession.aggregate([
      {
        $match: {
          restaurantId,
          paymentStatus: 'paid',
          paidAt: { $gte: startOf7dUtc },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$paidAt',
              timezone: 'Asia/Kolkata',
            },
          },
          total: { $sum: '$total' },
        },
      },
    ])

    for (const item of dailyCollections) {
      if (dateMap.has(item._id)) {
        const paise = Math.round((item.total || 0) * 100)
        dateMap.get(item._id).paise = paise
        dateMap.get(item._id).collection = paise / 100
      }
    }

    const dailySeries = Array.from(dateMap.values()).map(({ date, orders, collection }) => ({
      date,
      orders,
      collection,
    }))

    // 7. Top 5 dishes by quantity (non-cancelled within range)
    const topDishes = await Order.aggregate([
      {
        $match: {
          restaurantId,
          status: { $ne: 'cancelled' },
          createdAt: { $gte: startTime },
        },
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.name',
          quantity: { $sum: '$items.quantity' },
        },
      },
      { $sort: { quantity: -1 } },
      { $limit: 5 },
      {
        $project: {
          _id: 0,
          name: '$_id',
          quantity: 1,
        },
      },
    ])

    // 8. Orders waiting over 10 minutes right now
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000)
    const waitingOverTenMinutes = await Order.countDocuments({
      restaurantId,
      status: { $in: ['placed', 'with_staff'] },
      createdAt: { $lt: tenMinutesAgo },
    })

    // 9. Unavailable dishes (names only, max 10)
    const unavailableItems = await MenuItem.find({
      restaurantId,
      isAvailable: false,
    })
      .select('name')
      .limit(10)

    const unavailableDishes = unavailableItems.map((item) => item.name)

    return res.status(200).json({
      success: true,
      range,
      ordersCount,
      collection,
      averageOrderValue,
      openTablesNow,
      dailySeries,
      topDishes,
      waitingOverTenMinutes,
      unavailableDishes,
    })
  } catch (error) {
    next(error)
  }
}
