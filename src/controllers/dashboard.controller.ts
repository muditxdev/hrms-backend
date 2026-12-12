import { Response, NextFunction } from 'express';
import { Employee } from '../models/Employee';
import { Attendance } from '../models/Attendance';
import { Leave } from '../models/Leave';
import { ActivityLog } from '../models/ActivityLog';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';
import { getTodayISTAsUTC, formatDateYMD } from '../utils/date';

export const getAdminDashboard = async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const today = getTodayISTAsUTC();

    // Last 7 days range
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

    const [
      totalEmployees,
      todayAttendanceRecords,
      pendingLeaveRequests,
      approvedLeaves,
      departmentDistribution,
      recentEmployees,
      recentAttendance,
      pendingLeavesList,
      recentActivity,
      weeklyAttendanceRaw,
    ] = await Promise.all([
      Employee.countDocuments({ employmentStatus: { $in: ['Active', 'On Leave'] } }),
      Attendance.find({ date: today }),
      Leave.countDocuments({ status: 'Pending' }),
      Leave.countDocuments({ status: 'Approved' }),
      Employee.aggregate([
        { $match: { employmentStatus: { $in: ['Active', 'On Leave'] } } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $project: { _id: 0, department: '$_id', count: 1 } },
        { $sort: { count: -1 } },
      ]),
      Employee.find()
        .select('employeeId fullName department designation joiningDate employmentStatus createdAt')
        .sort({ createdAt: -1 })
        .limit(5),
      Attendance.find()
        .populate('employee', 'employeeId fullName department')
        .sort({ date: -1, createdAt: -1 })
        .limit(6),
      Leave.find({ status: 'Pending' })
        .populate('employee', 'employeeId fullName department designation')
        .sort({ createdAt: -1 })
        .limit(5),
      ActivityLog.find().sort({ createdAt: -1 }).limit(8),
      Attendance.aggregate([
        { $match: { date: { $gte: sevenDaysAgo, $lte: today } } },
        {
          $group: {
            _id: { date: '$date', status: '$status' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    let presentToday = 0;
    let absentToday = 0;
    let halfDayToday = 0;
    let leaveToday = 0;

    for (const rec of todayAttendanceRecords) {
      if (rec.status === 'Present') presentToday++;
      else if (rec.status === 'Absent') absentToday++;
      else if (rec.status === 'Half Day') halfDayToday++;
      else if (rec.status === 'Leave') leaveToday++;
    }

    const totalMarkedToday = presentToday + absentToday + halfDayToday;
    const attendancePercentage =
      totalMarkedToday > 0
        ? Math.round(((presentToday + halfDayToday * 0.5) / totalMarkedToday) * 100)
        : totalEmployees > 0
          ? 0
          : 0;

    // Build 7-day chart series
    const attendanceMap = new Map<string, { present: number; absent: number; halfDay: number; leave: number }>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setUTCDate(d.getUTCDate() + i);
      attendanceMap.set(formatDateYMD(d), { present: 0, absent: 0, halfDay: 0, leave: 0 });
    }

    for (const item of weeklyAttendanceRaw) {
      const key = formatDateYMD(new Date(item._id.date));
      const entry = attendanceMap.get(key);
      if (entry) {
        if (item._id.status === 'Present') entry.present = item.count;
        else if (item._id.status === 'Absent') entry.absent = item.count;
        else if (item._id.status === 'Half Day') entry.halfDay = item.count;
        else if (item._id.status === 'Leave') entry.leave = item.count;
      }
    }

    const attendanceOverview = Array.from(attendanceMap.entries()).map(([date, counts]) => ({
      date,
      label: new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }),
      ...counts,
    }));

    sendSuccess(
      res,
      {
        stats: {
          totalEmployees,
          presentToday: presentToday + halfDayToday,
          absentToday,
          leaveToday,
          pendingLeaveRequests,
          approvedLeaves,
          attendancePercentage,
        },
        attendanceOverview,
        departmentDistribution,
        recentEmployees,
        recentAttendance,
        pendingLeavesList,
        recentActivity,
      },
      'Admin dashboard data fetched'
    );
  } catch (error) {
    next(error);
  }
};

export const getEmployeeDashboard = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user?.employee) {
      throw new AppError('No employee profile linked to your account', 404);
    }

    const employeeId = req.user.employee;
    const today = getTodayISTAsUTC();

    const [
      employee,
      todayAttendance,
      attendanceCounts,
      pendingLeavesCount,
      recentAttendance,
      recentLeaves,
    ] = await Promise.all([
      Employee.findById(employeeId),
      Attendance.findOne({ employee: employeeId, date: today }),
      Attendance.aggregate([
        { $match: { employee: employeeId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Leave.countDocuments({ employee: employeeId, status: 'Pending' }),
      Attendance.find({ employee: employeeId }).sort({ date: -1 }).limit(7),
      Leave.find({ employee: employeeId }).sort({ createdAt: -1 }).limit(5),
    ]);

    if (!employee) {
      throw new AppError('Employee profile not found', 404);
    }

    let totalPresentDays = 0;
    let totalAbsentDays = 0;
    let totalLeaveDays = 0;

    for (const item of attendanceCounts) {
      if (item._id === 'Present' || item._id === 'Half Day') {
        totalPresentDays += item.count;
      } else if (item._id === 'Absent') {
        totalAbsentDays += item.count;
      } else if (item._id === 'Leave') {
        totalLeaveDays += item.count;
      }
    }

    sendSuccess(
      res,
      {
        employee,
        stats: {
          todayStatus: todayAttendance ? todayAttendance.status : 'Not Marked',
          totalPresentDays,
          totalAbsentDays,
          totalLeaveDays,
          pendingLeavesCount,
          leaveBalance: employee.leaveBalance,
        },
        recentAttendance,
        recentLeaves,
      },
      'Employee dashboard data fetched'
    );
  } catch (error) {
    next(error);
  }
};
