import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { query } from '../config/db';
import type { AdminRow, AuthenticatedAdmin } from '../models';
import { AppError } from './error.middleware';

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

interface AdminJwtPayload {
  sub: string;
  email: string;
}

export async function requireAdminAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Token de autenticación requerido.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Token de autenticación vacío.', 401);
    }

    let decoded: AdminJwtPayload;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET) as AdminJwtPayload;
    } catch {
      throw new AppError('Sesión inválida o expirada. Vuelve a iniciar sesión.', 401);
    }

    const { rows } = await query<
      Pick<AdminRow, 'id' | 'email' | 'full_name' | 'is_active'>
    >(
      `SELECT id, email, full_name, is_active
       FROM admins
       WHERE id = $1
       LIMIT 1`,
      [decoded.sub]
    );

    const admin = rows[0];
    if (!admin || !admin.is_active) {
      throw new AppError('Cuenta de administrador inactiva o inexistente.', 403);
    }

    req.admin = {
      id: admin.id,
      email: admin.email,
      fullName: admin.full_name,
    };

    next();
  } catch (err) {
    next(err);
  }
}
