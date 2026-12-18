import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db';
import { env } from '../config/env';
import type { AdminProfileDto, AdminRow, LoginResultDto } from '../models';
import { AppError } from '../middlewares/error.middleware';

export async function loginAdmin(
  email: string,
  password: string
): Promise<LoginResultDto> {
  const normalizedEmail = email.trim().toLowerCase();

  const { rows } = await query<AdminRow>(
    `SELECT id, email, password_hash, full_name, is_active, created_at
     FROM admins
     WHERE LOWER(email) = $1
     LIMIT 1`,
    [normalizedEmail]
  );

  const admin = rows[0];
  if (!admin) {
    throw new AppError('Credenciales inválidas.', 401);
  }

  if (!admin.is_active) {
    throw new AppError('Esta cuenta de administrador se encuentra desactivada.', 403);
  }

  const isPasswordValid = await bcrypt.compare(password, admin.password_hash);
  if (!isPasswordValid) {
    throw new AppError('Credenciales inválidas.', 401);
  }

  const token = jwt.sign(
    { sub: admin.id, email: admin.email },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  return {
    token,
    admin: {
      id: admin.id,
      email: admin.email,
      fullName: admin.full_name,
      createdAt: admin.created_at,
    },
  };
}

export async function getAdminProfile(adminId: string): Promise<AdminProfileDto> {
  const { rows } = await query<Omit<AdminRow, 'password_hash'>>(
    `SELECT id, email, full_name, is_active, created_at
     FROM admins
     WHERE id = $1
     LIMIT 1`,
    [adminId]
  );

  const admin = rows[0];
  if (!admin) {
    throw new AppError('Administrador no encontrado.', 404);
  }

  return {
    id: admin.id,
    email: admin.email,
    fullName: admin.full_name,
    isActive: admin.is_active,
    createdAt: admin.created_at,
  };
}
