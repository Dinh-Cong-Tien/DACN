import express, { Router } from 'express';
import { auth } from '../../core/auth';
import { attemptsRouter } from './attempts';
import { classesRouter } from './classes';
import { miscRouter } from './misc';
import { pathRouter } from './path';
import { placementRouter } from './placement';
import { practiceRouter } from './practice';
import { serveDir } from '../../lib/storage';
import { progressRouter } from './progress';
import { studyRouter } from './study';
import { studyPlanRouter } from './study-plan';
import { courseCardsRouter } from './course-cards';
import { courseMasteryRouter } from './course-mastery';
import { aiGradingRouter } from './ai-grading';
import { translationRouter } from './translation';
import { readingRouter } from './reading';
import { translateRouter } from './translate';
import { todayRouter } from './today';
import { courseRecoRouter } from './course-reco';
import { shadowingRouter } from './shadowing';
import { pushRouter } from './push.routes';

/**
 * /api/v1/learner — chức năng cơ bản phía học viên (mọi route cần đăng nhập).
 * Giáo viên/TBM/Admin cũng gọi được (xem như học viên) vì dữ liệu luôn lọc theo req.user.
 */
export const learnerRouter = Router();

// File ghi âm phát trong thẻ <audio> (không gửi được header Authorization) → phục vụ công khai theo tên ngẫu nhiên UUID
learnerRouter.use('/media', serveDir('recordings'));
learnerRouter.use('/avatars', serveDir('avatars', 'public, max-age=2592000'));
// Video bài giảng giáo viên tải lên (hỗ trợ Range để tua)
learnerRouter.use('/lesson-videos', serveDir('lesson-videos'));
learnerRouter.use(auth);
learnerRouter.use(pushRouter);
learnerRouter.use(courseRecoRouter);
learnerRouter.use(shadowingRouter);
learnerRouter.use(pathRouter);
learnerRouter.use(placementRouter);
learnerRouter.use(todayRouter);
learnerRouter.use(studyPlanRouter);
learnerRouter.use(courseCardsRouter);
learnerRouter.use(courseMasteryRouter);
learnerRouter.use(aiGradingRouter);
learnerRouter.use(translationRouter);
learnerRouter.use(attemptsRouter);
learnerRouter.use(readingRouter);
learnerRouter.use(translateRouter);
learnerRouter.use(studyRouter);
learnerRouter.use(progressRouter);
learnerRouter.use(classesRouter);
learnerRouter.use(miscRouter);
learnerRouter.use(practiceRouter);
