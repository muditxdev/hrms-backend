import { connectDB } from '../config/db';
import { User } from '../models/User';
import { Employee } from '../models/Employee';
import { Attendance, AttendanceStatus } from '../models/Attendance';
import { Leave } from '../models/Leave';
import { ActivityLog } from '../models/ActivityLog';
import { getTodayISTAsUTC } from '../utils/date';
import mongoose from 'mongoose';

const sampleEmployees = [
  {
    employeeId: 'EMP-001',
    fullName: 'Aarav Sharma',
    email: 'admin@peopleflow.io',
    phone: '+91 98765 43210',
    gender: 'Male' as const,
    dateOfBirth: new Date('1990-05-14'),
    address: '42 Indiranagar 100ft Road, Bengaluru, KA 560038',
    department: 'Human Resources',
    designation: 'VP of People & Operations',
    joiningDate: new Date('2022-01-10'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Board of Directors',
    salary: 2400000,
    employmentStatus: 'Active' as const,
    role: 'ADMIN' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-002',
    fullName: 'Priya Nair',
    email: 'priya.nair@peopleflow.io',
    phone: '+91 98111 22334',
    gender: 'Female' as const,
    dateOfBirth: new Date('1994-08-22'),
    address: '18 Koramangala 4th Block, Bengaluru, KA 560034',
    department: 'Engineering',
    designation: 'Senior Full-Stack Engineer',
    joiningDate: new Date('2022-06-15'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Aarav Sharma',
    salary: 1850000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-003',
    fullName: 'Rohan Mehta',
    email: 'rohan.mehta@peopleflow.io',
    phone: '+91 98222 33445',
    gender: 'Male' as const,
    dateOfBirth: new Date('1995-11-03'),
    address: '704 Powai Hiranandani Gardens, Mumbai, MH 400076',
    department: 'Product',
    designation: 'Product Manager',
    joiningDate: new Date('2023-02-01'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Aarav Sharma',
    salary: 1700000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-004',
    fullName: 'Ananya Verma',
    email: 'ananya.verma@peopleflow.io',
    phone: '+91 98333 44556',
    gender: 'Female' as const,
    dateOfBirth: new Date('1996-03-19'),
    address: '29 DLF Phase 4, Gurugram, HR 122002',
    department: 'Design',
    designation: 'Lead UI/UX Designer',
    joiningDate: new Date('2023-04-12'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Rohan Mehta',
    salary: 1500000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-005',
    fullName: 'Vikram Patel',
    email: 'vikram.patel@peopleflow.io',
    phone: '+91 98444 55667',
    gender: 'Male' as const,
    dateOfBirth: new Date('1992-07-09'),
    address: '12 Satellite Road, Ahmedabad, GJ 380015',
    department: 'Engineering',
    designation: 'Backend Architect',
    joiningDate: new Date('2022-09-01'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Aarav Sharma',
    salary: 2100000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-006',
    fullName: 'Sneha Kulkarni',
    email: 'sneha.kulkarni@peopleflow.io',
    phone: '+91 98555 66778',
    gender: 'Female' as const,
    dateOfBirth: new Date('1997-01-27'),
    address: '55 Baner Road, Pune, MH 411045',
    department: 'Finance',
    designation: 'Financial Analyst',
    joiningDate: new Date('2023-08-20'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Aarav Sharma',
    salary: 1200000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-007',
    fullName: 'Kabir Joshi',
    email: 'kabir.joshi@peopleflow.io',
    phone: '+91 98666 77889',
    gender: 'Male' as const,
    dateOfBirth: new Date('1998-09-12'),
    address: '88 Jubilee Hills, Hyderabad, TS 500033',
    department: 'Marketing',
    designation: 'Growth Marketing Specialist',
    joiningDate: new Date('2024-01-15'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Rohan Mehta',
    salary: 1050000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-008',
    fullName: 'Meera Iyer',
    email: 'meera.iyer@peopleflow.io',
    phone: '+91 98777 88990',
    gender: 'Female' as const,
    dateOfBirth: new Date('1993-12-05'),
    address: '14 Adyar 2nd Main Road, Chennai, TN 600020',
    department: 'Operations',
    designation: 'Operations Manager',
    joiningDate: new Date('2023-05-08'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Aarav Sharma',
    salary: 1450000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
  {
    employeeId: 'EMP-009',
    fullName: 'Arjun Malhotra',
    email: 'arjun.malhotra@peopleflow.io',
    phone: '+91 98888 99001',
    gender: 'Male' as const,
    dateOfBirth: new Date('1999-04-30'),
    address: '31 Sector 18, Noida, UP 201301',
    department: 'Sales',
    designation: 'Enterprise Account Executive',
    joiningDate: new Date('2024-06-03'),
    employmentType: 'Full-Time' as const,
    reportingManager: 'Meera Iyer',
    salary: 1150000,
    employmentStatus: 'Active' as const,
    role: 'EMPLOYEE' as const,
    password: 'Password@123',
  },
];

const seed = async (): Promise<void> => {
  await connectDB();
  console.log('🌱 Starting PeopleFlow database seed...');

  let adminUserId: mongoose.Types.ObjectId | null = null;
  const createdEmployees: { id: mongoose.Types.ObjectId; employeeId: string; fullName: string }[] = [];

  for (const empData of sampleEmployees) {
    let employee = await Employee.findOne({
      $or: [{ employeeId: empData.employeeId }, { email: empData.email }],
    });

    if (!employee) {
      employee = await Employee.create({
        employeeId: empData.employeeId,
        fullName: empData.fullName,
        email: empData.email,
        phone: empData.phone,
        gender: empData.gender,
        dateOfBirth: empData.dateOfBirth,
        address: empData.address,
        department: empData.department,
        designation: empData.designation,
        joiningDate: empData.joiningDate,
        employmentType: empData.employmentType,
        reportingManager: empData.reportingManager,
        salary: empData.salary,
        employmentStatus: empData.employmentStatus,
      });
    }

    let user = await User.findOne({ email: empData.email });
    if (!user) {
      user = await User.create({
        name: empData.fullName,
        email: empData.email,
        password: empData.password,
        role: empData.role,
        employee: employee._id,
        isActive: true,
      });
    }

    if (!employee.user) {
      employee.user = user._id;
      await employee.save();
    }

    if (empData.role === 'ADMIN') {
      adminUserId = user._id;
    }

    createdEmployees.push({
      id: employee._id,
      employeeId: employee.employeeId,
      fullName: employee.fullName,
    });
  }

  console.log(`✅ Ensured ${createdEmployees.length} employees and user accounts.`);

  // Seed 7 days of attendance records (including today) without duplicates
  const today = getTodayISTAsUTC();
  const statuses: AttendanceStatus[] = ['Present', 'Present', 'Present', 'Present', 'Present', 'Half Day', 'Absent'];

  let attendanceCount = 0;
  for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - dayOffset);

    for (let i = 0; i < createdEmployees.length; i++) {
      const emp = createdEmployees[i];
      const existing = await Attendance.findOne({ employee: emp.id, date });
      if (!existing && adminUserId) {
        const status = statuses[(i + dayOffset) % statuses.length];
        await Attendance.create({
          employee: emp.id,
          date,
          status,
          checkIn: status === 'Present' || status === 'Half Day' ? '09:30' : '',
          checkOut: status === 'Present' ? '18:30' : status === 'Half Day' ? '13:45' : '',
          notes: status === 'Absent' ? 'Unplanned absence' : '',
          createdBy: adminUserId,
        });
        attendanceCount++;
      }
    }
  }
  console.log(`✅ Seeded ${attendanceCount} new attendance records.`);

  // Seed sample leave requests if none exist
  const existingLeaves = await Leave.countDocuments();
  if (existingLeaves === 0 && createdEmployees.length >= 6 && adminUserId) {
    const nextWeekStart = new Date(today);
    nextWeekStart.setUTCDate(nextWeekStart.getUTCDate() + 4);
    const nextWeekEnd = new Date(nextWeekStart);
    nextWeekEnd.setUTCDate(nextWeekEnd.getUTCDate() + 1);

    const nextMonthStart = new Date(today);
    nextMonthStart.setUTCDate(nextMonthStart.getUTCDate() + 10);
    const nextMonthEnd = new Date(nextMonthStart);
    nextMonthEnd.setUTCDate(nextMonthEnd.getUTCDate() + 2);

    const pastStart = new Date(today);
    pastStart.setUTCDate(pastStart.getUTCDate() - 12);
    const pastEnd = new Date(pastStart);
    pastEnd.setUTCDate(pastEnd.getUTCDate() + 1);

    await Leave.insertMany([
      {
        employee: createdEmployees[1].id, // Priya Nair
        leaveType: 'Casual Leave',
        startDate: nextWeekStart,
        endDate: nextWeekEnd,
        duration: 2,
        reason: 'Attending a family wedding out of town.',
        status: 'Pending',
      },
      {
        employee: createdEmployees[2].id, // Rohan Mehta
        leaveType: 'Earned Leave',
        startDate: nextMonthStart,
        endDate: nextMonthEnd,
        duration: 3,
        reason: 'Planned annual vacation with family.',
        status: 'Pending',
      },
      {
        employee: createdEmployees[3].id, // Ananya Verma
        leaveType: 'Sick Leave',
        startDate: pastStart,
        endDate: pastEnd,
        duration: 2,
        reason: 'Recovering from seasonal fever and flu.',
        status: 'Approved',
        reviewedBy: adminUserId,
        reviewRemarks: 'Approved. Take care and rest well.',
        reviewedAt: new Date(),
      },
      {
        employee: createdEmployees[4].id, // Vikram Patel
        leaveType: 'Casual Leave',
        startDate: pastStart,
        endDate: pastStart,
        duration: 1,
        reason: 'Personal bank and documentation work.',
        status: 'Rejected',
        reviewedBy: adminUserId,
        reviewRemarks: 'Critical release deployment scheduled on this date.',
        reviewedAt: new Date(),
      },
      {
        employee: createdEmployees[5].id, // Sneha Kulkarni
        leaveType: 'Sick Leave',
        startDate: nextWeekStart,
        endDate: nextWeekStart,
        duration: 1,
        reason: 'Dental appointment scheduled.',
        status: 'Cancelled',
      },
    ]);

    // Deduct Ananya's approved 2-day sick leave so balance matches
    await Employee.findByIdAndUpdate(createdEmployees[3].id, {
      $inc: { 'leaveBalance.sick': -2 },
    });

    console.log('✅ Seeded 5 sample leave requests (Pending, Approved, Rejected, Cancelled).');
  }

  const existingLogs = await ActivityLog.countDocuments();
  if (existingLogs === 0 && adminUserId) {
    await ActivityLog.insertMany([
      {
        actor: adminUserId,
        actorName: 'Aarav Sharma',
        action: 'SYSTEM_INIT',
        targetType: 'System',
        description: 'Initialized PeopleFlow HRMS workspace and seeded organization data',
      },
      {
        actor: adminUserId,
        actorName: 'Aarav Sharma',
        action: 'APPROVE_LEAVE',
        targetType: 'Leave',
        description: 'Approved 2-day Sick Leave for Ananya Verma',
      },
    ]);
  }

  console.log('🎉 Database seed complete!');
  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
