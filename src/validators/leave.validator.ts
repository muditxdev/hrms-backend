import { z } from 'zod';

export const applyLeaveSchema = z
  .object({
    leaveType: z.enum(['Casual Leave', 'Sick Leave', 'Earned Leave']),
    startDate: z.string().refine((val) => !isNaN(Date.parse(val)), 'Valid start date is required'),
    endDate: z.string().refine((val) => !isNaN(Date.parse(val)), 'Valid end date is required'),
    reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(1000),
  })
  .refine((data) => new Date(data.endDate) >= new Date(data.startDate), {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  });

export const rejectLeaveSchema = z.object({
  reviewRemarks: z.string().trim().min(3, 'Please provide rejection remarks (min 3 characters)').max(500),
});

export const approveLeaveSchema = z.object({
  reviewRemarks: z.string().trim().max(500).optional().default(''),
});
