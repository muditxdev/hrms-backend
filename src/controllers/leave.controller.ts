import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Leave, LeaveType } from '../models/Leave';
import { Employee } from '../models/Employee';
import { Attendance } from '../models/Attendance';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';
import { normalizeDateUTC, calculateInclusiveDays } from '../utils/date';
import { logActivity } from '../services/activity.service';

const leaveTypeToBalanceKey = (leaveType: LeaveType): 'casual' | 'sick' | 'earned' => {
  switch (leaveType) {
    case 'Casual Leave':
      return 'casual';
    case 'Sick Leave':
      return 'sick';
    case 'Earned Leave':
      return 'earned';
  }
};

export const getLeaves = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '15'), 10)));
    const status = String(req.query.status || '').trim();
    const leaveType = String(req.query.leaveType || '').trim();
    const employeeIdParam = String(req.query.employeeId || '').trim();

    const filter: Record<string, unknown> = {};

    if (req.user?.role !== 'ADMIN') {
      if (!req.user?.employee) {
        throw new AppError('No employee profile linked to this account', 403);
      }
      filter.employee = req.user.employee;
    } else if (employeeIdParam && employeeIdParam !== 'all') {
      if (mongoose.Types.ObjectId.isValid(employeeIdParam)) {
        filter.employee = new mongoose.Types.ObjectId(employeeIdParam);
      }
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (leaveType && leaveType !== 'all') {
      filter.leaveType = leaveType;
    }

    const [leaves, total] = await Promise.all([
      Leave.find(filter)
        .populate('employee', 'employeeId fullName department designation email leaveBalance')
        .populate('reviewedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Leave.countDocuments(filter),
    ]);

    sendSuccess(res, leaves, 'Leave requests fetched', 200, {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};

export const getLeaveById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);
    const leave = await Leave.findById(id)
      .populate('employee', 'employeeId fullName department designation email leaveBalance')
      .populate('reviewedBy', 'name email');

    if (!leave) {
      throw new AppError('Leave request not found', 404);
    }

    if (req.user?.role !== 'ADMIN') {
      const empId = (leave.employee as unknown as { _id: mongoose.Types.ObjectId })._id.toString();
      if (!req.user?.employee || req.user.employee.toString() !== empId) {
        throw new AppError('You are not authorized to view this leave request', 403);
      }
    }

    sendSuccess(res, leave, 'Leave request fetched');
  } catch (error) {
    next(error);
  }
};

export const applyLeave = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user?.employee) {
      throw new AppError('Only accounts linked to an employee profile can apply for leave', 400);
    }

    const employee = await Employee.findById(req.user.employee);
    if (!employee) {
      throw new AppError('Employee profile not found', 404);
    }

    const { leaveType, startDate, endDate, reason } = req.body;
    const start = normalizeDateUTC(startDate);
    const end = normalizeDateUTC(endDate);

    if (end < start) {
      throw new AppError('End date cannot be before start date', 400);
    }

    const duration = calculateInclusiveDays(start, end);
    const balanceKey = leaveTypeToBalanceKey(leaveType);
    const availableBalance = employee.leaveBalance[balanceKey];

    if (duration > availableBalance) {
      throw new AppError(
        `Insufficient ${leaveType} balance. Requested ${duration} day(s), available ${availableBalance} day(s).`,
        400
      );
    }

    // Prevent overlapping Pending or Approved leave requests
    const overlapping = await Leave.findOne({
      employee: employee._id,
      status: { $in: ['Pending', 'Approved'] },
      startDate: { $lte: end },
      endDate: { $gte: start },
    });

    if (overlapping) {
      throw new AppError('You already have a pending or approved leave request overlapping these dates', 409);
    }

    const leave = await Leave.create({
      employee: employee._id,
      leaveType,
      startDate: start,
      endDate: end,
      duration,
      reason,
      status: 'Pending',
    });

    await logActivity({
      actor: req.user._id,
      actorName: req.user.name,
      action: 'APPLY_LEAVE',
      targetType: 'Leave',
      description: `${employee.fullName} applied for ${duration} day(s) of ${leaveType}`,
    });

    const populated = await Leave.findById(leave._id).populate(
      'employee',
      'employeeId fullName department designation email leaveBalance'
    );

    sendSuccess(res, populated, 'Leave application submitted successfully', 201);
  } catch (error) {
    next(error);
  }
};

export const approveLeave = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { reviewRemarks } = req.body;

    const leave = await Leave.findById(id);
    if (!leave) {
      throw new AppError('Leave request not found', 404);
    }

    if (leave.status !== 'Pending') {
      throw new AppError(`Cannot approve a leave request that is already ${leave.status}`, 400);
    }

    const balanceKey = leaveTypeToBalanceKey(leave.leaveType);

    // Atomically deduct leave balance only if sufficient balance remains
    const updatedEmployee = await Employee.findOneAndUpdate(
      {
        _id: leave.employee,
        [`leaveBalance.${balanceKey}`]: { $gte: leave.duration },
      },
      {
        $inc: { [`leaveBalance.${balanceKey}`]: -leave.duration },
      },
      { new: true }
    );

    if (!updatedEmployee) {
      throw new AppError(
        `Insufficient ${leave.leaveType} balance to approve this ${leave.duration}-day request`,
        400
      );
    }

    leave.status = 'Approved';
    leave.reviewedBy = req.user!._id;
    leave.reviewRemarks = reviewRemarks || 'Approved';
    leave.reviewedAt = new Date();
    await leave.save();

    // Sync Attendance records for approved leave dates so approved leave is not counted as absence
    const current = new Date(leave.startDate);
    const end = new Date(leave.endDate);
    while (current <= end) {
      const day = normalizeDateUTC(current);
      await Attendance.findOneAndUpdate(
        { employee: leave.employee, date: day },
        {
          $set: {
            status: 'Leave',
            notes: `Approved ${leave.leaveType}`,
            createdBy: req.user!._id,
          },
        },
        { upsert: true }
      );
      current.setUTCDate(current.getUTCDate() + 1);
    }

    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'Admin',
      action: 'APPROVE_LEAVE',
      targetType: 'Leave',
      description: `Approved ${leave.duration}-day ${leave.leaveType} for ${updatedEmployee.fullName}`,
    });

    const populated = await Leave.findById(leave._id)
      .populate('employee', 'employeeId fullName department designation email leaveBalance')
      .populate('reviewedBy', 'name email');

    sendSuccess(res, populated, 'Leave request approved successfully');
  } catch (error) {
    next(error);
  }
};

export const rejectLeave = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);
    const { reviewRemarks } = req.body;

    const leave = await Leave.findById(id).populate('employee', 'fullName');
    if (!leave) {
      throw new AppError('Leave request not found', 404);
    }

    if (leave.status !== 'Pending') {
      throw new AppError(`Cannot reject a leave request that is already ${leave.status}`, 400);
    }

    leave.status = 'Rejected';
    leave.reviewedBy = req.user!._id;
    leave.reviewRemarks = reviewRemarks;
    leave.reviewedAt = new Date();
    await leave.save();

    const emp = leave.employee as unknown as { fullName?: string };
    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'Admin',
      action: 'REJECT_LEAVE',
      targetType: 'Leave',
      description: `Rejected ${leave.leaveType} request for ${emp?.fullName || 'Employee'}`,
    });

    const populated = await Leave.findById(leave._id)
      .populate('employee', 'employeeId fullName department designation email leaveBalance')
      .populate('reviewedBy', 'name email');

    sendSuccess(res, populated, 'Leave request rejected');
  } catch (error) {
    next(error);
  }
};

export const cancelLeave = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);
    const leave = await Leave.findById(id);
    if (!leave) {
      throw new AppError('Leave request not found', 404);
    }

    if (req.user?.role !== 'ADMIN') {
      if (!req.user?.employee || leave.employee.toString() !== req.user.employee.toString()) {
        throw new AppError('You can only cancel your own leave requests', 403);
      }
    }

    if (leave.status !== 'Pending' && leave.status !== 'Approved') {
      throw new AppError(`Cannot cancel a leave request with status ${leave.status}`, 400);
    }

    const wasApproved = leave.status === 'Approved';
    leave.status = 'Cancelled';
    await leave.save();

    // Restore leave balance if it was previously approved
    if (wasApproved) {
      const balanceKey = leaveTypeToBalanceKey(leave.leaveType);
      await Employee.findByIdAndUpdate(leave.employee, {
        $inc: { [`leaveBalance.${balanceKey}`]: leave.duration },
      });

      // Clean up auto-marked Leave attendance records for those dates
      await Attendance.deleteMany({
        employee: leave.employee,
        date: { $gte: leave.startDate, $lte: leave.endDate },
        status: 'Leave',
      });
    }

    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'User',
      action: 'CANCEL_LEAVE',
      targetType: 'Leave',
      description: `Cancelled ${leave.duration}-day ${leave.leaveType} request`,
    });

    const populated = await Leave.findById(leave._id)
      .populate('employee', 'employeeId fullName department designation email leaveBalance')
      .populate('reviewedBy', 'name email');

    sendSuccess(res, populated, 'Leave request cancelled successfully');
  } catch (error) {
    next(error);
  }
};
