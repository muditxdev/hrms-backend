import mongoose, { Document, Schema } from 'mongoose';

export interface IActivityLog extends Document {
  actor?: mongoose.Types.ObjectId | null;
  actorName: string;
  action: string;
  targetType: 'Employee' | 'Attendance' | 'Leave' | 'Auth' | 'System';
  description: string;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    actor: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    targetType: {
      type: String,
      enum: ['Employee', 'Attendance', 'Leave', 'Auth', 'System'],
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

activityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', activityLogSchema);
