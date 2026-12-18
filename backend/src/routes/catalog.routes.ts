import { Router } from 'express';
import { z } from 'zod';
import {
  getProductBySlug,
  listCatalogProducts,
  listCategories,
} from '../services/catalog.service';

const router = Router();

const catalogQuerySchema = z.object({
  category: z.string().optional(),
  search: z.string().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  sort: z.enum(['best_sellers', 'price_asc', 'price_desc', 'newest']).optional(),
});

router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await listCategories();
    res.json({ ok: true, data: categories });
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const filters = catalogQuerySchema.parse(req.query);
    const products = await listCatalogProducts(filters);
    res.json({ ok: true, data: products });
  } catch (err) {
    next(err);
  }
});

router.get('/products/:slug', async (req, res, next) => {
  try {
    const product = await getProductBySlug(req.params.slug);
    res.json({ ok: true, data: product });
  } catch (err) {
    next(err);
  }
});

export default router;
