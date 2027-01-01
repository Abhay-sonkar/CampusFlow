import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { uploadRoot } from '../middleware/upload';
import * as complaintService from '../services/complaint.service';
import * as noticeService from '../services/notice.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get(
  '/:kind/:file',
  asyncHandler(async (req, res) => {
    const { kind, file } = req.params as { kind: string; file: string };
    const url = `/uploads/${kind}/${file}`;
    // Only URLs stored on a record the caller may see are served, which also rules out path tricks
    const allowed =
      (kind === 'notices' && (await noticeService.canDownload(req.user!, url))) ||
      (kind === 'complaints' && (await complaintService.canDownload(req.user!, url)));
    if (!allowed) throw new ApiError(404, 'File not found');
    res.set('Cache-Control', 'private, no-store');
    res.download(file, file, { root: `${uploadRoot()}/${kind}` });
  }),
);

export default router;
