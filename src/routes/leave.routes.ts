import { Router } from 'express';
import {
  getLeaves,
  getLeaveById,
  applyLeave,
  approveLeave,
  rejectLeave,
  cancelLeave,
} from '../controllers/leave.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { applyLeaveSchema, approveLeaveSchema, rejectLeaveSchema } from '../validators/leave.validator';

const router = Router();

router.use(authenticate);

router.get('/', getLeaves);
router.post('/', validateBody(applyLeaveSchema), applyLeave);
router.get('/:id', getLeaveById);
router.patch('/:id/approve', authorize('ADMIN'), validateBody(approveLeaveSchema), approveLeave);
router.patch('/:id/reject', authorize('ADMIN'), validateBody(rejectLeaveSchema), rejectLeave);
router.patch('/:id/cancel', cancelLeave);

export default router;
