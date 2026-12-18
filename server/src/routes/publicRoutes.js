import { Router } from 'express'
import { getPublicMenu } from '../controllers/publicController.js'
import { createPublicOrder, getPublicOrderStatus } from '../controllers/orderController.js'
import {
  publicMenuRateLimiter,
  publicOrderIpRateLimiter,
  publicOrderTableRateLimiter,
  publicOrderStatusRateLimiter,
} from '../middleware/rateLimiter.js'

const router = Router()

// Rate-limited public menu endpoint for customer QR scans
router.get('/:slug/menu', publicMenuRateLimiter, getPublicMenu)

// Customer order submission: 100 req / 10 min per IP + 10 orders / 10 min per table
router.post(
  '/:slug/orders',
  publicOrderIpRateLimiter,
  publicOrderTableRateLimiter,
  createPublicOrder
)

// Customer order status polling for active table visit
router.get('/:slug/orders/status', publicOrderStatusRateLimiter, getPublicOrderStatus)

export default router
