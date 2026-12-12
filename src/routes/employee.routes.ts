import { Router } from 'express';
import {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
} from '../controllers/employee.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createEmployeeSchema, updateEmployeeSchema } from '../validators/employee.validator';

const router = Router();

router.use(authenticate);

router.get('/', authorize('ADMIN'), getEmployees);
router.post('/', authorize('ADMIN'), validateBody(createEmployeeSchema), createEmployee);
router.get('/:id', getEmployeeById);
router.put('/:id', authorize('ADMIN'), validateBody(updateEmployeeSchema), updateEmployee);
router.delete('/:id', authorize('ADMIN'), deleteEmployee);

export default router;
