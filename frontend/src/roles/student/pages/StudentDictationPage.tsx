import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Headphones,
  Play,
  Square,
  Check,
  ArrowRight,
  RotateCcw,
  Trophy,
  Eye,
  EyeOff,
  Volume2,
  ListMusic,
  Repeat,
  Lightbulb,
} from "lucide-react";
import { useDocumentTitle, useParamState } from "@/shared/hooks";
import { useYouTubeClip } from "@/shared/hooks/useYouTubeClip";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
  ProgressBar,
  RingProgress,
  StatCard,
  Textarea,
} from "@/shared/components/ui";
import { Stagger } from "@/shared/components/motion";
import { cn } from "@/shared/utils";
import { toast } from "@/shared/stores/uiStore";
import {
  submitDictation,
  useDictationList,
  useDictationPassage,
  useLearnWords,
  type DictationPassage,
} from "@/shared/api/learner";
import { useQueryClient } from "@tanstack/react-query";
import { apiUrl } from "@/shared/api/client";

interface DictationItem {
  id: string;
  text: string;
  textVi?: string;
  /** đoạn audio thật của câu (ms) — có thì phát từ file nghe gốc, không thì đọc bằng giọng máy */
  startMs?: number | null;
  endMs?: number | null;
  /** file nghe riêng của câu (đề ETS) — phát cả file */
  audioUrl?: string | null;
  level: "Dễ" | "Vừa" | "Khó";
  topic: string;
}

/** Loại lỗi nghe sót — để biết mình hay sót gì: số, tên riêng, âm cuối (-s/-ed/-ing), từ chức năng */
type MissKind = "NUMBER" | "NAME" | "ENDING" | "FUNCTION" | "OTHER";
const MISS_LABEL: Record<MissKind, { label: string; tip: string }> = {
  NUMBER: {
    label: "Số, giờ, giá tiền",
    tip: "Chú ý số đếm, -teen / -ty (fifteen / fifty), giờ và giá tiền — hay xuất hiện ở Part 3–4.",
  },
  NAME: {
    label: "Tên riêng",
    tip: "Tên người, công ty, địa điểm: nghe kỹ phần đầu từ và trọng âm, có thể ghi tạm theo âm.",
  },
  ENDING: {
    label: "Âm cuối -s / -ed / -ing",
    tip: "Âm cuối thường đọc nhẹ hoặc nối sang từ sau: để ý số nhiều, thì quá khứ, -ing.",
  },
  FUNCTION: {
    label: "Từ chức năng",
    tip: "Mạo từ, giới từ, trợ động từ (a, the, to, of, is, have…) bị đọc lướt — dựa vào ngữ pháp để điền.",
  },
  OTHER: {
    label: "Từ nội dung",
    tip: "Từ mới hoặc nghe chưa rõ: nghe lại ở tốc độ 0.75× và tra nghĩa sau khi kiểm tra.",
  },
};
const FUNC_WORDS = new Set(
  "a an the to of in on at for from by with about into over under and or but so if as than that this these those there it its is are was were be been being am do does did have has had will would can could should may might must not no i you he she we they me him her us them my your his our their what which who whom whose when where why how up out off".split(
    " ",
  ),
);
const NUM_WORDS = new Set(
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion first second third half quarter percent dollars dollar cents pm am".split(
    " ",
  ),
);
const stem = (w: string) =>
  w.replace(/'s$/, "").replace(/(ing|ed|es|s|d)$/, "");
function missKind(
  word: string,
  shown: string,
  index: number,
  typed: string[],
): MissKind {
  if (/\d/.test(word) || NUM_WORDS.has(word)) return "NUMBER";
  if (index > 0 && /^[A-Z]/.test(shown) && word !== "i") return "NAME";
  if (
    word.length > 3 &&
    typed.some((t) => t !== word && t.length >= 3 && stem(t) === stem(word))
  )
    return "ENDING";
  if (FUNC_WORDS.has(word)) return "FUNCTION";
  return "OTHER";
}
/** Gợi ý: chữ cái đầu của mỗi từ, phần còn lại thay bằng gạch dưới */
const hintOf = (text: string) =>
  text
    .split(/\s+/)
    .map((w) =>
      w.replace(
        /^([^A-Za-z0-9]*[A-Za-z0-9])([A-Za-z0-9'’-]*)/,
        (_m, a: string, b: string) => a + "_".repeat(b.length),
      ),
    )
    .join(" ");

/** Bậc CEFR của bài nghe → độ khó hiển thị */
const LEVEL_OF = (cefr?: string | null): DictationItem["level"] =>
  !cefr || cefr === "A1" || cefr === "A2"
    ? "Dễ"
    : cefr === "B1"
      ? "Vừa"
      : "Khó";

/** Tab của bài: video YouTube riêng một tab (không thuộc kỳ thi nào), còn lại theo kỳ thi */
type DictTab = "TOEIC" | "VSTEP" | "VIDEO";
const TAB_LABEL: Record<DictTab, string> = { TOEIC: "TOEIC", VSTEP: "VSTEP", VIDEO: "Video" };
const tabOf = (p: DictationPassage): DictTab =>
  p.youtubeId ? "VIDEO" : (p.examType ?? "TOEIC");

/** Nhóm bài trong danh sách: bài cắt từ đề (VSTEP / TOEIC ETS) theo Part, video theo kênh, còn lại theo cấp độ */
const PART_LABEL: Record<string, string> = {
  VSTEP_L1: "Part 1",
  VSTEP_L2: "Part 2",
  VSTEP_L3: "Part 3",
  TOEIC_P1: "Part 1",
  TOEIC_P2: "Part 2",
  TOEIC_P3: "Part 3",
  TOEIC_P4: "Part 4",
};
const PART_NOTE: Record<"TOEIC" | "VSTEP", Record<string, string>> = {
  VSTEP: {
    "Part 1": "Bài cắt từ đề VSTEP: thông báo, chỉ dẫn ngắn.",
    "Part 2": "Bài cắt từ đề VSTEP: hội thoại hai người.",
    "Part 3": "Bài cắt từ đề VSTEP: bài giảng, bài nói dài.",
  },
  TOEIC: {
    "Part 1": "Đề ETS: câu mô tả tranh — mỗi câu một file nghe riêng.",
    "Part 2": "Đề ETS: câu hỏi và đáp án hỏi – đáp.",
    "Part 3": "Đề ETS: hội thoại nơi công sở, từng câu một.",
    "Part 4": "Đề ETS: bài nói ngắn (thông báo, quảng cáo, tin nhắn).",
  },
};
const groupOf = (p: DictationPassage) =>
  p.youtubeId
    ? (p.channel ?? "YouTube")
    : p.part && PART_LABEL[p.part]
      ? PART_LABEL[p.part]
      : (p.level ?? "Khác");
const GROUP_ORDER = [
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "Part 1",
  "Part 2",
  "Part 3",
  "Part 4",
  "Khác",
];
/** nhóm ngoài danh sách cố định (kênh video) xếp sau, theo tên */
const groupRank = (g: string) => {
  const i = GROUP_ORDER.indexOf(g);
  return i < 0 ? GROUP_ORDER.length - 1 : i;
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, "")
    .split(/\s+/)
    .filter(Boolean);

/** Đánh dấu từng từ của câu gốc có được gõ đúng hay không, theo LCS giữa câu gốc và câu gõ (giữ thứ tự, bỏ qua từ thiếu/thừa) */
function matchWords(target: string[], typed: string[]): boolean[] {
  const n = target.length;
  const m = typed.length;
  const dp = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] =
        target[i] === typed[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const hit = new Array<boolean>(n).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (target[i] === typed[j]) {
      hit[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return hit;
}

/** Tên bài dài kiểu "English Short Talk - Easy — English Short Talk - Easy Level - Test 19" bị cắt giống hệt nhau → đưa số đề lên đầu */
const shortLessonTitle = (raw: string) => {
  const t = raw.replace(/^VSTEP\s+/, "");
  const [head, tail] = t.split(" — ");
  if (!tail) return t;
  const no = tail.match(/(Test|Đề|Bài|Part)\s*\d+/i)?.[0];
  return no
    ? `${no} · ${head}`
    : tail.toLowerCase().startsWith(head.toLowerCase())
      ? tail
      : t;
};

export const StudentDictationPage: React.FC = () => {
  useDocumentTitle("Nghe chép chính tả");
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [showVi, setShowVi] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  /** lần kiểm tra chưa đúng hết: chỉ báo từ gõ sai + số từ thiếu, CHƯA lộ đáp án (bấm "Giải" mới hiện) */
  const [attempt, setAttempt] = useState<null | {
    wrong: boolean[];
    missing: number;
    tries: number;
  }>(null);
  /** độ chính xác lần kiểm tra đầu của câu — tính vào kết quả (sửa lại sau đó không cộng điểm) */
  const firstAcc = useRef<number | null>(null);
  const [results, setResults] = useState<number[]>([]);
  const [plays, setPlays] = useState(0);
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  // lặp câu (nghe đi nghe lại tới khi bấm dừng) · gợi ý chữ cái đầu · thống kê lỗi nghe sót cả bài
  const [loop, setLoop] = useState(false);
  const loopRef = useRef(false);
  loopRef.current = loop;
  const loopTimer = useRef<number | undefined>(undefined);
  const [hint, setHint] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [misses, setMisses] = useState<Record<MissKind, string[]>>({
    NUMBER: [],
    NAME: [],
    ENDING: [],
    FUNCTION: [],
    OTHER: [],
  });
  const qc = useQueryClient();
  const learn = useLearnWords();
  const [savedWords, setSavedWords] = useState<number | null>(null);
  const typedAll = useRef<string[]>([]);
  const started = useRef(Date.now());
  // Bài nghe thật trong ngân hàng (passages DICTATION); mỗi câu của bài là một lượt chép
  const { data: list = [] } = useDictationList();
  // Kỳ thi (?exam=VSTEP) → nhóm (cấp độ / Part) → bài
  const [exam, setExam] = useParamState<DictTab>(
    "exam",
    ["TOEIC", "VSTEP", "VIDEO"],
    "TOEIC",
  );
  const [group, setGroup] = useState("ALL");
  const [pickedId, setPickedId] = useState<string | null>(null);
  // Bài giáo viên giao: /app/dictation?passage=<id>&assignment=<id> → mở đúng bài, nộp kèm mã bài tập
  const [params] = useSearchParams();
  const assignedPassage = params.get("passage");
  const assignmentId = params.get("assignment") ?? undefined;
  useEffect(() => {
    if (!assignedPassage || !list.length) return;
    const p = list.find((x) => x.id === assignedPassage);
    if (!p) return;
    setExam(tabOf(p));
    setPickedId(p.id);
  }, [assignedPassage, list]); // eslint-disable-line react-hooks/exhaustive-deps
  const lessons = useMemo(
    () => list.filter((p) => tabOf(p) === exam),
    [list, exam],
  );
  const groups = useMemo(
    () =>
      [...new Set(lessons.map(groupOf))].sort(
        (a, b) => groupRank(a) - groupRank(b) || a.localeCompare(b),
      ),
    [lessons],
  );
  const shownLessons =
    group === "ALL" ? lessons : lessons.filter((p) => groupOf(p) === group);
  useEffect(() => setGroup("ALL"), [exam]);
  const passageId =
    pickedId && lessons.some((p) => p.id === pickedId)
      ? pickedId
      : lessons[0]?.id;
  const pick = (id: string) => {
    setPickedId(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const { data: passage, isLoading } = useDictationPassage(passageId);
  const ITEMS: DictationItem[] = useMemo(
    () =>
      (passage?.segments ?? [])
        .filter((s) => s.text.trim())
        .map((s, i) => ({
          id: `${passage!.id}-${i}`,
          text: s.text.trim(),
          textVi: s.textVi,
          startMs: s.startMs ?? null,
          endMs: s.endMs ?? null,
          audioUrl: s.audioUrl ?? null,
          level: LEVEL_OF(passage!.level as string | undefined),
          topic: String(passage!.title ?? "").split(" — ")[0] || "Nghe hiểu",
        })),
    [passage],
  );
  useEffect(() => {
    setIndex(0);
    setResults([]);
    setFinished(false);
    setInput("");
    setChecked(false);
    setAttempt(null);
    firstAcc.current = null;
    typedAll.current = [];
    started.current = Date.now();
  }, [passageId]);

  const item = ITEMS[index] ?? {
    id: "empty",
    text: "",
    level: "Dễ" as const,
    topic: "",
  };
  const target = useMemo(() => normalize(item.text), [item]);
  const typed = useMemo(() => normalize(input), [input]);

  // So khớp theo dãy con chung dài nhất (LCS): từ gõ đúng được tính dù thiếu/thừa từ phía trước (không bắt đúng vị trí)
  const diff = useMemo(() => {
    const hit = matchWords(target, typed);
    const shown = item.text.split(/\s+/);
    return target.map((w, i) => ({ word: shown[i] ?? w, ok: hit[i] }));
  }, [target, typed, item]);
  const accuracy = target.length
    ? Math.round((diff.filter((d) => d.ok).length / target.length) * 100)
    : 0;
  // từ nghe sót của câu này, phân loại
  const missed = useMemo(
    () =>
      diff
        .map((d, i) => ({ ...d, i }))
        .filter((d) => !d.ok)
        .map((d) => ({
          word: d.word,
          kind: missKind(target[d.i], d.word, d.i, typed),
        })),
    [diff, target, typed],
  );

  // Phát đúng đoạn audio của câu: file nghe riêng của câu (đề ETS, phát hết file) hoặc cắt đoạn trong file nghe gốc (dừng ở mốc kết thúc)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clip: { src: string; from: number; to: number | null } | null =
    item.audioUrl
      ? { src: item.audioUrl, from: 0, to: null }
      : passage?.audioUrl &&
          !passage.youtubeId &&
          item.startMs != null &&
          item.endMs != null
        ? {
            src: passage.audioUrl,
            from: item.startMs / 1000,
            to: item.endMs / 1000,
          }
        : null;
  // Bài video YouTube: IFrame player phát từ startMs tới endMs của câu rồi dừng
  const yt = useYouTubeClip(passage?.youtubeId);
  const ytClip =
    passage?.youtubeId && !yt.failed && item.startMs != null && item.endMs != null
      ? { from: item.startMs / 1000, to: item.endMs / 1000 }
      : null;
  const playYt = (): boolean => {
    if (!ytClip) return false;
    if (!yt.ready) {
      toast.info("Video đang tải", "Đợi vài giây rồi bấm nghe lại.");
      return true;
    }
    const ok = yt.play(ytClip.from, ytClip.to + 0.1, rate, () => {
      setPlaying(false);
      if (loopRef.current)
        loopTimer.current = window.setTimeout(() => playYt(), 900);
    });
    if (ok) {
      setPlaying(true);
      setPlays((p) => p + 1);
    }
    return ok;
  };
  const playClip = () => {
    if (!clip) return false;
    let a = audioRef.current;
    if (!a || a.src !== apiUrl(clip.src)) {
      a?.pause();
      a = new Audio(apiUrl(clip.src));
      a.preload = "auto";
      audioRef.current = a;
    }
    const el = a;
    const stopAt = clip.to == null ? null : clip.to + 0.15;
    const done = () => {
      el.pause();
      setPlaying(false);
      if (loopRef.current)
        loopTimer.current = window.setTimeout(() => playClip(), 900);
    };
    el.ontimeupdate = () => {
      if (stopAt != null && el.currentTime >= stopAt) done();
    };
    // file riêng của câu: phát hết file là xong câu
    el.onended = () => (stopAt == null ? done() : setPlaying(false));
    el.onerror = () => setPlaying(false);
    el.playbackRate = rate;
    el.currentTime = Math.max(0, clip.from - 0.1);
    setPlaying(true);
    setPlays((p) => p + 1);
    el.play().catch(() => {
      setPlaying(false);
      toast.error(
        "Chưa phát được audio",
        "Kiểm tra kết nối mạng rồi bấm nghe lại.",
      );
    });
    return true;
  };

  const speak = () => {
    if (playYt() || playClip()) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(item.text);
      u.lang = "en-US";
      u.rate = rate;
      u.onend = () => {
        setPlaying(false);
        if (loopRef.current)
          loopTimer.current = window.setTimeout(() => speak(), 900);
      };
      u.onerror = () => setPlaying(false);
      setPlaying(true);
      window.speechSynthesis.speak(u);
      setPlays((p) => p + 1);
    } catch {
      toast.error("Trình duyệt không hỗ trợ phát âm");
    }
  };

  const stop = () => {
    window.clearTimeout(loopTimer.current);
    window.speechSynthesis.cancel();
    audioRef.current?.pause();
    yt.stop();
    setPlaying(false);
  };
  // dừng đọc khi đổi câu / rời trang
  useEffect(() => stop, [index, passageId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Kiểm tra: đúng hết → xong câu; còn sai → chỉ đánh dấu từ sai trong bài của bạn, giữ ô nhập để sửa */
  const check = () => {
    if (!input.trim()) return toast.warning("Hãy nhập câu bạn nghe được");
    if (firstAcc.current === null) firstAcc.current = accuracy;
    if (accuracy < 100) {
      const ok = matchWords(typed, target);
      setAttempt((a) => ({
        wrong: ok.map((x) => !x),
        missing:
          target.length -
          diff.filter((d) => d.ok).length -
          ok.filter((x) => !x).length,
        tries: (a?.tries ?? 0) + 1,
      }));
      return;
    }
    reveal();
  };
  /** Giải: hiện đáp án + so khớp từng từ */
  const reveal = () => {
    if (firstAcc.current === null) firstAcc.current = accuracy;
    setAttempt(null);
    setChecked(true);
    setMisses((m) => {
      const n = { ...m };
      missed.forEach((x) => (n[x.kind] = [...n[x.kind], x.word]));
      return n;
    });
    if (accuracy === 100)
      toast.success("Chính xác 100%!", "Tai nghe của bạn rất tốt.");
  };

  const next = () => {
    const r = [...results, firstAcc.current ?? accuracy];
    firstAcc.current = null;
    setAttempt(null);
    setResults(r);
    typedAll.current.push(input.trim());
    setInput("");
    setChecked(false);
    setShowVi(false);
    setHint(false);
    setPlays(0);
    if (index + 1 < ITEMS.length) setIndex((i) => i + 1);
    else {
      setFinished(true);
      // Lưu kết quả cả bài (exam_attempts DICTATION) để tính thời gian học, streak, lịch sử
      if (passageId)
        submitDictation({
          passageId,
          typedText: typedAll.current.join(" "),
          timeSpentSec: Math.round((Date.now() - started.current) / 1000),
          assignmentId:
            passageId === assignedPassage ? assignmentId : undefined,
        })
          .then(() =>
            ["progress", "attempts", "assignments"].forEach((k) =>
              qc.invalidateQueries({ queryKey: ["learner", k] }),
            ),
          )
          .catch(() => undefined);
    }
  };

  const nextPassage = () => {
    const i = lessons.findIndex((p) => p.id === passageId);
    if (lessons.length) pick(lessons[(i + 1) % lessons.length].id);
  };

  const restart = () => {
    setIndex(0);
    setInput("");
    setChecked(false);
    setAttempt(null);
    firstAcc.current = null;
    setResults([]);
    setFinished(false);
    setPlays(0);
    setHint(false);
    setHintsUsed(0);
    setMisses({ NUMBER: [], NAME: [], ENDING: [], FUNCTION: [], OTHER: [] });
    setSavedWords(null);
  };

  if (finished) {
    const avg = Math.round(results.reduce((a, b) => a + b, 0) / results.length);
    return (
      <div className="max-w-2xl mx-auto">
        <Card
          hard
          padding="lg"
          className="text-center space-y-5 animate-scale-in"
        >
          <div className="relative inline-flex">
            <RingProgress
              value={avg}
              size={150}
              stroke={12}
              tone={avg >= 80 ? "emerald" : avg >= 50 ? "amber" : "violet"}
            >
              <div>
                <p className="font-display text-3xl font-extrabold text-slate-900">
                  {avg}%
                </p>
                <p className="text-[10px] font-extrabold uppercase text-slate-500">
                  Trung bình
                </p>
              </div>
            </RingProgress>
            <span className="absolute -top-2 -right-2 w-11 h-11 rounded-xl bg-amber-300 border-2 border-slate-900 flex items-center justify-center shadow-hard-sm animate-bounce-soft">
              <Trophy className="w-5 h-5 text-slate-900" />
            </span>
          </div>
          <div>
            <h3 className="font-display text-2xl font-extrabold text-slate-900">
              Hoàn thành {ITEMS.length} câu!
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              Nghe chép chính tả giúp bạn bắt âm cuối, nối âm và từ chức năng —
              những thứ dễ bị bỏ sót trong Part 2–4.
            </p>
          </div>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
            {results.map((r, i) => (
              <div
                key={i}
                className={cn(
                  "rounded-xl border-2 border-slate-900 p-2 text-center animate-pop",
                  r >= 80
                    ? "bg-emerald-200"
                    : r >= 50
                      ? "bg-amber-200"
                      : "bg-violet-200",
                )}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <p className="font-display text-sm font-extrabold text-slate-900">
                  {r}%
                </p>
                <p className="text-[10px] font-bold text-slate-700">
                  Câu {i + 1}
                </p>
              </div>
            ))}
          </div>
          {(() => {
            const rows = (Object.keys(MISS_LABEL) as MissKind[])
              .map((k) => ({ k, words: misses[k] }))
              .filter((r) => r.words.length)
              .sort((a, b) => b.words.length - a.words.length);
            const totalMiss = rows.reduce((a, r) => a + r.words.length, 0);
            if (!totalMiss)
              return (
                <p className="text-sm font-semibold text-emerald-700">
                  Không sót từ nào
                  {hintsUsed ? ` · dùng gợi ý ${hintsUsed} câu` : ""} — rất tốt!
                </p>
              );
            return (
              <div className="space-y-2 text-left">
                <p className="text-sm font-semibold text-slate-900">
                  Lỗi hay gặp · {totalMiss} từ nghe sót
                  {hintsUsed ? ` · dùng gợi ý ${hintsUsed} câu` : ""}
                </p>
                {rows.map((r) => (
                  <div
                    key={r.k}
                    className="rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-40 shrink-0 text-[13px] font-semibold text-slate-800">
                        {MISS_LABEL[r.k].label}
                      </span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-500/15">
                        <span
                          className="block h-full rounded-full bg-rose-500"
                          style={{
                            width: `${Math.round((r.words.length / totalMiss) * 100)}%`,
                          }}
                        />
                      </span>
                      <span className="w-8 text-right text-xs font-bold tabular-nums text-slate-600">
                        {r.words.length}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12px] text-slate-500">
                      {MISS_LABEL[r.k].tip}
                    </p>
                    <p className="mt-1.5 flex flex-wrap gap-1">
                      {[...new Set(r.words)].slice(0, 12).map((w) => (
                        <span
                          key={w}
                          className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[12px] font-semibold text-rose-700"
                        >
                          {w}
                        </span>
                      ))}
                    </p>
                  </div>
                ))}
                {(() => {
                  // Từ nội dung + từ sót âm cuối → thêm vào sổ ôn tập (SRS); số, tên riêng, từ chức năng không đáng ôn như từ vựng
                  const study = [
                    ...new Set(
                      [...misses.OTHER, ...misses.ENDING].map((w) =>
                        w.toLowerCase(),
                      ),
                    ),
                  ];
                  if (!study.length) return null;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-500/[0.05] p-3">
                      <span className="text-[13px] text-slate-700">
                        {savedWords === null
                          ? `Đưa ${study.length} từ nghe sót vào sổ ôn tập để gặp lại theo lịch`
                          : savedWords
                            ? `Đã thêm ${savedWords} từ vào sổ ôn tập`
                            : "Các từ này đã có trong sổ ôn tập hoặc chưa có trong từ điển"}
                      </span>
                      {savedWords === null && (
                        <Button
                          size="sm"
                          loading={learn.isPending}
                          onClick={() =>
                            learn.mutate(
                              { headwords: study },
                              {
                                onSuccess: (r) => {
                                  setSavedWords(r.added);
                                  if (r.limited)
                                    toast.warning(
                                      "Sổ ôn tập đã gần đầy",
                                      "Chỉ thêm được một phần — nâng cấp gói để thêm không giới hạn.",
                                    );
                                },
                              },
                            )
                          }
                        >
                          Thêm vào ôn tập
                        </Button>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })()}
          <div className="flex gap-2 justify-center">
            <Button
              variant="outline"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={restart}
            >
              Luyện lại
            </Button>
            {lessons.length > 1 && (
              <Button
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={nextPassage}
              >
                Bài nghe tiếp theo
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        icon={<Headphones />}
        title={
          <>
            Nghe chép <span className="mark-teal mark">chính tả</span>
          </>
        }
        description="Nghe câu tiếng Anh và gõ lại chính xác từng từ. Hệ thống so khớp từng từ và chỉ ra chỗ bạn nghe sót."
        actions={
          <div
            role="radiogroup"
            aria-label="Kỳ thi"
            className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5"
          >
            {(["TOEIC", "VSTEP", "VIDEO"] as const).map((x) => (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={exam === x}
                onClick={() => setExam(x)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-[13px] font-semibold",
                  exam === x
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {TAB_LABEL[x]}{" "}
                <span className="tabular-nums opacity-60">
                  {list.filter((p) => tabOf(p) === x).length}
                </span>
              </button>
            ))}
          </div>
        }
      />

      {/* Chọn bài nghe: nhóm theo cấp độ (A1–C1) hoặc Part của đề */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 font-semibold text-slate-900">
            <ListMusic className="mr-2 inline h-4 w-4 align-[-2px] text-indigo-600" />
            Chọn bài nghe
            {passage && (
              <span className="font-normal text-slate-500">
                {" "}
                · đang luyện: {String(passage.title)}
              </span>
            )}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {["ALL", ...groups].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold",
                  group === g
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 text-slate-600 hover:border-slate-400",
                )}
              >
                {g === "ALL" ? "Tất cả" : g}{" "}
                <span className="tabular-nums opacity-60">
                  {g === "ALL"
                    ? lessons.length
                    : lessons.filter((p) => groupOf(p) === g).length}
                </span>
              </button>
            ))}
          </div>
        </div>
        {exam !== "VIDEO" && PART_NOTE[exam][group] && (
          <p className="mt-2 text-[12px] text-slate-500">
            {PART_NOTE[exam][group]}
          </p>
        )}
        {exam === "VIDEO" && group !== "ALL" && (
          <p className="mt-2 text-[12px] text-slate-500">
            {lessons.find((p) => groupOf(p) === group)?.description}
          </p>
        )}
        <ul className="mt-3 grid max-h-64 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {shownLessons.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => pick(p.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-[13px] transition-colors",
                  p.id === passageId
                    ? "border-indigo-500/60 bg-indigo-500/[0.08] font-semibold text-slate-900"
                    : "border-slate-200 text-slate-700 hover:bg-slate-500/[0.05]",
                )}
              >
                <span className="shrink-0 rounded bg-slate-500/10 px-1.5 text-[11px] font-bold text-slate-600">
                  {groupOf(p)}
                </span>
                <span
                  className="min-w-0 flex-1 truncate"
                  title={String(p.title)}
                >
                  {shortLessonTitle(String(p.title))}
                </span>
                <span className="shrink-0 tabular-nums text-[11px] text-slate-400">
                  {p.sentences ?? 0} câu
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {!ITEMS.length && (
        <p className="text-sm text-slate-500 mb-4">
          {isLoading || !list.length
            ? "Đang tải bài nghe…"
            : "Bài nghe chưa có câu nào."}
        </p>
      )}

      <Stagger
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6"
        step={70}
      >
        <StatCard
          label="Tiến độ"
          value={`${index + 1}/${ITEMS.length}`}
          icon={<Headphones />}
          tone="indigo"
        />
        <StatCard
          label="Độ chính xác TB"
          value={
            results.length
              ? Math.round(results.reduce((a, b) => a + b, 0) / results.length)
              : 0
          }
          suffix="%"
          icon={<Check />}
          tone="emerald"
        />
        <StatCard
          label="Lượt nghe câu này"
          value={plays}
          icon={<Volume2 />}
          tone="amber"
          hint="Thi thật chỉ nghe 1 lần"
        />
      </Stagger>

      <div className="max-w-3xl mx-auto space-y-4">
        <ProgressBar
          value={(index / Math.max(1, ITEMS.length)) * 100}
          size="sm"
        />
        {passage?.youtubeId && (
          <div className="relative mx-auto max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-black">
            {/* player nằm ngoài Card (Card đổi key mỗi câu) — do YouTube IFrame API tạo trong div này; chỉ phát qua nút Nghe câu */}
            <div
              ref={yt.mountRef}
              className="pointer-events-none aspect-video w-full [&>iframe]:h-full [&>iframe]:w-full"
            />
            {/* nhiều video in sẵn phụ đề trên hình → che mặc định để luyện nghe thật, bấm để xem */}
            <button
              type="button"
              onClick={() => setShowVideo((v) => !v)}
              className={cn(
                "absolute inset-0 flex items-center justify-center text-xs font-semibold",
                showVideo
                  ? "items-start justify-end p-2"
                  : "bg-slate-900 text-slate-200",
              )}
            >
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5",
                  showVideo ? "bg-black/60 text-white" : "bg-white/10",
                )}
              >
                {showVideo ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                {showVideo
                  ? "Ẩn hình"
                  : "Hình video đang ẩn (có thể lộ phụ đề) — bấm để xem"}
              </span>
            </button>
            {yt.failed && (
              <p className="bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Video không phát được ở đây (bị gỡ hoặc chặn nhúng) — chuyển
                sang giọng đọc máy.
              </p>
            )}
          </div>
        )}
        <Card key={item.id}>
          <CardHeader
            title={`Câu ${index + 1}`}
            subtitle={`Chủ đề ${item.topic} · ${target.length} từ`}
            action={
              <Badge
                tone={
                  item.level === "Dễ"
                    ? "emerald"
                    : item.level === "Vừa"
                      ? "amber"
                      : "violet"
                }
              >
                {item.level}
              </Badge>
            }
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <button
              type="button"
              onClick={playing ? stop : speak}
              aria-label={playing ? "Dừng" : plays ? "Nghe lại" : "Nghe câu"}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              {playing ? (
                <Square className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              )}
            </button>
            <div className="min-w-0 flex-1 basis-[11rem]">
              <p className="text-sm font-semibold text-slate-900">
                {playing ? "Đang phát…" : plays ? "Nghe lại" : "Nghe câu"}
              </p>
              <p className="text-xs text-slate-500">
                {plays ? `Đã nghe ${plays} lần` : "Chưa nghe lần nào"} ·{" "}
                {ytClip
                  ? yt.ready
                    ? "đoạn video YouTube"
                    : "đang tải video…"
                  : clip
                    ? item.audioUrl
                      ? "audio gốc của câu"
                      : "audio gốc của bài"
                    : "giọng đọc máy"}{" "}
                · Ctrl + Space để
                nghe lại
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Tốc độ đọc"
              className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
            >
              {[0.5, 0.75, 1, 1.25].map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={rate === r}
                  onClick={() => setRate(r)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors",
                    rate === r
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  {r}×
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={loop}
              onClick={() => {
                if (loop) window.clearTimeout(loopTimer.current);
                setLoop((v) => !v);
              }}
              title="Tự phát lại câu sau mỗi lần nghe xong, tới khi bấm dừng"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                loop
                  ? "border-indigo-500 bg-indigo-500/10 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:text-slate-900",
              )}
            >
              <Repeat className="h-3.5 w-3.5" /> Lặp câu
            </button>
          </div>

          {/* Gợi ý chữ cái đầu */}
          {!checked && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!hint) setHintsUsed((n) => n + 1);
                  setHint((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline"
              >
                <Lightbulb className="h-3.5 w-3.5" />{" "}
                {hint ? "Ẩn gợi ý" : "Gợi ý chữ cái đầu"}
              </button>
              {hint && (
                <span className="rounded-lg bg-amber-500/10 px-3 py-1.5 font-mono text-[13px] tracking-wide text-slate-800">
                  {hintOf(item.text)}
                </span>
              )}
            </div>
          )}

          <div className="mt-4">
            <Textarea
              label="Bạn nghe được gì?"
              placeholder="Gõ lại câu vừa nghe…"
              hint="Ctrl + Enter để kiểm tra"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setAttempt(null);
              }}
              onKeyDown={(e) => {
                if (!e.ctrlKey && !e.metaKey) return;
                if (e.key === " ") {
                  e.preventDefault();
                  speak();
                } else if (e.key === "Enter" && !checked) {
                  e.preventDefault();
                  check();
                }
              }}
              disabled={checked}
              className={cn(
                checked &&
                  (accuracy === 100
                    ? "border-emerald-500"
                    : "border-amber-400"),
              )}
            />
          </div>

          {attempt && !checked && (
            <div className="mt-4 space-y-2 rounded-xl border border-rose-300/70 bg-rose-500/[0.06] p-4 animate-fade-up">
              <p className="text-sm font-bold text-rose-700">
                Chưa đúng{attempt.tries > 1 ? ` (lần ${attempt.tries})` : ""} —{" "}
                {[
                  attempt.wrong.filter(Boolean).length &&
                    `${attempt.wrong.filter(Boolean).length} từ gõ sai`,
                  attempt.missing > 0 && `còn thiếu ${attempt.missing} từ`,
                ]
                  .filter(Boolean)
                  .join(", ") || "thứ tự từ chưa khớp"}
              </p>
              <div className="flex flex-wrap gap-1 text-base leading-relaxed">
                {input
                  .trim()
                  .split(/\s+/)
                  .filter((w) => normalize(w).length)
                  .map((w, i) => (
                    <span
                      key={i}
                      className={cn(
                        "rounded px-1 font-medium",
                        attempt.wrong[i]
                          ? "bg-rose-500/15 text-rose-600 line-through decoration-rose-400"
                          : "text-slate-800",
                      )}
                    >
                      {w}
                    </span>
                  ))}
              </div>
              <p className="text-xs text-slate-500">
                Nghe lại rồi sửa trong ô trên và bấm Kiểm tra. Nản quá thì bấm{" "}
                <b>Giải</b> để xem đáp án.
              </p>
            </div>
          )}

          {checked && (
            <div className="mt-4 space-y-3 animate-fade-up">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900">
                  Kết quả so khớp{" "}
                  <span className="font-normal text-slate-500">
                    · từ tô đỏ là chỗ nghe sót hoặc sai
                  </span>
                </p>
                <Badge
                  tone={
                    accuracy >= 80
                      ? "emerald"
                      : accuracy >= 50
                        ? "amber"
                        : "violet"
                  }
                  solid
                  size="md"
                >
                  {accuracy}% chính xác
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-4 text-base leading-relaxed">
                {diff.map((d, i) => (
                  <span
                    key={i}
                    className={cn(
                      "rounded px-1 font-medium",
                      d.ok
                        ? "text-slate-800"
                        : "bg-rose-500/15 text-rose-600 underline decoration-rose-400 underline-offset-4",
                    )}
                  >
                    {d.word}
                  </span>
                ))}
              </div>
              {missed.length > 0 && (
                <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
                  Sót:{" "}
                  {(Object.keys(MISS_LABEL) as MissKind[])
                    .map((k) => ({
                      k,
                      n: missed.filter((x) => x.kind === k).length,
                    }))
                    .filter((x) => x.n)
                    .map((x) => (
                      <span
                        key={x.k}
                        className="rounded-full bg-rose-500/10 px-2 py-0.5 font-semibold text-rose-700"
                      >
                        {MISS_LABEL[x.k].label} · {x.n}
                      </span>
                    ))}
                </p>
              )}
              {item.textVi && (
                <>
                  <button
                    onClick={() => setShowVi((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    {showVi ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}{" "}
                    {showVi ? "Ẩn nghĩa" : "Xem nghĩa tiếng Việt"}
                  </button>
                  {showVi && (
                    <p className="text-sm text-slate-600 italic animate-fade-in">
                      "{item.textVi}"
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-200">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="w-4 h-4" />}
                onClick={() => {
                  setInput("");
                  setChecked(false);
                  setAttempt(null);
                }}
              >
                Nhập lại
              </Button>
              {attempt && !checked && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Eye className="w-4 h-4" />}
                  onClick={reveal}
                >
                  Giải
                </Button>
              )}
            </div>
            {checked ? (
              <Button
                variant={index + 1 < ITEMS.length ? "primary" : "success"}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={next}
              >
                {index + 1 < ITEMS.length ? "Câu tiếp theo" : "Xem tổng kết"}
              </Button>
            ) : (
              <Button leftIcon={<Check className="w-4 h-4" />} onClick={check}>
                {attempt ? "Kiểm tra lại" : "Kiểm tra"}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
