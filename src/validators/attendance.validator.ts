import { z } from 'zod';

export const markAttendanceSchema = z.object({
  employeeId: z.string().min(1, 'Employee is required'),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), 'Valid date is required'),
  status: z.enum(['Present', 'Absent', 'Half Day', 'Leave']),
  checkIn: z.string().trim().max(20).optional().default(''),
  checkOut: z.string().trim().max(20).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
});

export const updateAttendanceSchema = z.object({
  status: z.enum(['Present', 'Absent', 'Half Day', 'Leave']).optional(),
  checkIn: z.string().trim().max(20).optional(),
  checkOut: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
});
