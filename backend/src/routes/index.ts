// backend/src/routes/index.ts
import { Router } from 'express';
import multer from 'multer';
import type { ProductController } from '../controllers/product.controller.js';
import type { ImportController } from '../controllers/import.controller.js';
import type { ScrapeController } from '../controllers/scrape.controller.js';
import type { PbandaiController } from '../controllers/pbandai.controller.js';
import type { AlertController } from '../controllers/alert.controller.js';
import { requireAdminToken } from '../middleware/admin-auth.middleware.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export function createApiRouter(
  productController: ProductController,
  importController: ImportController,
  scrapeController: ScrapeController,
  pbandaiController: PbandaiController,
  alertController?: AlertController,
  adminToken?: string,
): Router {
  const router = Router();
  router.get('/comparisons', productController.getComparisons);
  router.get('/products', productController.getProducts);
  router.get('/pbandai', pbandaiController.getItems);
  router.get('/imports/freshness', productController.getImportFreshness);
  router.get('/imports', productController.getImports);
  router.post('/import', upload.single('file'), importController.postImport);
  router.post('/scrape', scrapeController.postScrape);
  router.get('/scrape/status', scrapeController.getScrapeStatus);
  if (alertController) {
    const adminAuth = requireAdminToken(adminToken);
    router.get('/alerts/latest', alertController.getLatest);
    router.get('/alerts', adminAuth, alertController.getAlerts);
    router.post('/alerts', adminAuth, alertController.postAlert);
    router.delete('/alerts/:id', adminAuth, alertController.deleteAlert);
  }
  return router;
}
