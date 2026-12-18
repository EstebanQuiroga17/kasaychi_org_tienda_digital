import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { removeFileIfExists, uploadReceiptFile } from '../config/upload';
import { AppError } from '../middlewares/error.middleware';
import { createOrder } from '../services/orders.service';

const router = Router();

const orderItemSchema = z.object({
  variantId: z.string().uuid('variantId debe ser un UUID válido.'),
  quantity: z.coerce.number().int().positive('La cantidad debe ser mayor a 0.'),
});

const createOrderSchema = z
  .object({
    identification: z
      .string()
      .trim()
      .min(10, 'La cédula o RUC debe tener entre 10 y 13 dígitos.')
      .max(13, 'La cédula o RUC debe tener entre 10 y 13 dígitos.'),
    fullName: z.string().trim().min(3, 'Ingresa tu nombre completo.'),
    email: z.string().trim().email('Ingresa un correo electrónico válido.'),
    phone: z.string().trim().min(7, 'Ingresa un número de teléfono válido.'),
    deliveryMethod: z.enum(['shipping', 'pickup_community']),
    shippingProvince: z.string().trim().optional(),
    shippingCity: z.string().trim().optional(),
    shippingAddress: z.string().trim().optional(),
    notes: z.string().trim().optional(),
    referenceNumber: z
      .string()
      .trim()
      .min(3, 'Ingresa el número de referencia o comprobante bancario.'),
    transferDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato YYYY-MM-DD.'),
    items: z
      .array(orderItemSchema)
      .min(1, 'El pedido debe contener al menos un producto.'),
  })
  .refine(
    (data) =>
      data.deliveryMethod === 'pickup_community' ||
      (Boolean(data.shippingProvince) &&
        Boolean(data.shippingCity) &&
        Boolean(data.shippingAddress)),
    {
      message: 'Provincia, ciudad y dirección son obligatorias para envío a domicilio.',
      path: ['shippingAddress'],
    }
  );

/**
 * POST /api/orders
 * Recibe multipart/form-data con:
 * - campo de archivo `receipt` (JPG, PNG, WEBP o PDF, máx. 5 MB)
 * - campos de texto del cliente, transferencia y `items` como JSON string
 */
router.post(
  '/',
  uploadReceiptFile.single('receipt'),
  async (req, res, next) => {
    const uploadedFile = req.file;
    try {
      if (!uploadedFile) {
        throw new AppError(
          'Debes adjuntar la imagen o PDF del comprobante de transferencia bancaria (campo "receipt").',
          400
        );
      }

      let parsedItems: unknown = req.body.items;
      if (typeof parsedItems === 'string') {
        try {
          parsedItems = JSON.parse(parsedItems);
        } catch {
          throw new AppError('El campo "items" debe ser un arreglo JSON válido.', 400);
        }
      }

      const validated = createOrderSchema.parse({
        ...req.body,
        items: parsedItems,
      });

      const relativeReceiptPath = path
        .relative(process.cwd(), uploadedFile.path)
        .replace(/\\/g, '/');

      const order = await createOrder({
        ...validated,
        receiptFilePath: relativeReceiptPath,
        receiptAbsolutePath: uploadedFile.path,
      });

      res.status(201).json({
        ok: true,
        message: 'Pedido registrado en estado pendiente de verificación.',
        data: order,
      });
    } catch (err) {
      // Si falla la validación Zod o el parseo, limpiar el archivo recién subido
      removeFileIfExists(uploadedFile?.path);
      next(err);
    }
  }
);

export default router;
