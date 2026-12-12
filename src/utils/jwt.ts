import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { UserRole } from '../models/User';

export interface JwtPayload {
  userId: string;
  role: UserRole;
  employeeId?: string | null;
}

export const signToken = (payload: JwtPayload, expiresIn?: string): string => {
  const options: SignOptions = {
    expiresIn: (expiresIn || env.JWT_EXPIRES_IN) as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
};

export const verifyToken = (token: string): JwtPayload => {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
};
