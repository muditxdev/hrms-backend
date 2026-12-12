import mongoose, { Document, Schema } from 'mongoose';

export type Gender = 'Male' | 'Female' | 'Other' | 'Prefer not to say';
export type EmploymentType = 'Full-Time' | 'Part-Time' | 'Contract' | 'Intern';
export type EmploymentStatus = 'Active' | 'On Leave' | 'Terminated' | 'Resigned';

export interface ILeaveBalance {
  casual: number;
  sick: number;
  earned: number;
}

export interface IEmployee extends Document {
  employeeId: string;
  fullName: string;
  email: string;
  phone: string;
  gender: Gender;
  dateOfBirth: Date;
  address: string;
  department: string;
  designation: string;
  joiningDate: Date;
  employmentType: EmploymentType;
  reportingManager: string;
  salary: number;
  employmentStatus: EmploymentStatus;
  leaveBalance: ILeaveBalance;
  user?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const leaveBalanceSchema = new Schema<ILeaveBalance>(
  {
    casual: { type: Number, default: 12, min: [0, 'Casual leave balance cannot be negative'] },
    sick: { type: Number, default: 10, min: [0, 'Sick leave balance cannot be negative'] },
    earned: { type: Number, default: 15, min: [0, 'Earned leave balance cannot be negative'] },
  },
  { _id: false }
);

const employeeSchema = new Schema<IEmployee>(
  {
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [120, 'Full name cannot exceed 120 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', 'Prefer not to say'],
      required: [true, 'Gender is required'],
    },
    dateOfBirth: {
      type: Date,
      required: [true, 'Date of birth is required'],
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
    },
    employmentType: {
      type: String,
      enum: ['Full-Time', 'Part-Time', 'Contract', 'Intern'],
      default: 'Full-Time',
      required: true,
    },
    reportingManager: {
      type: String,
      trim: true,
      default: '',
    },
    salary: {
      type: Number,
      required: [true, 'Salary is required'],
      min: [0, 'Salary cannot be negative'],
    },
    employmentStatus: {
      type: String,
      enum: ['Active', 'On Leave', 'Terminated', 'Resigned'],
      default: 'Active',
      required: true,
    },
    leaveBalance: {
      type: leaveBalanceSchema,
      default: () => ({ casual: 12, sick: 10, earned: 15 }),
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

employeeSchema.index({ department: 1 });
employeeSchema.index({ employmentStatus: 1 });
employeeSchema.index({ fullName: 'text', employeeId: 'text', email: 'text', designation: 'text' });

export const Employee = mongoose.model<IEmployee>('Employee', employeeSchema);
