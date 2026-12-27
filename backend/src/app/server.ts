import { startBillingJobs } from '../modules/learner/billing-jobs';
import { app } from './app';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { attachRealtime } from '../lib/realtime';
import { startStudyReminders } from '../modules/learner/motivation';
import { fillJoinCodes } from '../modules/catalog/class-track';
import { startAssignmentScheduler } from '../modules/teacher/assignment-schedule';
import { startQuestionCalibration } from '../jobs/analytics/question-calibration';
import { startTicketSla } from '../jobs/review/ticket-sla';
import { startPlanJobs } from '../modules/learner/plan-jobs';
import { startStaleAttemptJob } from '../modules/learner/stale-attempts';
import { startSessionReminders } from '../modules/catalog/session-reminders';

startStudyReminders();
// bài giao hẹn giờ mở → kích hoạt (tạo bài nộp + thông báo) khi tới giờ
startAssignmentScheduler();
// độ khó câu hỏi theo kết quả làm bài thật
startQuestionCalibration();
// phiếu hỗ trợ / phúc khảo quá hạn SLA → leo thang (nâng ưu tiên + báo quản trị / trưởng bộ môn)
startTicketSla();
// kế hoạch về đích: nhắc buổi tối khi chậm tiến độ + báo cáo tuần (thứ Hai)
startPlanJobs();
// gói trả phí: hết hạn → EXPIRED + thông báo; sắp hết hạn (≤ 3 ngày) → nhắc gia hạn
startBillingJobs();
startStaleAttemptJob();
// buổi học sắp bắt đầu → nhắc giáo viên + học viên (thông báo trong app + Web Push)
startSessionReminders();
// lớp chưa có mã mời (seed / app cũ dùng chung DB) → cấp mã khi khởi động
fillJoinCodes().catch((e) => logger.error({ err: e }, 'fillJoinCodes failed'));
const server = app.listen(env.PORT, () => {
  logger.info(`Server is running on http://localhost:${env.PORT}`);
});
attachRealtime(server);
