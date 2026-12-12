import mongoose from 'mongoose';
import { ActivityLog } from '../models/ActivityLog';

export const logActivity = async (params: {
  actor?: mongoose.Types.ObjectId | string | null;
  actorName: string;
  action: string;
  targetType: 'Employee' | 'Attendance' | 'Leave' | 'Auth' | 'System';
  description: string;
}): Promise<void> => {
  try {
    await ActivityLog.create({
      actor: params.actor || null,
      actorName: params.actorName,
      action: params.action,
      targetType: params.targetType,
      description: params.description,
    });
  } catch (err) {
    console.error('Failed to write activity log:', err);
  }
};
