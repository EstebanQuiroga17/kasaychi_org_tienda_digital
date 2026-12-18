import type { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

interface PgError extends Error {
  code?: string;
  detail?: string;
  constraint?: string;
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      ok: false,
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      ok: false,
      error: 'Datos de entrada inválidos.',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  if (err instanceof MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo supera el tamaño máximo permitido de 5 MB.'
        : `Error al subir el archivo: ${err.message}`;
    res.status(400).json({ ok: false, error: message });
    return;
  }

  const pgErr = err as PgError | undefined;
  if (pgErr?.code) {
    // P0001 = RAISE EXCEPTION desde fn_create_order / fn_review_order
    if (pgErr.code === 'P0001') {
      res.status(400).json({ ok: false, error: pgErr.message });
      return;
    }
    // 23505 = unique_violation (slug, sku, email duplicados)
    if (pgErr.code === '23505') {
      res.status(409).json({
        ok: false,
        error: 'Ya existe un registro con ese valor único (slug, SKU o correo).',
        details: pgErr.constraint,
      });
      return;
    }
    // 23503 = foreign_key_violation
    if (pgErr.code === '23503') {
      res.status(400).json({
        ok: false,
        error: 'Referencia inválida: la entidad relacionada no existe o está en uso.',
      });
      return;
    }
    // 23514 = check_violation
    if (pgErr.code === '23514') {
      res.status(400).json({
        ok: false,
        error: 'Los datos no cumplen las reglas de validación de la base de datos.',
        details: pgErr.constraint,
      });
      return;
    }
    // 22P02 = invalid_text_representation (ej. UUID mal formado)
    if (pgErr.code === '22P02') {
      res.status(400).json({
        ok: false,
        error: 'Formato de identificador (UUID) o dato inválido.',
      });
      return;
    }
  }

  console.error('[ERROR NO CONTROLADO]', err);
  res.status(500).json({
    ok: false,
    error: 'Error interno del servidor.',
  });
}
