/**
 * Vào lớp có duyệt: nhập mã mời / bấm "Xin vào lớp" chỉ tạo YÊU CẦU — giáo viên duyệt mới thành học viên của lớp.
 * Mã mời bị chia sẻ cho người ngoài cũng không tự vào được; giáo viên thấy người xin vào đã có VIP / đã đăng ký khoá chưa.
 */
export type JoinRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
/** CODE = nhập mã mời · BROWSE = chọn từ danh sách lớp đang mở của khoá mình đã đăng ký */
export type JoinVia = 'CODE' | 'BROWSE';

/** Yêu cầu vào lớp — phía học viên */
export interface ClassJoinRequestDto {
  id: string;
  classId: string;
  className: string;
  courseTitle?: string;
  teacherName: string;
  status: JoinRequestStatus;
  via: JoinVia;
  note?: string;
  /** lý do giáo viên từ chối */
  reason?: string;
  createdAt: string;
  decidedAt?: string;
}

/** Kết quả nhập mã / xin vào lớp: luôn là yêu cầu chờ duyệt */
export interface JoinClassResult {
  status: 'PENDING';
  request: ClassJoinRequestDto;
}

/** Lớp đang mở của các khoá học viên đã đăng ký (chưa ở lớp nào của khoá đó) */
export interface OpenClassDto {
  id: string;
  name: string;
  examType: 'TOEIC' | 'VSTEP' | null;
  course?: { id: string; slug: string; title: string };
  teacherName: string;
  schedule: string;
  room?: string;
  level?: string;
  startDate?: string;
  studentsCount: number;
  maxStudents?: number;
  /** yêu cầu của tôi với lớp này (nếu đã gửi) */
  myRequest?: JoinRequestStatus;
}

/** Yêu cầu vào lớp — phía giáo viên, kèm căn cứ để duyệt */
export interface TeacherJoinRequestDto {
  id: string;
  studentId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  via: JoinVia;
  note?: string;
  createdAt: string;
  /** đã có gói VIP của kỳ thi của lớp (đã đóng phí) */
  vip: boolean;
  /** đã đăng ký khoá học của lớp */
  enrolledCourse: boolean;
  /** các lớp khác của cùng khoá học viên đang học */
  otherClasses: string[];
}

/** Học viên đã đăng ký khoá của lớp nhưng chưa ở lớp nào của khoá — giáo viên mời trực tiếp */
export interface ClassCandidateDto {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  vip: boolean;
  enrolledAt: string;
  progressPct: number;
  /** đang có yêu cầu chờ duyệt vào lớp này */
  pending: boolean;
}
