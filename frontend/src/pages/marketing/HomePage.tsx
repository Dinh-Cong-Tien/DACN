import { ThreeBackground } from '@/shared/components/three/ThreeBackground';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Star, CheckCircle2, Play, Flame, Target, BookOpen, Users, FileText, AlertTriangle, RotateCcw, Compass, Headphones, Layers, GraduationCap, PenLine, Mic, BookOpenCheck, Crosshair, Calculator, FolderOpen } from 'lucide-react';
import { Button, Card, SectionTitle } from '@/shared/components/ui';
import { Reveal, Stagger, CountUp, Doodles, TypeLoop, RevealPhoto } from '@/shared/components/motion';
import { Img, PHOTOS } from '@/shared/components/media/Img';
import { useCourses, usePartsInfo, useTests } from '@/shared/api/catalog';
import { useHomeStats, useOverview, usePlans, useTestimonials } from '@/shared/api/cms';
import { examTracks } from '@/shared/constants/public';
import { useDocumentTitle, useGate, useInView } from '@/shared/hooks';
import { formatCurrency, cn } from '@/shared/utils';
import { useResolvedTheme } from '@/shared/stores/themeStore';
import { useAuthStore } from '@/shared/stores/authStore';
import { StudentDashboardPage } from '@/roles/student/pages/StudentDashboardPage';
import { LoopConnector } from './home/LoopConnector';
import { ExamTrackCard } from './home/ExamTrackCard';
import { CourseTile } from './home/CourseTile';
import { TestimonialCard } from './home/TestimonialCard';
import { appLocale, useLang } from '@/shared/i18n';

const MARQUEE_POINTS = ['TOEIC 450 → 990', 'VSTEP B1 · B2 · C1', 'Đề full test 200 câu', 'Audio phát một lần', 'Sổ tay lỗi sai', 'Ôn tập FSRS', 'Giáo viên chấm bài', 'Lớp học có mã mời'];

const HERO_WORDS = ['BỨT PHÁ', 'CHINH PHỤC', 'LÀM CHỦ'];

/** Dòng dưới chữ chạy: "điểm số TOEIC & VSTEP của bạn" — tiếng Anh đảo trật tự ("your TOEIC & VSTEP score") nên dựng theo ngôn ngữ */
const HeroScoreLine: React.FC = () => {
  const { lang } = useLang();
  const accent = 'text-amber-300 light:text-amber-600';
  return lang === 'en' ? (
    <>
      your TOEIC &amp; VSTEP <span className={accent}>score</span>
    </>
  ) : (
    <>
      <span className={`${accent} mr-2`}>điểm số</span>
      TOEIC &amp; VSTEP của bạn
    </>
  );
};

const LOOP = [
  { n: '01', title: 'Thi xếp lớp 15 phút', text: 'Câu Nghe, Ngữ pháp và Đọc chọn ngẫu nhiên từ ngân hàng đề. Kết quả ước lượng trình độ hiện tại và chỉ ra phần đang kéo điểm bạn xuống.', photo: PHOTOS.notes, tag: 'Chẩn đoán' },
  { n: '02', title: 'Lộ trình 3 chặng theo ngày thi', text: 'Nền tảng → Chuyên sâu → Thực chiến. Mỗi tuần có mục tiêu cụ thể, tự giãn hoặc nén theo thời gian còn lại.', photo: PHOTOS.desk, tag: 'Cá nhân hoá' },
  { n: '03', title: 'Thi thử như thi thật', text: 'Đề full 200 câu theo format TOEIC và đề mẫu VSTEP. Audio phát một lần, không tua, tự nộp khi hết giờ.', photo: PHOTOS.headphones, tag: 'Luyện đề' },
  { n: '04', title: 'Sổ tay lỗi sai tự động', text: 'Câu sai được lưu kèm lời giải và nguyên nhân: ngữ pháp, từ vựng hay bẫy nghe. Không phải ghi chép tay.', photo: PHOTOS.writing, tag: 'Phân tích' },
  { n: '05', title: 'Ôn đúng lúc sắp quên', text: 'Thuật toán FSRS giãn dần khoảng cách ôn theo mức bạn còn nhớ. Mỗi ngày chỉ ôn đúng những thẻ đã đến hạn.', photo: PHOTOS.studying, tag: 'Ghi nhớ' },
];

/**
 * Thẻ tính năng dạng ảnh: ảnh phủ kín, lớp tối dần từ dưới lên, chữ ngắn ở đáy.
 * Dùng chung cho mọi ô trong bento (khác nhau bằng props), ảnh phóng nhẹ khi hover.
 */
const FeatureCard: React.FC<{
  to: string;
  photo: string;
  icon: React.ReactNode;
  iconClass: string;
  title: string;
  text: string;
  badge?: string;
  cta?: string;
  large?: boolean;
  children?: React.ReactNode;
}> = ({ to, photo, icon, iconClass, title, text, badge, cta, large, children }) => (
  <Link to={to} className={cn('group relative isolate block h-full overflow-hidden rounded-3xl border border-white/10 bg-slate-900', large ? 'min-h-[420px] md:min-h-[520px]' : 'min-h-[240px]')}>
    {/* bọc riêng vì wrapper của Img luôn có class relative */}
    <div className="absolute inset-0 -z-10">
      <RevealPhoto parallax>
        <Img src={photo} alt={title} wrapperClass="h-full" fallbackClass="bg-slate-800" className="transition-[opacity,transform] duration-700 ease-out group-hover:scale-105" />
      </RevealPhoto>
    </div>
    <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-950 via-slate-950/60 to-slate-950/5" />
    <div className="flex h-full flex-col justify-between p-5 md:p-7">
      <div className="flex items-start justify-between gap-3">
        <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg [&>svg]:w-5 [&>svg]:h-5', iconClass)}>{icon}</span>
        {badge && <span className="px-2.5 py-1 rounded-md bg-amber-300 text-slate-900 text-xs font-bold">{badge}</span>}
      </div>
      <div className={large ? 'max-w-lg' : undefined}>
        <h3 className={cn('font-display font-extrabold text-white leading-tight', large ? 'text-2xl md:text-4xl' : 'text-lg md:text-xl')}>{title}</h3>
        <p className={cn('text-slate-300 mt-2', large ? 'text-base md:text-lg' : 'text-sm')}>{text}</p>
        {children}
        {cta && (
          <span className="inline-flex items-center gap-2 mt-5 font-bold text-white group-hover:gap-3 transition-all">
            {cta} <ArrowRight className="w-4 h-4" />
          </span>
        )}
      </div>
    </div>
  </Link>
);

/** Thẻ điều hướng học tập (lưới "Bắt đầu học" / "Công cụ học tập"): icon + tên + mô tả ngắn, bố cục đồng nhất */
const HubCard: React.FC<{ to: string; icon: React.ReactNode; tone: string; title: string; text: string; badge?: string; compact?: boolean }> = ({ to, icon, tone, title, text, badge, compact }) => (
  <Link
    to={to}
    className={cn(
      'group relative flex h-full gap-4 rounded-2xl border border-white/10 bg-white/[0.04] transition hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.07] light:border-slate-900/10 light:bg-white light:hover:border-slate-900/25 light:hover:shadow-card',
      compact ? 'items-center p-4' : 'flex-col p-5 md:p-6'
    )}
  >
    {badge && <span className="absolute right-4 top-4 rounded-md bg-amber-300 px-2 py-0.5 text-[10px] font-extrabold uppercase text-slate-900">{badge}</span>}
    <span className={cn('flex shrink-0 items-center justify-center rounded-xl text-white shadow-lg', compact ? 'h-11 w-11 [&>svg]:h-5 [&>svg]:w-5' : 'h-12 w-12 [&>svg]:h-6 [&>svg]:w-6', tone)}>{icon}</span>
    <div className="min-w-0 flex-1">
      <h3 className={cn('font-display font-extrabold text-white light:text-slate-900', compact ? 'text-base' : 'text-lg')}>{title}</h3>
      <p className={cn('mt-1 text-slate-400 light:text-slate-600 leading-relaxed', compact ? 'text-xs line-clamp-2' : 'text-sm')}>{text}</p>
    </div>
    {!compact && (
      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-300 light:text-amber-700 transition-all group-hover:gap-2.5">
        Vào học <ArrowRight className="h-4 w-4" />
      </span>
    )}
  </Link>
);

/**
 * Một hàng trong 5 bước: ẩn khi ở ngoài khung nhìn, cuộn tới thì mờ dần hiện ra và trượt nhẹ lên.
 * Hiệu ứng tiết chế: chỉ opacity + dịch chuyển dọc nhỏ, các phần lệch nhau vài chục ms.
 */
const StepRow: React.FC<{ index: number; step: (typeof LOOP)[number]; rowRef: (el: HTMLDivElement | null) => void; onToggle?: (index: number, on: boolean) => void }> = ({ index: i, step, rowRef, onToggle }) => {
  const { ref, inView: on } = useInView<HTMLDivElement>({ once: false, threshold: 0.2, rootMargin: '0px 0px -10% 0px' });
  useEffect(() => onToggle?.(i, on), [i, on, onToggle]);
  const textLeft = i % 2 === 0;
  const base = 'step-anim transition-[opacity,transform] duration-700 ease-out';
  const show = (delay: number) => ({ transitionDelay: on ? `${delay}ms` : '0ms' });
  const state = on ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6';
  return (
    <div
      ref={(el) => {
        ref.current = el;
        rowRef(el);
      }}
      className={cn('relative grid md:grid-cols-2 gap-6 md:gap-16 items-center', !textLeft && 'md:[&>*:first-child]:order-2')}>
      <div className="space-y-4">
        <div className={cn('flex items-center gap-4', base, state)} style={show(0)}>
          <span className="font-display text-6xl md:text-7xl font-extrabold leading-[1.1] bg-gradient-to-br from-amber-200 via-amber-300 to-orange-500 bg-clip-text text-transparent">{step.n}</span>
          <span className="px-3 py-1 rounded-full border border-white/15 bg-white/5 text-xs font-bold text-amber-300 light:border-slate-200 light:bg-white light:text-amber-700">{step.tag}</span>
        </div>
        <h3 className={cn('font-display text-2xl md:text-3xl font-extrabold text-white light:text-slate-900', base, state)} style={show(80)}>
          {step.title}
        </h3>
        <p className={cn('text-slate-400 light:text-slate-600 leading-relaxed text-lg', base, state)} style={show(160)}>
          {step.text}
        </p>
      </div>
      <div className={cn('night-photo relative z-10 md:w-[82%]', textLeft && 'md:ml-auto', base, on ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10')} style={show(120)}>
        <RevealPhoto show={on} direction={textLeft ? 'left' : 'right'} delay={150} parallax>
          <Img src={step.photo} alt={step.title} ratio="4/3" fallbackClass="bg-slate-800" />
        </RevealPhoto>
      </div>
    </div>
  );
};

export const HomePage: React.FC = () => {
  const loopBoxRef = useRef<HTMLDivElement>(null);
  const loopPhotoRefs = useRef<(HTMLDivElement | null)[]>([]);
  useDocumentTitle('Trang chủ');
  const gate = useGate();
  const isDark = useResolvedTheme() === 'dark';
  const isStudent = useAuthStore((s) => s.isAuthenticated() && s.user?.role === 'STUDENT');
  const { data: stats = [] } = useHomeStats();
  const { data: courseList = [] } = useCourses();
  const { data: TESTIMONIALS = [] } = useTestimonials();
  const { data: PRICING_PLANS = [] } = usePlans();
  const { data: tests = [] } = useTests();
  const { data: overview } = useOverview();
  const { data: toeicParts = [] } = usePartsInfo('TOEIC');
  const part5Bank = toeicParts.find((p) => p.id === 'PART_5')?.bankCount ?? 0;
  // 4 số liệu thật: học viên, câu hỏi, đề thi, bài học
  const HOME_STATS = stats.filter((s) => s.key !== 'courses').slice(0, 4);
  const HOME_EXAM_TRACKS = examTracks({ toeic: tests.filter((t) => t.examType === 'TOEIC').length, vstep: tests.filter((t) => t.examType === 'VSTEP').length });
  // Lưới học tập kiểu VSTEP Owl: 6 khu chính ngay dưới hero, 9 công cụ phụ trợ phía dưới
  const HUB = [
    { to: gate('/app/practice', '/auth/register'), icon: <Layers />, tone: 'bg-indigo-500', title: 'Luyện theo kỹ năng', text: 'Luyện từng Part TOEIC và từng kỹ năng VSTEP, có lời giải từng câu.', badge: 'Hot' },
    { to: isStudent ? '/app/mock-tests' : '/mock-tests', icon: <FileText />, tone: 'bg-violet-500', title: 'Phòng thi thử', text: overview ? `${overview.tests} đề thi thử (full test & mini test), đồng hồ và audio như thi thật.` : 'Đề full test, đồng hồ và audio như thi thật.' },
    { to: gate('/app/vocabulary', '/auth/register'), icon: <BookOpen />, tone: 'bg-emerald-500', title: 'Từ vựng & Flashcard', text: 'Học từ theo chủ đề, ôn lại bằng thẻ nhớ đúng ngày.' },
    { to: gate('/app/grammar', '/auth/register'), icon: <GraduationCap />, tone: 'bg-sky-500', title: 'Ngữ pháp', text: 'Chủ điểm ngữ pháp cốt lõi, tóm tắt ngắn và bài luyện kèm giải thích.' },
    { to: gate('/app/dictation', '/auth/register'), icon: <Headphones />, tone: 'bg-rose-500', title: 'Nghe chép chính tả', text: 'Nghe từng câu, gõ lại và so sánh để luyện tai nghe chi tiết.' },
    { to: gate('/app/learning-path', '/auth/register'), icon: <Compass />, tone: 'bg-amber-500', title: 'Lộ trình cá nhân', text: 'Lộ trình 3 chặng Nền tảng → Chuyên sâu → Thực chiến theo ngày thi.' },
  ];
  const TOOLS = [
    { to: gate('/app/writing', '/auth/register'), icon: <PenLine />, tone: 'bg-orange-500', title: 'Luyện Viết', text: 'Viết theo đề, giáo viên chấm theo rubric.' },
    { to: gate('/app/speaking', '/auth/register'), icon: <Mic />, tone: 'bg-pink-500', title: 'Luyện Nói', text: 'Ghi âm câu trả lời theo từng phần thi.' },
    { to: gate('/app/reading', '/auth/register'), icon: <BookOpenCheck />, tone: 'bg-indigo-500', title: 'Reading chuyên sâu', text: 'Part 5 theo chủ điểm, Speed Part 5, Part 7.' },
    { to: gate('/app/mistakes', '/auth/register'), icon: <AlertTriangle />, tone: 'bg-amber-500', title: 'Sổ tay lỗi sai', text: 'Câu sai tự lưu, luyện lại đúng chỗ yếu.' },
    { to: gate('/app/review', '/auth/register'), icon: <RotateCcw />, tone: 'bg-violet-500', title: 'Ôn tập FSRS', text: overview ? `${overview.words.toLocaleString(appLocale())} từ vựng, nhắc ôn đúng ngày.` : 'Nhắc ôn từ vựng đúng ngày.' },
    { to: gate('/app/drills', '/auth/register'), icon: <Crosshair />, tone: 'bg-rose-500', title: 'Luyện điểm yếu', text: 'Bài luyện tập trung vào phần đang mất điểm.' },
    { to: isStudent ? '/app/classes' : '/courses', icon: <Users />, tone: 'bg-emerald-500', title: 'Lớp học với giáo viên', text: 'Mã mời, bài tập, chấm theo rubric.' },
    { to: '/score-converter', icon: <Calculator />, tone: 'bg-sky-500', title: 'Quy đổi điểm', text: 'TOEIC, VSTEP, IELTS, CEFR.' },
    { to: '/resources', icon: <FolderOpen />, tone: 'bg-teal-500', title: 'Kho tài liệu', text: 'Tài liệu ôn thi miễn phí.' },
  ];
  const statsMonth = `${new Date().getMonth() + 1}/${new Date().getFullYear()}`;
  const { hash } = useLocation();
  // Link "Vào học" (/#goc-hoc-tap): cuộn tới khối Góc học tập
  useEffect(() => {
    if (!hash) return;
    const id = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => clearTimeout(id);
  }, [hash]);

  // Trang chủ thiết kế cho nền tối: giữ bảng màu gốc ở chế độ tối (keep-palette), chế độ sáng dùng biến thể light:
  return (
    <div className="keep-palette relative overflow-hidden night-bg text-white light:text-slate-900">
      {/* Nền đêm xuyên suốt trang: sao + quầng sáng tím-hồng-cam rải dọc trang */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-stars opacity-60 light:hidden" />
        <div className="absolute inset-0 bg-stars-2 animate-twinkle light:hidden" />
        <div className="absolute top-[18%] -left-40 w-[620px] h-[620px] rounded-full bg-violet-500/20 blur-[140px]" />
        <div className="absolute top-[34%] -right-40 w-[560px] h-[560px] rounded-full bg-fuchsia-600/20 blur-[140px]" />
        <div className="absolute top-[52%] left-1/4 w-[520px] h-[520px] rounded-full bg-indigo-500/15 blur-[140px]" />
        <div className="absolute top-[70%] -right-20 w-[600px] h-[600px] rounded-full bg-amber-400/10 blur-[150px]" />
        <div className="absolute bottom-[4%] -left-32 w-[560px] h-[560px] rounded-full bg-violet-600/20 blur-[140px]" />
      </div>
      {/* ================= HERO (nền tối, chữ khổng lồ gradient, ảnh người bên phải) ================= */}
      <section className="hero-dark relative text-white light:text-slate-900 overflow-hidden pt-[72px]">
        <ThreeBackground variant="particles" dark={isDark} className="opacity-50 max-lg:hidden" />
        {/* Quầng sáng gradient hồng-cam phía sau chữ và ảnh */}
        <div aria-hidden className="absolute -top-40 -left-40 w-[640px] h-[640px] rounded-full bg-violet-500/30 blur-[140px] animate-float-slow" />
        <div aria-hidden className="absolute top-1/3 -right-32 w-[560px] h-[560px] rounded-full bg-fuchsia-500/25 blur-[140px] animate-float" />
        <div aria-hidden className="absolute bottom-0 left-1/3 w-[420px] h-[420px] rounded-full bg-amber-400/15 blur-[120px]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 md:pt-16 lg:pt-20 pb-0 grid md:grid-cols-[1.2fr_1fr] lg:grid-cols-[1.25fr_1fr] gap-6 lg:gap-8 items-end lg:min-h-[calc(100vh-72px)]">
          <div className="space-y-6 pb-12 md:pb-16 lg:pb-24">
            <h1 className="font-display font-extrabold tracking-tight animate-fade-up">
              <span className="sr-only">{HERO_WORDS.join(', ')}</span>
              <span className="block text-[2.75rem] sm:text-[4rem] md:text-[4.25rem] lg:text-[7rem] leading-[1.15] pt-[0.05em] pb-[0.12em] -mb-[0.1em] hero-type-word">
                <TypeLoop words={HERO_WORDS} textClassName="hero-type-text" />
              </span>
              <span className="block mt-3 text-[1.35rem] leading-snug sm:text-3xl lg:text-4xl text-white light:text-slate-900 font-bold">
                <HeroScoreLine />
              </span>
            </h1>

            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base sm:text-lg font-semibold text-slate-300 light:text-slate-600 animate-fade-up delay-100">
              <span>Nỗ Lực</span>
              <span className="text-violet-400">—</span>
              <span>Kiên Trì</span>
              <span className="text-violet-400">—</span>
              <span>Thành Công</span>
            </p>

            <div className="flex flex-col sm:flex-row gap-3 animate-fade-up delay-200">
              <Button to={isStudent ? '/#goc-hoc-tap' : gate('/onboarding/goal', '/try')} size="xl" variant="gradient" rightIcon={<ArrowRight className="w-5 h-5" />}>
                {isStudent ? 'Vào góc học tập' : 'Học thử miễn phí ngay'}
              </Button>
              <Button to="/mock-tests" size="xl" variant="white" leftIcon={<Play className="w-5 h-5" />} className="!border-white/20 !bg-white/10 !text-white hover:!bg-white hover:!text-slate-900 light:!border-slate-300 light:!bg-white light:!text-slate-900 light:hover:!bg-slate-100">
                Xem kho đề thi thử
              </Button>
            </div>

            <div className="flex items-center gap-4 animate-fade-up delay-300">
              {!!overview?.studentAvatars.length && (
                <div className="flex -space-x-3">
                  {overview.studentAvatars.map((src) => (
                    <img key={src} src={src} alt="" className="w-10 h-10 rounded-full border-2 border-slate-950 light:border-white object-cover" />
                  ))}
                </div>
              )}
              <div>
                {overview?.rating && (
                  <div className="flex items-center gap-1 text-amber-300">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={cn('w-4 h-4', i < Math.round(overview.rating!.avg) && 'fill-current')} />
                    ))}
                    <span className="text-xs font-bold text-white light:text-slate-900 ml-1">
                      {overview.rating.avg}/5 · {overview.rating.count} đánh giá
                    </span>
                  </div>
                )}
                <p className="text-xs text-slate-400 light:text-slate-500 font-semibold">
                  <b className="text-white light:text-slate-900">{(stats.find((x) => x.key === 'students')?.value ?? 0).toLocaleString(appLocale())}</b> học viên đang học
                </p>
              </div>
            </div>
          </div>

          {/* Ảnh người: cắt nền tối, đứng sát mép dưới, kèm thẻ nổi */}
          <div className="relative self-end hidden md:flex justify-center h-[400px] lg:h-[min(680px,calc(100vh-120px))]">
            {/* Hệ quỹ đạo phía sau người: vòng ngoài nét đứt quay chậm, cung vàng quay, 2 vệ tinh chạy ngược chiều, đĩa gradient xoay màu + thở nhẹ */}
            <div aria-hidden className="absolute inset-x-0 bottom-0 flex items-end justify-center pointer-events-none">
              <div className="hero-orbits relative w-[640px] h-[640px] -mb-[120px] flex shrink-0 items-center justify-center max-lg:origin-bottom max-lg:scale-[0.6]">
                <div className="hero-orbit hero-orbit--outer absolute w-[640px] h-[640px] rounded-full" />
                <div className="hero-orbit hero-orbit--sat absolute w-[640px] h-[640px]">
                  <span className="hero-orbit__dot" />
                </div>
                <div className="hero-orbit hero-orbit--arc absolute w-[540px] h-[540px] rounded-full" />
                <div className="hero-orbit hero-orbit--sat-rev absolute w-[540px] h-[540px]">
                  <span className="hero-orbit__dot hero-orbit__dot--coral" />
                </div>
                <div className="hero-disc absolute w-[440px] h-[440px]">
                  <div className="hero-disc__fill w-full h-full rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400" />
                </div>
              </div>
            </div>
            <img
              src="/images/hero-student.webp"
              alt="Học viên OrbiLingo"
              className="relative h-full w-auto object-contain object-bottom animate-fade-up delay-200 [filter:drop-shadow(0_20px_40px_rgba(0,0,0,0.45))_drop-shadow(0_0_24px_rgba(250,83,48,0.25))]"
            />
            {/* Thẻ nổi: lớp ngoài bồng bềnh lên xuống, lớp trong giữ hiệu ứng hiện ra + độ nghiêng */}
            {overview?.topStreak && (
              <div className="hero-bob absolute -right-10 top-10 max-lg:hidden">
                <div className="bg-amber-300 text-slate-900 rounded-2xl px-4 py-3 shadow-card animate-fade-up delay-700 tilt-2 flex items-center gap-2">
                  <Flame className="hero-flame w-6 h-6 text-violet-600 fill-violet-500" />
                  <div>
                    <p className="font-display text-xl font-extrabold leading-none">{overview.topStreak.days} ngày</p>
                    <p className="text-[10px] font-bold text-slate-700">chuỗi học của {overview.topStreak.name}</p>
                  </div>
                </div>
              </div>
            )}
            {part5Bank > 0 && (
              <div className="hero-bob hero-bob--late absolute -left-8 bottom-8 max-lg:hidden">
                <div className="bg-indigo-600 text-white rounded-2xl px-4 py-3 shadow-card animate-fade-up delay-700 tilt-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-100">Câu Part 5 để luyện</p>
                  <p className="font-display text-2xl font-extrabold">{part5Bank.toLocaleString(appLocale())}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================= BẮT ĐẦU HỌC (6 khu học chính, ngay dưới hero) ================= */}
      <section className="relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20 space-y-10">
        <div aria-hidden className="night-divider -z-10" />
        <SectionTitle dark={isDark} eyebrow="Bắt đầu học" title={<>Hôm nay bạn muốn <span className="hero-gradient-text">luyện gì?</span></>} description="Chọn một khu học để bắt đầu. Tiến độ ở mọi khu đều được lưu và tổng hợp vào lộ trình của bạn." />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {HUB.map((h) => (
            <HubCard key={h.title} {...h} />
          ))}
        </div>
      </section>

      {/* ================= GÓC HỌC TẬP (thay trang Tổng quan; chỉ khi học viên đã đăng nhập) ================= */}
      {/* theme-native: dùng lại bảng màu theo chế độ (trang chủ giữ bảng màu gốc), portal: thẻ viền mảnh như khu học viên */}
      {isStudent && (
        <section id="goc-hoc-tap" className="theme-native portal relative isolate scroll-mt-20">
          <div aria-hidden className="night-divider" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20">
            <StudentDashboardPage />
          </div>
        </section>
      )}

      {/* ================= CÔNG CỤ HỌC TẬP (lưới 3×3) ================= */}
      <section className="relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-20 space-y-10">
        <div aria-hidden className="night-divider -z-10" />
        <SectionTitle dark={isDark} eyebrow="Công cụ học tập" title={<>Công cụ <span className="hero-gradient-text">học tập</span></>} description="Các công cụ hỗ trợ luyện kỹ năng, ghi nhớ từ vựng và theo dõi điểm yếu." />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {TOOLS.map((t) => (
            <HubCard key={t.title} {...t} compact />
          ))}
        </div>
      </section>

      {/* ================= TOEIC vs VSTEP ================= */}
      <section className="relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 space-y-12">
        <div aria-hidden className="night-divider -z-10" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -left-[15vw] top-1/3 w-[600px] h-[500px] bg-indigo-500/10 blur-[150px]" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -right-[15vw] top-1/3 w-[600px] h-[500px] bg-violet-500/10 blur-[150px]" />
        <Reveal>
          <SectionTitle dark={isDark} eyebrow="Hai kỳ thi, một nền tảng" title={<>Bạn thi <span className="text-indigo-300 light:text-indigo-700">TOEIC</span> hay <span className="text-violet-400 light:text-violet-600">VSTEP</span>?</>} description="Chọn kỳ thi khi bắt đầu, có thể đổi bất kỳ lúc nào. Mọi tiến độ được giữ nguyên." />
        </Reveal>
        <div className="grid md:grid-cols-2 gap-6">
          {HOME_EXAM_TRACKS.map((t, i) => (
            <Reveal key={t.id} delay={i * 120} className="h-full">
              <ExamTrackCard track={t} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* ================= COURSES STRIP ================= */}
      <section className="relative isolate py-16 md:py-20">
        <div aria-hidden className="night-divider -z-10" />
        <div aria-hidden className="night-grid -z-10" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <SectionTitle dark={isDark} align="left" eyebrow="Khoá học" title={<>Lộ trình học, <span className="hero-gradient-text">video có bản ghi.</span></>} description="Nhấn vào từ trong transcript để tra nghĩa. Mỗi bài có quiz củng cố." />
            <Link to="/courses" className="group inline-flex shrink-0 items-center gap-1.5 font-semibold text-slate-200 hover:text-white light:text-slate-700 light:hover:text-slate-900">
              Xem tất cả {courseList.length} khoá học <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>
          <Stagger className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {courseList.slice(0, 3).map((c) => (
              <CourseTile key={c.id} course={c} />
            ))}
          </Stagger>
        </div>
      </section>

      {/* ================= 5-STEP LOOP (zigzag) ================= */}
      <section className="relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 space-y-16">
        <div aria-hidden className="night-divider -z-10" />
        <div aria-hidden className="night-grid night-grid-top -inset-x-[20vw] -z-10" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -right-[18vw] top-[18%] w-[560px] h-[560px] bg-amber-400/15 blur-[140px]" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -left-[18vw] top-[38%] w-[560px] h-[560px] bg-fuchsia-500/20 blur-[140px]" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -right-[18vw] top-[60%] w-[560px] h-[560px] bg-indigo-500/20 blur-[140px]" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -left-[18vw] top-[80%] w-[560px] h-[560px] bg-violet-500/20 blur-[140px]" />
        <Reveal>
          <SectionTitle dark={isDark} eyebrow="Cách OrbiLingo hoạt động" title={<>Không làm đề vô định. <span className="hero-gradient-text">Làm đúng</span> việc cần làm.</>} description="Năm bước lặp lại mỗi tuần. Dữ liệu từ bài làm của bạn quyết định bước tiếp theo." />
        </Reveal>
        <div ref={loopBoxRef} className="relative space-y-14 md:space-y-28">
          <LoopConnector containerRef={loopBoxRef} rowRefs={loopPhotoRefs} dark={isDark} />
          {LOOP.map((step, i) => (
            <StepRow key={step.n} index={i} step={step} rowRef={(el) => (loopPhotoRefs.current[i] = el)} />
          ))}
        </div>
      </section>

      {/* ================= MARQUEE ================= */}
      <section className="relative isolate border-y border-white/10 bg-white/[0.02] light:border-slate-900/10 light:bg-white/50 py-5 space-y-3">
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -left-40 -top-24 w-[520px] h-[260px] bg-violet-500/20 blur-[100px]" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -right-40 -bottom-24 w-[520px] h-[260px] bg-indigo-500/20 blur-[100px]" />
        <div className="marquee">
          <div className="marquee-track reverse whitespace-nowrap">
            {[...MARQUEE_POINTS, ...MARQUEE_POINTS].map((t, i) => (
              <span key={i} className="mx-6 inline-flex items-center gap-4 text-xs md:text-sm font-semibold text-slate-400 light:text-slate-500">
                {t}
                <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ================= STATS ================= */}
      {/* Hàng số liệu kiểu báo cáo: chữ trắng, đường kẻ mảnh, không thẻ kính / không gradient */}
      <section className="relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16">
        <p className="text-xs font-medium text-slate-500 mb-4">Số liệu OrbiLingo tính đến tháng {statsMonth}</p>
        {/* key: dựng lại khi số liệu từ API về để hiệu ứng xuất hiện chạy cho các ô mới */}
        <Stagger key={HOME_STATS.length} className="grid grid-cols-2 lg:grid-cols-4 min-h-[9rem] border-y border-white/10 light:border-slate-900/10">
          {HOME_STATS.map((s, i) => {
            const plus = s.suffix.trim() === '+';
            return (
              <div
                key={s.label}
                className={cn(
                  'py-7 md:py-9 pr-4 md:pr-8',
                  i % 2 === 1 ? 'pl-5 md:pl-8 border-l border-white/10 light:border-slate-900/10' : 'pl-0',
                  i === 2 && 'lg:pl-8 lg:border-l lg:border-white/10 light:lg:border-slate-900/10',
                  i >= 2 && 'border-t border-white/10 light:border-slate-900/10 lg:border-t-0'
                )}
              >
                <p className="font-display text-[2.1rem] md:text-5xl font-bold leading-none tracking-tight text-white light:text-slate-900 tabular-nums">
                  <CountUp value={s.value} />
                  {plus ? <span className="text-amber-300">+</span> : <span className="text-lg md:text-2xl font-semibold text-slate-400 light:text-slate-500 ml-1.5">{s.suffix.trim()}</span>}
                </p>
                <p className="text-sm text-slate-400 light:text-slate-500 mt-3">{s.label}</p>
              </div>
            );
          })}
        </Stagger>
      </section>


      {/* ================= TESTIMONIALS (chỉ khi có cảm nhận học viên đã đồng ý công khai) ================= */}
      {TESTIMONIALS.length > 0 && (
      <section className="relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 space-y-12">
        <div aria-hidden className="night-divider -z-10" />
        <Reveal>
          <SectionTitle dark={isDark} eyebrow="Học viên nói gì" title={<>Điểm số thật, <span className="hero-gradient-text">người thật.</span></>} description="Cảm nhận của học viên đã đồng ý công khai kết quả thi." />
        </Reveal>
        <Stagger className="grid md:grid-cols-3 gap-10 md:gap-8">
          {TESTIMONIALS.map((t) => (
            <TestimonialCard key={t.name} item={t} />
          ))}
        </Stagger>
      </section>
      )}

      {/* ================= PRICING SHORT ================= */}
      <section className="relative isolate max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 md:pb-24">
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -left-[10vw] top-0 w-[520px] h-[420px] bg-fuchsia-500/20 blur-[150px]" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full right-0 top-1/4 w-[420px] h-[380px] bg-indigo-500/20 blur-[140px]" />
        <Reveal>
          <div className="glass-night rounded-3xl p-7 md:p-10 grid lg:grid-cols-[1fr_auto] gap-8 items-center">
            <div>
              <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-300 light:text-amber-700">Bảng giá</span>
              <h3 className="font-display text-3xl md:text-4xl font-extrabold text-white light:text-slate-900 mt-3">
                Bắt đầu miễn phí. <span className="hero-gradient-text">Nâng cấp khi cần.</span>
              </h3>
              <p className="text-slate-400 light:text-slate-600 mt-3 max-w-xl">Gói Free đủ để thi xếp lớp, luyện Part và dùng sổ tay lỗi sai. Gói VIP mở các đề VIP và bỏ giới hạn đề thi thử, flashcard, tra từ.</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {PRICING_PLANS.map((p) => (
                <Link key={p.id} to="/pricing" className={cn('rounded-2xl border p-4 text-center hover:-translate-y-1 transition', p.highlight ? 'bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white border-white/20 shadow-[0_20px_40px_-20px_rgba(250,83,48,0.8)]' : 'bg-white/5 border-white/10 text-white light:bg-white light:border-slate-200 light:text-slate-900')}>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider">{p.name}</p>
                  <p className="font-display text-lg font-extrabold mt-1">{p.price === 0 ? '0đ' : formatCurrency(p.price).replace(/\s/g, '')}</p>
                  <p className={cn('text-[10px] mt-0.5', p.highlight ? 'text-white/80' : 'text-slate-400 light:text-slate-500')}>{p.period}</p>
                </Link>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* ================= FINAL CTA ================= */}
      <section className="relative isolate overflow-hidden border-t border-white/10 light:border-slate-900/10">
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full left-1/4 -top-20 w-[700px] h-[500px] bg-violet-600/25 blur-[160px]" />
        <div aria-hidden className="pointer-events-none absolute -z-10 rounded-full -right-20 bottom-0 w-[520px] h-[420px] bg-amber-400/15 blur-[150px]" />
        <ThreeBackground variant="globe" dark={isDark} className="opacity-70" offsetX={0.6} />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 grid lg:grid-cols-[1fr_380px] gap-12 items-center">
          <div className="space-y-6">
            <h2 className="font-display text-4xl md:text-5xl font-extrabold leading-tight text-balance text-white light:text-slate-900">
              Kỳ thi tiếp theo của bạn là <span className="hero-gradient-text">khi nào?</span>
            </h2>
            <p className="text-slate-300 light:text-slate-600 text-lg max-w-xl">Nhập ngày thi, làm bài xếp lớp 15 phút. Bạn sẽ có lộ trình tới ngày đó ngay hôm nay.</p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button to="/auth/register" size="xl" variant="gradient" rightIcon={<ArrowRight className="w-5 h-5" />}>
                Tạo tài khoản miễn phí
              </Button>
              <Button to="/score-converter" size="xl" variant="white" leftIcon={<Target className="w-5 h-5" />} className="!border-white/20 !bg-white/10 !text-white hover:!bg-white hover:!text-slate-900 light:!border-slate-300 light:!bg-white light:!text-slate-900 light:hover:!bg-slate-100">
                Quy đổi điểm mục tiêu
              </Button>
            </div>
            <p className="text-xs text-slate-400 light:text-slate-500 flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 light:text-emerald-600" /> Không cần thẻ
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 light:text-emerald-600" /> Huỷ bất kỳ lúc nào
              </span>
              <span className="flex items-center gap-1">
                <Headphones className="w-3.5 h-3.5 text-emerald-400 light:text-emerald-600" /> Hỗ trợ 8:00–22:00 mỗi ngày
              </span>
            </p>
          </div>
          <div className="hero-bob hidden lg:block">
            <div className="night-photo rotate-[-2deg]">
              <RevealPhoto direction="right" delay={100} parallax>
                <Img src={PHOTOS.graduation} alt="Tốt nghiệp" ratio="4/3" fallbackClass="bg-slate-800" />
              </RevealPhoto>
            </div>
          </div>
        </div>
      </section>
      <span className="hidden">
        <BookOpen />
      </span>
    </div>
  );
};
