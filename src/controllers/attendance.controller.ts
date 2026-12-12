import { Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Attendance } from '../models/Attendance';
import { Employee } from '../models/Employee';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';
import { normalizeDateUTC, getMonthDateRange } from '../utils/date';
import { logActivity } from '../services/activity.service';

export const getAttendance = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
    const status = String(req.query.status || '').trim();
    const department = String(req.query.department || '').trim();
    const employeeIdParam = String(req.query.employeeId || '').trim();
    const dateParam = String(req.query.date || '').trim();
    const monthParam = req.query.month ? parseInt(String(req.query.month), 10) : null;
    const yearParam = req.query.year ? parseInt(String(req.query.year), 10) : null;

    const filter: Record<string, unknown> = {};

    // Role-based isolation: employees can only view their own attendance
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

    if (req.user?.role === 'ADMIN' && department && department !== 'all') {
      const deptEmployees = await Employee.find({ department }).select('_id');
      const deptIds = deptEmployees.map((e) => e._id);
      if (filter.employee) {
        const requestedId = filter.employee.toString();
        if (!deptIds.some((id) => id.toString() === requestedId)) {
          return void sendSuccess(res, [], 'Attendance records fetched', 200, {
            total: 0,
            page,
            limit,
            totalPages: 1,
          });
        }
      } else {
        filter.employee = { $in: deptIds };
      }
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (dateParam) {
      filter.date = normalizeDateUTC(dateParam);
    } else if (monthParam && yearParam) {
      const { start, end } = getMonthDateRange(yearParam, monthParam);
      filter.date = { $gte: start, $lte: end };
    }

    const [records, total] = await Promise.all([
      Attendance.find(filter)
        .populate('employee', 'employeeId fullName department designation email')
        .populate('createdBy', 'name email')
        .sort({ date: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Attendance.countDocuments(filter),
    ]);

    sendSuccess(res, records, 'Attendance records fetched', 200, {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (error) {
    next(error);
  }
};

export const markAttendance = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { employeeId, date, status, checkIn, checkOut, notes } = req.body;

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new AppError('Employee not found', 404);
    }

    const normalizedDate = normalizeDateUTC(date);

    const existing = await Attendance.findOne({
      employee: employee._id,
      date: normalizedDate,
    });

    if (existing) {
      throw new AppError(
        `Attendance is already marked for ${employee.fullName} on ${normalizedDate.toISOString().split('T')[0]}`,
        409
      );
    }

    const record = await Attendance.create({
      employee: employee._id,
      date: normalizedDate,
      status,
      checkIn: checkIn || '',
      checkOut: checkOut || '',
      notes: notes || '',
      createdBy: req.user!._id,
    });

    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'Admin',
      action: 'MARK_ATTENDANCE',
      targetType: 'Attendance',
      description: `Marked ${employee.fullName} as ${status} for ${normalizedDate.toISOString().split('T')[0]}`,
    });

    const populated = await Attendance.findById(record._id)
      .populate('employee', 'employeeId fullName department designation email')
      .populate('createdBy', 'name email');

    sendSuccess(res, populated, 'Attendance marked successfully', 201);
  } catch (error) {
    next(error);
  }
};

export const updateAttendance = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);
    const record = await Attendance.findById(id).populate('employee', 'fullName employeeId');
    if (!record) {
      throw new AppError('Attendance record not found', 404);
    }

    const { status, checkIn, checkOut, notes } = req.body;
    if (status !== undefined) record.status = status;
    if (checkIn !== undefined) record.checkIn = checkIn;
    if (checkOut !== undefined) record.checkOut = checkOut;
    if (notes !== undefined) record.notes = notes;

    await record.save();

    const emp = record.employee as unknown as { fullName?: string };
    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'Admin',
      action: 'UPDATE_ATTENDANCE',
      targetType: 'Attendance',
      description: `Updated attendance for ${emp?.fullName || 'Employee'} on ${record.date.toISOString().split('T')[0]} to ${record.status}`,
    });

    const populated = await Attendance.findById(record._id)
      .populate('employee', 'employeeId fullName department designation email')
      .populate('createdBy', 'name email');

    sendSuccess(res, populated, 'Attendance updated successfully');
  } catch (error) {
    next(error);
  }
};

export const getAttendanceSummary = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const now = new Date();
    const month = parseInt(String(req.query.month || now.getUTCMonth() + 1), 10);
    const year = parseInt(String(req.query.year || now.getUTCFullYear()), 10);
    const { start, end } = getMonthDateRange(year, month);

    const match: Record<string, unknown> = {
      date: { $gte: start, $lte: end },
    };

    if (req.user?.role !== 'ADMIN') {
      if (!req.user?.employee) {
        throw new AppError('No employee profile linked to this account', 403);
      }
      match.employee = req.user.employee;
    } else if (req.query.employeeId && String(req.query.employeeId) !== 'all') {
      const empId = String(req.query.employeeId);
      if (mongoose.Types.ObjectId.isValid(empId)) {
        match.employee = new mongoose.Types.ObjectId(empId);
      }
    }

    const grouped = await Attendance.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const counts = {
      present: 0,
      absent: 0,
      halfDay: 0,
      leave: 0,
    };

    for (const item of grouped) {
      if (item._id === 'Present') counts.present = item.count;
      else if (item._id === 'Absent') counts.absent = item.count;
      else if (item._id === 'Half Day') counts.halfDay = item.count;
      else if (item._id === 'Leave') counts.leave = item.count;
    }

    // Approved leave is NOT counted as absence
    const workingRecords = counts.present + counts.absent + counts.halfDay;
    const effectivePresent = counts.present + counts.halfDay * 0.5;
    const attendancePercentage =
      workingRecords > 0 ? Math.round((effectivePresent / workingRecords) * 100) : 0;

    sendSuccess(
      res,
      {
        month,
        year,
        ...counts,
        totalRecords: counts.present + counts.absent + counts.halfDay + counts.leave,
        attendancePercentage,
      },
      'Attendance summary fetched'
    );
  } catch (error) {
    next(error);
  }
};
