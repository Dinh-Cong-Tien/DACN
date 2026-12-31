import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authRouter } from '../modules/auth/auth.routes';
import { catalogRouter } from '../modules/catalog/catalog.routes';
import { cmsRouter } from '../modules/cms/cms.routes';
import { learnerRouter } from '../modules/learner/learner.routes';
import { teacherRouter } from '../modules/teacher/teacher.routes';
import { headRouter } from '../modules/head/head.routes';
import { adminRouter } from '../modules/admin/admin.routes';
import { importRouter } from '../modules/import/import.routes';
import { billingRouter } from '../modules/billing/billing';

/**
 * Đăng ký router của các module. Mỗi module export `xxxRouter` từ `modules/<tên>/<tên>.routes.ts`
 * và được gắn dưới `/api/v1/<tên>`.
 */
export const appRouter = Router();

// Mặc định không truy vấn CSDL (máy giám sát gọi liên tục sẽ giữ Neon thức); ?db=1 mới kiểm tra CSDL
appRouter.get('/health', async (req, res) => {
  if (req.query.db !== '1') return res.json({ status: 'ok', service: 'OrbiLingo API', time: new Date().toISOString() });
  const db = await prisma.$queryRaw`SELECT 1`.then(() => 'up').catch(() => 'down');
  res.json({ status: db === 'up' ? 'ok' : 'degraded', db, service: 'OrbiLingo API', time: new Date().toISOString() });
});

appRouter.use('/v1/auth', authRouter);
appRouter.use('/v1/catalog', catalogRouter);
appRouter.use('/v1/cms', cmsRouter);
appRouter.use('/v1/learner', learnerRouter);
appRouter.use('/v1/teacher', teacherRouter);
appRouter.use('/v1/head', headRouter);
appRouter.use('/v1/admin', adminRouter);
appRouter.use('/v1/import', importRouter);
// webhook ngân hàng (không đăng nhập, xác thực bằng SEPAY_API_KEY)
appRouter.use('/v1/billing', billingRouter);
