import { Restaurant } from '../models/Restaurant.js'
import { Table } from '../models/Table.js'
import { Category } from '../models/Category.js'
import { MenuItem } from '../models/MenuItem.js'
import { getMenuCache, setMenuCache } from '../utils/menuCache.js'
import { safeTokenCompare } from '../utils/qrHelper.js'

/**
 * @route   GET /api/public/:slug/menu?table=<number>
 * @desc    Get public digital menu for customer QR landing page
 * @access  Public (Rate limited: 120 req / 5 min)
 */
export const getPublicMenu = async (req, res, next) => {
  try {
    const { slug } = req.params
    const { table: tableNumber } = req.query

    if (!slug || !slug.trim()) {
      return res.status(400).json({ success: false, message: 'Restaurant slug is required' })
    }

    const normalizedSlug = slug.toLowerCase().trim()

    // 1. Check in-memory menu cache for this restaurant slug
    let menuData = getMenuCache(normalizedSlug)

    if (!menuData) {
      // 2. Fetch active restaurant from database
      const restaurant = await Restaurant.findOne({
        slug: normalizedSlug,
        isActive: true,
      })

      if (!restaurant) {
        return res.status(404).json({
          success: false,
          message: 'Sorry, this restaurant was not found or is currently unavailable.',
        })
      }

      // 3. Fetch active categories for this restaurant
      const categories = await Category.find({
        restaurantId: restaurant._id,
        isActive: true,
      }).sort({ sortOrder: 1, name: 1 })

      // 4. Fetch all menu items for these active categories
      // Note: unavailable items MUST STILL be returned with isAvailable: false
      const categoryIds = categories.map(c => c._id)
      const menuItems = await MenuItem.find({
        restaurantId: restaurant._id,
        categoryId: { $in: categoryIds },
      }).sort({ sortOrder: 1, name: 1 })

      // Group items under each category
      const itemsByCategory = {}
      menuItems.forEach(item => {
        const catId = item.categoryId.toString()
        if (!itemsByCategory[catId]) {
          itemsByCategory[catId] = []
        }
        let resolvedImage = null
        if (item.image && item.image.url) {
          resolvedImage = {
            url: item.image.url,
            thumbUrl: item.image.thumbUrl || item.image.url,
          }
        } else if (item.imageUrl && item.imageUrl.trim()) {
          resolvedImage = {
            url: item.imageUrl.trim(),
            thumbUrl: item.imageUrl.trim(),
          }
        }

        itemsByCategory[catId].push({
          id: item._id,
          name: item.name,
          nameHi: item.nameHi || '',
          description: item.description || '',
          price: item.price,
          isVeg: item.isVeg,
          imageUrl: item.imageUrl || '',
          image: resolvedImage,
          isAvailable: item.isAvailable, // can be false (greyed out)
          hasSpiceLevel: item.hasSpiceLevel,
          spiceLevels: item.spiceLevels,
          extras: item.extras || [],
          sortOrder: item.sortOrder,
        })
      })

      const formattedCategories = categories.map(cat => ({
        id: cat._id,
        name: cat.name,
        nameHi: cat.nameHi || '',
        sortOrder: cat.sortOrder,
        items: itemsByCategory[cat._id.toString()] || [],
      }))

      // Prepare clean public response object
      // (Never leak internal fields like restaurantId, user data, plan status, etc.)
      menuData = {
        restaurantId: restaurant._id.toString(),
        restaurant: {
          name: restaurant.name,
          slug: restaurant.slug,
          logoUrl: restaurant.logoUrl || '',
          currency: restaurant.settings?.currency || 'INR',
          taxPercent: restaurant.settings?.taxPercent || 0,
          serviceChargePercent: restaurant.settings?.serviceChargePercent || 0,
        },
        categories: formattedCategories,
      }

      // Store in 10-second TTL cache
      setMenuCache(normalizedSlug, menuData, restaurant._id)
    }

    // 5. Dynamic table validation if table query parameter is provided
    let tableInfo = null
    if (tableNumber && tableNumber.toString().trim()) {
      const trimmedTableNumber = tableNumber.toString().trim()
      const table = await Table.findOne({
        restaurantId: menuData.restaurantId,
        number: trimmedTableNumber,
      }).select('+qrToken')

      const kParam = req.query.k ? String(req.query.k).trim() : null
      const canOrder = Boolean(
        table &&
        table.isActive &&
        kParam &&
        table.qrToken &&
        safeTokenCompare(kParam, table.qrToken)
      )

      tableInfo = {
        number: trimmedTableNumber,
        label: table ? table.label : `Table ${trimmedTableNumber}`,
        valid: Boolean(table && table.isActive),
        canOrder,
      }
    }

    return res.status(200).json({
      success: true,
      restaurant: menuData.restaurant,
      table: tableInfo,
      categories: menuData.categories,
    })
  } catch (error) {
    next(error)
  }
}
