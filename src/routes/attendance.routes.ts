import { Router } from 'express';
import {
  getAttendance,
  markAttendance,
  updateAttendance,
  getAttendanceSummary,
} from '../controllers/attendance.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { markAttendanceSchema, updateAttendanceSchema } from '../validators/attendance.validator';

const router = Router();

router.use(authenticate);

router.get('/', getAttendance);
router.get('/summary', getAttendanceSummary);
router.post('/', authorize('ADMIN'), validateBody(markAttendanceSchema), markAttendance);
router.put('/:id', authorize('ADMIN'), validateBody(updateAttendanceSchema), updateAttendance);

export default router;
