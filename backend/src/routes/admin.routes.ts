import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { requireAdminAuth } from '../middlewares/auth.middleware';
import { AppError } from '../middlewares/error.middleware';
import { removeFileIfExists, uploadProductImage } from '../config/upload';
import {
  archiveProductAdmin,
  createProductAdmin,
  createVariantAdmin,
  getOrderDetailAdmin,
  getReceiptAbsolutePath,
  listAllProductsAdmin,
  listOrdersAdmin,
  reviewOrderAdmin,
  updateProductAdmin,
  updateVariantAdmin,
} from '../services/admin.service';
import type { OrderStatus } from '../models';

const router = Router();

// Todas las rutas de este archivo requieren JWT válido de un admin activo
router.use(requireAdminAuth);

function parseJsonField<T>(value: unknown, fieldName: string): T {
  if (typeof value !== 'string') return value as T;
  try {
    return JSON.parse(value) as T;
  } catch {
    throw new AppError(`El campo "${fieldName}" debe ser un JSON válido.`, 400);
  }
}

// ============================================================================
// PEDIDOS Y VALIDACIÓN DE COMPROBANTES
// ============================================================================

const listOrdersQuerySchema = z.object({
  status: z
    .enum(['pending_verification', 'confirmed', 'rejected', 'delivered'])
    .optional(),
});

const reviewOrderSchema = z.object({
  status: z.enum(['confirmed', 'rejected', 'delivered']),
  reviewNotes: z.string().trim().max(500).optional(),
});

router.get('/orders', async (req, res, next) => {
  try {
    const { status } = listOrdersQuerySchema.parse(req.query);
    const orders = await listOrdersAdmin(status as OrderStatus | undefined);
    res.json({ ok: true, data: orders });
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:id', async (req, res, next) => {
  try {
    const order = await getOrderDetailAdmin(req.params.id);
    res.json({ ok: true, data: order });
  } catch (err) {
    next(err);
  }
});

/**
 * Sirve el archivo privado del comprobante bancario (imagen o PDF)
 * exclusivamente a administradores autenticados.
 */
router.get('/orders/:id/receipt', async (req, res, next) => {
  try {
    const absolutePath = await getReceiptAbsolutePath(req.params.id);
    if (!fs.existsSync(absolutePath)) {
      throw new AppError('El archivo del comprobante no se encuentra en el servidor.', 404);
    }
    res.sendFile(absolutePath);
  } catch (err) {
    next(err);
  }
});

router.patch('/orders/:id/review', async (req, res, next) => {
  try {
    const { status, reviewNotes } = reviewOrderSchema.parse(req.body);
    const updatedOrder = await reviewOrderAdmin(
      req.params.id,
      req.admin!.id,
      status,
      reviewNotes
    );
    res.json({
      ok: true,
      message: `Orden actualizada a estado "${status}".`,
      data: updatedOrder,
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// GESTIÓN DE PRODUCTOS (CON ATRIBUTOS JSONB) Y VARIANTES
// ============================================================================

const measureUnitSchema = z.enum(['g', 'kg', 'ml', 'l', 'unidad']);

const variantInputSchema = z.object({
  sku: z.string().trim().min(2).max(50),
  label: z.string().trim().min(1).max(100),
  measureValue: z.coerce.number().positive('measureValue debe ser mayor a 0.'),
  measureUnit: measureUnitSchema,
  price: z.coerce.number().positive(),
  stock: z.coerce.number().int().min(0).default(0),
  isActive: z.coerce.boolean().optional(),
});

const createProductSchema = z.object({
  categoryId: z.string().uuid('categoryId debe ser un UUID válido.'),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'El slug solo puede contener minúsculas, números y guiones.'),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().min(5),
  imageUrl: z.string().trim().min(1).optional(),
  isActive: z.coerce.boolean().optional(),
  attributes: z.record(z.unknown()).optional(),
  variants: z
    .array(variantInputSchema)
    .min(1, 'Un producto debe tener al menos una variante/presentación.'),
});

const updateProductSchema = z.object({
  categoryId: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().min(5).optional(),
  imageUrl: z.string().trim().min(1).optional(),
  isActive: z.coerce.boolean().optional(),
  attributes: z.record(z.unknown()).optional(),
});

const updateVariantSchema = z.object({
  sku: z.string().trim().min(2).max(50).optional(),
  label: z.string().trim().min(1).max(100).optional(),
  measureValue: z.coerce.number().positive().optional(),
  measureUnit: measureUnitSchema.optional(),
  price: z.coerce.number().positive().optional(),
  stock: z.coerce.number().int().min(0).optional(),
  isActive: z.coerce.boolean().optional(),
});

router.get('/products', async (_req, res, next) => {
  try {
    const products = await listAllProductsAdmin();
    res.json({ ok: true, data: products });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/products',
  uploadProductImage.single('image'),
  async (req, res, next) => {
    const uploadedFile = req.file;
    try {
      const rawVariants = parseJsonField(req.body.variants, 'variants');
      const rawAttributes =
        req.body.attributes !== undefined
          ? parseJsonField<Record<string, unknown>>(req.body.attributes, 'attributes')
          : {};

      const parsed = createProductSchema.parse({
        ...req.body,
        variants: rawVariants,
        attributes: rawAttributes,
      });

      const imageUrl = uploadedFile
        ? `/uploads/products/${path.basename(uploadedFile.path)}`
        : parsed.imageUrl;

      if (!imageUrl) {
        throw new AppError(
          'Debes subir una imagen (campo "image") o enviar "imageUrl".',
          400
        );
      }

      const product = await createProductAdmin({
        ...parsed,
        imageUrl,
      });

      res.status(201).json({
        ok: true,
        message: 'Producto creado correctamente.',
        data: product,
      });
    } catch (err) {
      removeFileIfExists(uploadedFile?.path);
      next(err);
    }
  }
);

router.put(
  '/products/:id',
  uploadProductImage.single('image'),
  async (req, res, next) => {
    const uploadedFile = req.file;
    try {
      const rawAttributes =
        req.body.attributes !== undefined
          ? parseJsonField<Record<string, unknown>>(req.body.attributes, 'attributes')
          : undefined;

      const parsed = updateProductSchema.parse({
        ...req.body,
        ...(rawAttributes !== undefined ? { attributes: rawAttributes } : {}),
      });

      const imageUrl = uploadedFile
        ? `/uploads/products/${path.basename(uploadedFile.path)}`
        : parsed.imageUrl;

      const updated = await updateProductAdmin(String(req.params.id), {
        ...parsed,
        ...(imageUrl !== undefined ? { imageUrl } : {}),
      });

      res.json({
        ok: true,
        message: 'Producto actualizado correctamente.',
        data: updated,
      });
    } catch (err) {
      removeFileIfExists(uploadedFile?.path);
      next(err);
    }
  }
);

router.delete('/products/:id', async (req, res, next) => {
  try {
    const archived = await archiveProductAdmin(req.params.id);
    res.json({
      ok: true,
      message: 'Producto desactivado del catálogo público.',
      data: archived,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/products/:id/variants', async (req, res, next) => {
  try {
    const parsed = variantInputSchema.parse(req.body);
    const variant = await createVariantAdmin(req.params.id, parsed);
    res.status(201).json({
      ok: true,
      message: 'Variante creada correctamente.',
      data: variant,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/variants/:variantId', async (req, res, next) => {
  try {
    const parsed = updateVariantSchema.parse(req.body);
    const variant = await updateVariantAdmin(String(req.params.variantId), parsed);
    res.json({
      ok: true,
      message: 'Variante actualizada correctamente.',
      data: variant,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
