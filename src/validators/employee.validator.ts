import { z } from 'zod';

export const createEmployeeSchema = z.object({
  employeeId: z.string().trim().min(2, 'Employee ID is required').max(30).toUpperCase(),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
  gender: z.enum(['Male', 'Female', 'Other', 'Prefer not to say']),
  dateOfBirth: z.string().refine((val) => !isNaN(Date.parse(val)), 'Valid date of birth is required'),
  address: z.string().trim().min(3, 'Address is required').max(300),
  department: z.string().trim().min(2, 'Department is required').max(80),
  designation: z.string().trim().min(2, 'Designation is required').max(80),
  joiningDate: z.string().refine((val) => !isNaN(Date.parse(val)), 'Valid joining date is required'),
  employmentType: z.enum(['Full-Time', 'Part-Time', 'Contract', 'Intern']).default('Full-Time'),
  reportingManager: z.string().trim().max(120).optional().default(''),
  salary: z.coerce.number().min(0, 'Salary must be non-negative'),
  employmentStatus: z.enum(['Active', 'On Leave', 'Terminated', 'Resigned']).default('Active'),
  temporaryPassword: z.string().min(6, 'Temporary password must be at least 6 characters'),
  role: z.enum(['ADMIN', 'EMPLOYEE']).default('EMPLOYEE'),
});

export const updateEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  gender: z.enum(['Male', 'Female', 'Other', 'Prefer not to say']).optional(),
  dateOfBirth: z.string().refine((val) => !isNaN(Date.parse(val)), 'Valid date of birth is required').optional(),
  address: z.string().trim().min(3).max(300).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  designation: z.string().trim().min(2).max(80).optional(),
  joiningDate: z.string().refine((val) => !isNaN(Date.parse(val)), 'Valid joining date is required').optional(),
  employmentType: z.enum(['Full-Time', 'Part-Time', 'Contract', 'Intern']).optional(),
  reportingManager: z.string().trim().max(120).optional(),
  salary: z.coerce.number().min(0).optional(),
  employmentStatus: z.enum(['Active', 'On Leave', 'Terminated', 'Resigned']).optional(),
  role: z.enum(['ADMIN', 'EMPLOYEE']).optional(),
});
