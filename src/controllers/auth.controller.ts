import { Request, Response, NextFunction } from 'express';
import { User } from '../models/User';
import { signToken } from '../utils/jwt';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/AppError';
import { AuthRequest, COOKIE_NAME } from '../middleware/auth';
import { env } from '../config/env';
import { logActivity } from '../services/activity.service';

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password, rememberMe } = req.body;

    const user = await User.findOne({ email }).select('+password').populate('employee');
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    if (!user.isActive) {
      throw new AppError('Your account has been deactivated. Please contact HR.', 403);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new AppError('Invalid email or password', 401);
    }

    const expiresIn = rememberMe ? '30d' : env.JWT_EXPIRES_IN;
    const token = signToken(
      {
        userId: user._id.toString(),
        role: user.role,
        employeeId: user.employee ? (user.employee as { _id: { toString(): string } })._id.toString() : null,
      },
      expiresIn
    );

    const maxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: maxAgeMs,
      path: '/',
    });

    await logActivity({
      actor: user._id,
      actorName: user.name,
      action: 'LOGIN',
      targetType: 'Auth',
      description: `${user.name} (${user.role}) logged in`,
    });

    const userObj = user.toObject();
    const { password: _removed, ...safeUser } = userObj;

    sendSuccess(res, { user: safeUser, token }, 'Login successful');
  } catch (error) {
    next(error);
  }
};

export const logout = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/',
    });

    if (req.user) {
      await logActivity({
        actor: req.user._id,
        actorName: req.user.name,
        action: 'LOGOUT',
        targetType: 'Auth',
        description: `${req.user.name} logged out`,
      });
    }

    sendSuccess(res, null, 'Logged out successfully');
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const user = await User.findById(req.user._id).select('-password').populate('employee');
    if (!user) {
      throw new AppError('User not found', 404);
    }

    sendSuccess(res, { user }, 'Current user retrieved');
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      throw new AppError('User not found', 404);
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new AppError('Current password is incorrect', 400);
    }

    user.password = newPassword;
    await user.save();

    sendSuccess(res, null, 'Password updated successfully');
  } catch (error) {
    next(error);
  }
};
