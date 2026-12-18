import { Router } from 'express'
import { getMyRestaurant, updateMyRestaurant } from '../controllers/restaurantController.js'
import { protect, authorize, tenantScope } from '../middleware/auth.js'

const router = Router()

// All restaurant routes require authenticated tenant user
router.use(protect, tenantScope)

// GET /api/restaurant/me: any logged-in restaurant user
router.get('/me', authorize('owner', 'manager', 'reception', 'staff'), getMyRestaurant)

// PATCH /api/restaurant/me: owner only
router.patch('/me', authorize('owner'), updateMyRestaurant)

export default router
