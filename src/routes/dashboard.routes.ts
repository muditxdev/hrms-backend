import { Router } from 'express';
import { getAdminDashboard, getEmployeeDashboard } from '../controllers/dashboard.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/admin', authorize('ADMIN'), getAdminDashboard);
router.get('/employee', getEmployeeDashboard);

export default router;
