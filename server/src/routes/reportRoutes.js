import { Router } from 'express'
import { getReportsSummary } from '../controllers/reportController.js'
import { protect, authorize, tenantScope } from '../middleware/auth.js'

const router = Router()

// Reports require authenticated owner or manager
router.use(protect, tenantScope)
router.get('/summary', authorize('owner', 'manager'), getReportsSummary)

export default router
