import { Restaurant } from '../models/Restaurant.js'
import { clearMenuCache } from '../utils/menuCache.js'

/**
 * @route   GET /api/restaurant/me
 * @desc    Get current user's restaurant details
 * @access  Any logged-in restaurant user (owner, manager, reception, staff)
 */
export const getMyRestaurant = async (req, res, next) => {
  try {
    const restaurantId = req.user.restaurantId
    if (!restaurantId) {
      return res.status(403).json({ success: false, message: 'User is not associated with any restaurant' })
    }

    const restaurant = await Restaurant.findById(restaurantId)
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' })
    }

    const data = {
      id: restaurant._id,
      name: restaurant.name,
      slug: restaurant.slug,
      phone: restaurant.phone || '',
      city: restaurant.city || '',
      address: restaurant.address || '',
      logoUrl: restaurant.logoUrl || '',
      settings: {
        currency: restaurant.settings?.currency || 'INR',
        taxPercent: restaurant.settings?.taxPercent ?? 0,
        serviceChargePercent: restaurant.settings?.serviceChargePercent ?? 0,
      },
    }

    // Owner only can view plan info
    if (req.user.role === 'owner') {
      data.plan = {
        status: restaurant.plan?.status || 'pilot',
        pilotEndsAt: restaurant.plan?.pilotEndsAt,
      }
    }

    return res.status(200).json({
      success: true,
      restaurant: data,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   PATCH /api/restaurant/me
 * @desc    Update restaurant details (owner only)
 * @access  Owner only
 */
export const updateMyRestaurant = async (req, res, next) => {
  try {
    const restaurantId = req.user.restaurantId
    if (!restaurantId) {
      return res.status(403).json({ success: false, message: 'User is not associated with any restaurant' })
    }

    const restaurant = await Restaurant.findById(restaurantId)
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' })
    }

    const { name, phone, city, address, logoUrl, taxPercent, serviceChargePercent } = req.body

    // 1. Validate name (1 to 80 chars)
    if (name !== undefined) {
      const trimmed = String(name).trim()
      if (!trimmed || trimmed.length > 80) {
        return res.status(400).json({
          success: false,
          message: 'Restaurant name must be between 1 and 80 characters',
        })
      }
      restaurant.name = trimmed
    }

    // 2. Validate phone (10-digit Indian mobile or empty)
    if (phone !== undefined) {
      const trimmedPhone = String(phone).trim()
      if (trimmedPhone !== '' && !/^[6-9]\d{9}$/.test(trimmedPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Phone must be a valid 10-digit Indian mobile number (starting with 6-9) or empty',
        })
      }
      restaurant.phone = trimmedPhone
    }

    // 3. City and Address
    if (city !== undefined) {
      restaurant.city = String(city).trim()
    }
    if (address !== undefined) {
      restaurant.address = String(address).trim()
    }

    // 4. Logo URL (must be an https URL or empty)
    if (logoUrl !== undefined) {
      const trimmedLogo = String(logoUrl).trim()
      if (trimmedLogo !== '' && !/^https:\/\/[^\s]+$/i.test(trimmedLogo)) {
        return res.status(400).json({
          success: false,
          message: 'Logo URL must be an https URL or empty',
        })
      }
      restaurant.logoUrl = trimmedLogo
    }

    // 5. Tax Percent (0 to 28)
    if (taxPercent !== undefined) {
      const taxNum = Number(taxPercent)
      if (isNaN(taxNum) || taxNum < 0 || taxNum > 28) {
        return res.status(400).json({
          success: false,
          message: 'taxPercent must be between 0 and 28',
        })
      }
      restaurant.settings.taxPercent = taxNum
    }

    // 6. Service Charge Percent (0 to 20)
    if (serviceChargePercent !== undefined) {
      const scNum = Number(serviceChargePercent)
      if (isNaN(scNum) || scNum < 0 || scNum > 20) {
        return res.status(400).json({
          success: false,
          message: 'serviceChargePercent must be between 0 and 20',
        })
      }
      restaurant.settings.serviceChargePercent = scNum
    }

    // Note: Never allow changing slug, plan, isActive, or anything else.
    // They are not read from req.body and remain completely untouched.

    await restaurant.save()

    // Clear public menu cache so customer bill previews reflect new tax/charges
    clearMenuCache(restaurant._id, restaurant.slug)

    const responseData = {
      id: restaurant._id,
      name: restaurant.name,
      slug: restaurant.slug,
      phone: restaurant.phone,
      city: restaurant.city,
      address: restaurant.address,
      logoUrl: restaurant.logoUrl,
      settings: {
        currency: restaurant.settings?.currency || 'INR',
        taxPercent: restaurant.settings?.taxPercent ?? 0,
        serviceChargePercent: restaurant.settings?.serviceChargePercent ?? 0,
      },
      plan: {
        status: restaurant.plan?.status || 'pilot',
        pilotEndsAt: restaurant.plan?.pilotEndsAt,
      },
    }

    return res.status(200).json({
      success: true,
      message: 'Restaurant settings updated successfully',
      restaurant: responseData,
    })
  } catch (error) {
    next(error)
  }
}
