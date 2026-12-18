import mongoose from 'mongoose'
import { MenuItem } from '../models/MenuItem.js'
import { Category } from '../models/Category.js'
import { clearMenuCache } from '../utils/menuCache.js'
import { emitMenuAvailability } from '../config/socket.js'
import {
  validateImageMagicBytes,
  processAndSaveDishImage,
  deleteImageFiles,
  countRestaurantImages,
} from '../utils/imageService.js'

/**
 * @route   POST /api/menu-items
 * @desc    Create a menu item
 * @access  Owner, Manager
 */
export const createMenuItem = async (req, res, next) => {
  try {
    const {
      categoryId,
      name,
      nameHi,
      description,
      price,
      isVeg,
      imageUrl,
      isAvailable,
      hasSpiceLevel,
      spiceLevels,
      extras,
      sortOrder,
    } = req.body

    const restaurantId = req.user.restaurantId

    // 1. Validate required fields
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Item name is required' })
    }

    if (price === undefined || isNaN(price) || Number(price) < 0) {
      return res.status(400).json({ success: false, message: 'Price must be a number greater than or equal to 0' })
    }

    if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({ success: false, message: 'Valid categoryId is required' })
    }

    // 2. Validate category belongs to the SAME restaurant
    const category = await Category.findOne({ _id: categoryId, restaurantId })
    if (!category) {
      return res.status(400).json({
        success: false,
        message: 'The specified category does not exist in your restaurant',
      })
    }

    // 3. Sanitize extras if provided
    let cleanExtras = []
    if (Array.isArray(extras)) {
      cleanExtras = extras
        .filter(e => e && e.name && typeof e.name === 'string' && !isNaN(e.price))
        .map(e => ({ name: e.name.trim(), price: Math.max(0, Number(e.price)) }))
    }

    // 4. Create Menu Item
    const menuItem = await MenuItem.create({
      restaurantId,
      categoryId: category._id,
      name: name.trim(),
      nameHi: nameHi ? nameHi.trim() : '',
      description: description ? description.trim() : '',
      price: Number(price),
      isVeg: typeof isVeg === 'boolean' ? isVeg : true,
      imageUrl: imageUrl ? imageUrl.trim() : '',
      isAvailable: typeof isAvailable === 'boolean' ? isAvailable : true,
      hasSpiceLevel: typeof hasSpiceLevel === 'boolean' ? hasSpiceLevel : false,
      spiceLevels: Array.isArray(spiceLevels) && spiceLevels.length > 0 ? spiceLevels : ['mild', 'medium', 'spicy'],
      extras: cleanExtras,
      sortOrder: typeof sortOrder === 'number' ? sortOrder : 0,
    })

    // Invalidate public menu cache
    clearMenuCache(restaurantId)

    return res.status(201).json({
      success: true,
      message: 'Menu item created successfully',
      menuItem,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   GET /api/menu-items
 * @desc    Get menu items with optional categoryId, search, and isAvailable filters
 * @access  Any authenticated restaurant staff (owner, manager, reception, staff)
 */
export const getMenuItems = async (req, res, next) => {
  try {
    const restaurantId = req.user.restaurantId
    const { categoryId, search, isAvailable } = req.query

    const filter = { restaurantId }

    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
      filter.categoryId = categoryId
    }

    if (search && search.trim()) {
      filter.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { nameHi: { $regex: search.trim(), $options: 'i' } },
      ]
    }

    if (isAvailable !== undefined) {
      filter.isAvailable = isAvailable === 'true' || isAvailable === true
    }

    const items = await MenuItem.find(filter)
      .populate('categoryId', 'name nameHi')
      .sort({ sortOrder: 1, name: 1 })

    return res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   PATCH /api/menu-items/:id
 * @desc    Update menu item details (whitelist fields, category tenant check)
 * @access  Owner, Manager
 */
export const updateMenuItem = async (req, res, next) => {
  try {
    const { id } = req.params
    const restaurantId = req.user.restaurantId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID' })
    }

    const item = await MenuItem.findOne({ _id: id, restaurantId })
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your restaurant' })
    }

    const {
      categoryId,
      name,
      nameHi,
      description,
      price,
      isVeg,
      imageUrl,
      isAvailable,
      hasSpiceLevel,
      spiceLevels,
      extras,
      sortOrder,
    } = req.body

    // Validate category if changing
    if (categoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return res.status(400).json({ success: false, message: 'Invalid categoryId' })
      }
      const category = await Category.findOne({ _id: categoryId, restaurantId })
      if (!category) {
        return res.status(400).json({
          success: false,
          message: 'The specified category does not exist in your restaurant',
        })
      }
      item.categoryId = category._id
    }

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ success: false, message: 'Item name cannot be empty' })
      item.name = name.trim()
    }
    if (nameHi !== undefined) item.nameHi = nameHi.trim()
    if (description !== undefined) item.description = description.trim()
    if (price !== undefined) {
      if (isNaN(price) || Number(price) < 0) {
        return res.status(400).json({ success: false, message: 'Price cannot be negative' })
      }
      item.price = Number(price)
    }
    if (typeof isVeg === 'boolean') item.isVeg = isVeg
    if (imageUrl !== undefined) item.imageUrl = imageUrl.trim()
    if (typeof isAvailable === 'boolean') item.isAvailable = isAvailable
    if (typeof hasSpiceLevel === 'boolean') item.hasSpiceLevel = hasSpiceLevel
    if (Array.isArray(spiceLevels)) item.spiceLevels = spiceLevels
    if (Array.isArray(extras)) {
      item.extras = extras
        .filter(e => e && e.name && !isNaN(e.price))
        .map(e => ({ name: e.name.trim(), price: Math.max(0, Number(e.price)) }))
    }
    if (typeof sortOrder === 'number') item.sortOrder = sortOrder

    await item.save()

    // Invalidate public menu cache
    clearMenuCache(restaurantId)

    return res.status(200).json({
      success: true,
      message: 'Menu item updated successfully',
      menuItem: item,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   DELETE /api/menu-items/:id
 * @desc    Delete a menu item
 * @access  Owner, Manager
 */
export const deleteMenuItem = async (req, res, next) => {
  try {
    const { id } = req.params
    const restaurantId = req.user.restaurantId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID' })
    }

    const item = await MenuItem.findOne({ _id: id, restaurantId })
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your restaurant' })
    }

    // Delete associated image files from disk if present
    if (item.image && item.image.url) {
      deleteImageFiles(item.image.url, item.image.thumbUrl)
    }

    await MenuItem.deleteOne({ _id: item._id, restaurantId })

    // Invalidate public menu cache
    clearMenuCache(restaurantId)

    return res.status(200).json({
      success: true,
      message: `Menu item '${item.name}' deleted successfully`,
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   PATCH /api/menu-items/reorder
 * @desc    Reorder multiple menu items [{ id, sortOrder }]
 * @access  Owner, Manager
 */
export const reorderMenuItems = async (req, res, next) => {
  try {
    const { items } = req.body
    const restaurantId = req.user.restaurantId

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Expected an array of items [{ id, sortOrder }]',
      })
    }

    const bulkOps = items
      .filter(item => item && mongoose.Types.ObjectId.isValid(item.id))
      .map(item => ({
        updateOne: {
          filter: { _id: item.id, restaurantId },
          update: { $set: { sortOrder: Number(item.sortOrder) || 0 } },
        },
      }))

    if (bulkOps.length > 0) {
      await MenuItem.bulkWrite(bulkOps)
    }

    // Invalidate public menu cache
    clearMenuCache(restaurantId)

    return res.status(200).json({
      success: true,
      message: 'Menu items reordered successfully',
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   PATCH /api/menu-items/:id/availability
 * @desc    Toggle dish availability live (on/off) and broadcast via WebSocket
 * @access  Any restaurant user (owner, manager, reception, staff)
 */
export const toggleAvailability = async (req, res, next) => {
  try {
    const { id } = req.params
    const { isAvailable } = req.body
    const restaurantId = req.user.restaurantId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID' })
    }

    if (typeof isAvailable !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Body must contain boolean field: { "isAvailable": true | false }',
      })
    }

    const item = await MenuItem.findOne({ _id: id, restaurantId })
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your restaurant' })
    }

    item.isAvailable = isAvailable
    await item.save()

    // 1. Invalidate public menu cache immediately
    clearMenuCache(restaurantId)

    // 2. Broadcast live event via Socket.io to the restaurant room
    emitMenuAvailability(restaurantId, {
      itemId: item._id.toString(),
      isAvailable: item.isAvailable,
    })

    return res.status(200).json({
      success: true,
      message: `Dish '${item.name}' marked as ${item.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'}`,
      item: {
        id: item._id,
        name: item.name,
        isAvailable: item.isAvailable,
        updatedAt: item.updatedAt,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   POST /api/menu-items/:id/image
 * @desc    Upload and process dish photo (800x600 WebP + 400x300 thumbnail)
 * @access  Owner, Manager
 */
export const uploadDishImage = async (req, res, next) => {
  try {
    const { id } = req.params
    const restaurantId = req.user.restaurantId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID' })
    }

    const item = await MenuItem.findOne({ _id: id, restaurantId })
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your restaurant' })
    }

    // Check soft limit of 400 images
    const currentCount = countRestaurantImages(restaurantId)
    if (currentCount >= 400 && (!item.image || !item.image.url)) {
      return res.status(400).json({
        success: false,
        message: 'Upload limit reached. Maximum 400 dish images per restaurant.',
      })
    }

    // Check file presence
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, message: 'Please upload an image file.' })
    }

    // Check magic bytes (JPEG, PNG, WebP only)
    const detectedFormat = validateImageMagicBytes(req.file.buffer)
    if (!detectedFormat) {
      return res.status(400).json({
        success: false,
        message: 'Invalid image format. Only JPEG, PNG, and WebP images are allowed.',
      })
    }

    // Delete old image files if replacing
    if (item.image && item.image.url) {
      deleteImageFiles(item.image.url, item.image.thumbUrl)
    }

    // Process with sharp and save WebP
    const { url, thumbUrl } = await processAndSaveDishImage(req.file.buffer, restaurantId)

    item.image = { url, thumbUrl }
    await item.save()

    // Invalidate public menu cache
    clearMenuCache(restaurantId)

    return res.status(200).json({
      success: true,
      message: 'Image uploaded successfully',
      image: {
        url: item.image.url,
        thumbUrl: item.image.thumbUrl,
      },
    })
  } catch (error) {
    next(error)
  }
}

/**
 * @route   DELETE /api/menu-items/:id/image
 * @desc    Remove dish photo files and clear fields
 * @access  Owner, Manager
 */
export const deleteDishImage = async (req, res, next) => {
  try {
    const { id } = req.params
    const restaurantId = req.user.restaurantId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid menu item ID' })
    }

    const item = await MenuItem.findOne({ _id: id, restaurantId })
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found in your restaurant' })
    }

    if (item.image && item.image.url) {
      deleteImageFiles(item.image.url, item.image.thumbUrl)
      item.image = { url: null, thumbUrl: null }
      await item.save()
    }

    // Invalidate public menu cache
    clearMenuCache(restaurantId)

    return res.status(200).json({
      success: true,
      message: 'Dish image removed successfully',
      image: null,
    })
  } catch (error) {
    next(error)
  }
}
