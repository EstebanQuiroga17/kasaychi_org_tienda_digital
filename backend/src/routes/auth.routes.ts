import { Router } from 'express';
import { z } from 'zod';
import { getAdminProfile, loginAdmin } from '../services/auth.service';
import { requireAdminAuth } from '../middlewares/auth.middleware';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Ingresa un correo electrónico válido.'),
  password: z.string().min(6, 'La contraseña es obligatoria.'),
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const result = await loginAdmin(email, password);
    res.json({ ok: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAdminAuth, async (req, res, next) => {
  try {
    const profile = await getAdminProfile(req.admin!.id);
    res.json({ ok: true, data: profile });
  } catch (err) {
    next(err);
  }
});

export default router;
