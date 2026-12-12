import { Response, NextFunction } from 'express';
import { Employee } from '../models/Employee';
import { User } from '../models/User';
import { Attendance } from '../models/Attendance';
import { Leave } from '../models/Leave';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';
import { logActivity } from '../services/activity.service';

export const getEmployees = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '10'), 10)));
    const search = String(req.query.search || '').trim();
    const department = String(req.query.department || '').trim();
    const status = String(req.query.status || '').trim();
    const employmentType = String(req.query.employmentType || '').trim();
    const sortBy = String(req.query.sortBy || 'createdAt');
    const sortOrder = String(req.query.sortOrder || 'desc') === 'asc' ? 1 : -1;

    const filter: Record<string, unknown> = {};

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { fullName: regex },
        { employeeId: regex },
        { email: regex },
        { designation: regex },
        { department: regex },
      ];
    }

    if (department && department !== 'all') {
      filter.department = department;
    }

    if (status && status !== 'all') {
      filter.employmentStatus = status;
    }

    if (employmentType && employmentType !== 'all') {
      filter.employmentType = employmentType;
    }

    const allowedSortFields = ['fullName', 'employeeId', 'department', 'joiningDate', 'salary', 'createdAt'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';

    const [employees, total] = await Promise.all([
      Employee.find(filter)
        .populate('user', 'email role isActive')
        .sort({ [sortField]: sortOrder })
        .skip((page - 1) * limit)
        .limit(limit),
      Employee.countDocuments(filter),
    ]);

    sendSuccess(
      res,
      employees,
      'Employees fetched successfully',
      200,
      {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      }
    );
  } catch (error) {
    next(error);
  }
};

export const getEmployeeById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);

    // Employees can only view their own profile
    if (req.user?.role !== 'ADMIN') {
      if (!req.user?.employee || req.user.employee.toString() !== id) {
        throw new AppError('You are not authorized to view this employee record', 403);
      }
    }

    const employee = await Employee.findById(id).populate('user', 'email role isActive');
    if (!employee) {
      throw new AppError('Employee not found', 404);
    }

    sendSuccess(res, employee, 'Employee details fetched');
  } catch (error) {
    next(error);
  }
};

export const createEmployee = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const {
      employeeId,
      fullName,
      email,
      phone,
      gender,
      dateOfBirth,
      address,
      department,
      designation,
      joiningDate,
      employmentType,
      reportingManager,
      salary,
      employmentStatus,
      temporaryPassword,
      role,
    } = req.body;

    const existingEmployee = await Employee.findOne({
      $or: [{ employeeId: employeeId.toUpperCase() }, { email: email.toLowerCase() }],
    });

    if (existingEmployee) {
      if (existingEmployee.employeeId === employeeId.toUpperCase()) {
        throw new AppError('An employee with this Employee ID already exists', 409);
      }
      throw new AppError('An employee with this email already exists', 409);
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      throw new AppError('A user account with this email already exists', 409);
    }

    const employee = await Employee.create({
      employeeId: employeeId.toUpperCase(),
      fullName,
      email: email.toLowerCase(),
      phone,
      gender,
      dateOfBirth: new Date(dateOfBirth),
      address,
      department,
      designation,
      joiningDate: new Date(joiningDate),
      employmentType,
      reportingManager: reportingManager || '',
      salary,
      employmentStatus,
    });

    let user;
    try {
      user = await User.create({
        name: fullName,
        email: email.toLowerCase(),
        password: temporaryPassword,
        role: role || 'EMPLOYEE',
        employee: employee._id,
        isActive: employmentStatus !== 'Terminated' && employmentStatus !== 'Resigned',
      });

      employee.user = user._id;
      await employee.save();
    } catch (userError) {
      await Employee.findByIdAndDelete(employee._id);
      throw userError;
    }

    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'Admin',
      action: 'CREATE_EMPLOYEE',
      targetType: 'Employee',
      description: `Added employee ${employee.fullName} (${employee.employeeId}) in ${employee.department}`,
    });

    const populated = await Employee.findById(employee._id).populate('user', 'email role isActive');
    sendSuccess(res, populated, 'Employee and login account created successfully', 201);
  } catch (error) {
    next(error);
  }
};

export const updateEmployee = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);
    const employee = await Employee.findById(id);
    if (!employee) {
      throw new AppError('Employee not found', 404);
    }

    const updates = req.body;

    if (updates.email && updates.email.toLowerCase() !== employee.email) {
      const emailTaken = await Employee.findOne({ email: updates.email.toLowerCase(), _id: { $ne: id } });
      if (emailTaken) {
        throw new AppError('Another employee already uses this email', 409);
      }
      const userEmailTaken = await User.findOne({ email: updates.email.toLowerCase(), employee: { $ne: id } });
      if (userEmailTaken) {
        throw new AppError('Another user account already uses this email', 409);
      }
    }

    const fieldsToUpdate = [
      'fullName',
      'email',
      'phone',
      'gender',
      'address',
      'department',
      'designation',
      'employmentType',
      'reportingManager',
      'salary',
      'employmentStatus',
    ] as const;

    for (const field of fieldsToUpdate) {
      if (updates[field] !== undefined) {
        (employee as unknown as Record<string, unknown>)[field] = updates[field];
      }
    }

    if (updates.dateOfBirth) {
      employee.dateOfBirth = new Date(updates.dateOfBirth);
    }
    if (updates.joiningDate) {
      employee.joiningDate = new Date(updates.joiningDate);
    }

    await employee.save();

    // Sync linked User account
    if (employee.user) {
      const userUpdates: Record<string, unknown> = {};
      if (updates.fullName) userUpdates.name = updates.fullName;
      if (updates.email) userUpdates.email = updates.email.toLowerCase();
      if (updates.role) userUpdates.role = updates.role;
      if (updates.employmentStatus) {
        userUpdates.isActive = updates.employmentStatus !== 'Terminated' && updates.employmentStatus !== 'Resigned';
      }
      if (Object.keys(userUpdates).length > 0) {
        await User.findByIdAndUpdate(employee.user, userUpdates);
      }
    }

    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'Admin',
      action: 'UPDATE_EMPLOYEE',
      targetType: 'Employee',
      description: `Updated employee ${employee.fullName} (${employee.employeeId})`,
    });

    const populated = await Employee.findById(employee._id).populate('user', 'email role isActive');
    sendSuccess(res, populated, 'Employee updated successfully');
  } catch (error) {
    next(error);
  }
};

export const deleteEmployee = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = String(req.params.id);
    const employee = await Employee.findById(id);
    if (!employee) {
      throw new AppError('Employee not found', 404);
    }

    if (req.user?.employee && req.user.employee.toString() === id) {
      throw new AppError('You cannot delete your own employee record while logged in', 400);
    }

    await Promise.all([
      Attendance.deleteMany({ employee: employee._id }),
      Leave.deleteMany({ employee: employee._id }),
      employee.user ? User.findByIdAndDelete(employee.user) : Promise.resolve(),
      Employee.findByIdAndDelete(employee._id),
    ]);

    await logActivity({
      actor: req.user?._id,
      actorName: req.user?.name || 'Admin',
      action: 'DELETE_EMPLOYEE',
      targetType: 'Employee',
      description: `Deleted employee ${employee.fullName} (${employee.employeeId})`,
    });

    sendSuccess(res, null, 'Employee and associated records deleted successfully');
  } catch (error) {
    next(error);
  }
};
