/**
 * Chuẩn hoá nhóm "Thì động từ" theo bảng 12 thì (nội dung do chủ dự án cung cấp):
 * - Gộp category 'Thì' → 'Thì động từ', sắp lại thứ tự 12 thì, thêm bài "Tổng quan 12 thì" dạng bảng.
 * - Mỗi thì: thay 3 mục Cấu trúc / Cách dùng / Dấu hiệu nhận biết bằng bảng Công thức + Công dụng + Dấu hiệu (giữ lỗi hay gặp + các mục khác).
 * - Chuẩn hoá tên bài (viết hoa đầu câu, bỏ "vs"), tóm tắt tiếng Anh → tiếng Việt.
 * Backup: backups/grammar/12-tenses-before-<ts>.json. Chạy: node scripts/grammar-12-tenses.cjs [--dry]
 */
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
const DRY = process.argv.includes('--dry');
const CAT = 'Thì động từ';

const T = (name, en, f, uses, signs, ex) => ({ name, en, f, uses, signs, ex });
const TENSES = {
  'present-simple': T('Hiện tại đơn', 'Present Simple', ['S + V(s/es) · to be: S + am/is/are', 'S + do/does + not + V', 'Do/Does + S + V?'], ['Thói quen, hành động lặp đi lặp lại ở hiện tại.', 'Chân lý, sự thật hiển nhiên.', 'Sở thích, khả năng, tình trạng cố định.', 'Lịch trình, thời gian biểu cố định (tàu xe, máy bay, giờ học…).', 'Dùng trong mệnh đề điều kiện loại 1.'], 'always, usually, often, sometimes, seldom, rarely, never, every (day/week/month…), once/twice a week…', ['She drinks coffee every morning.', 'The Sun rises in the East.', 'The train leaves at 8 AM.']),
  'thi-hien-tai-tiep-dien-present-continuous': T('Hiện tại tiếp diễn', 'Present Continuous', ['S + am/is/are + V-ing', 'S + am/is/are + not + V-ing', 'Am/Is/Are + S + V-ing?'], ['Hành động đang diễn ra ngay tại thời điểm nói.', 'Hành động đang diễn ra xung quanh thời điểm nói (tạm thời, không nhất thiết ngay lúc nói).', 'Kế hoạch, dự định chắc chắn trong tương lai gần (đã sắp xếp).', 'Hành động lặp đi lặp lại gây khó chịu (dùng với always, constantly).', 'Sự thay đổi, phát triển dần dần.'], 'now, right now, at the moment, at present, Look!, Listen!, Keep silent!…', ['I am studying English right now.', 'He is always losing his keys.', 'We are flying to Hanoi tomorrow.']),
  'thi-hien-tai-hoan-thanh-present-perfect': T('Hiện tại hoàn thành', 'Present Perfect', ['S + have/has + V3/ed', 'S + have/has + not + V3/ed', 'Have/Has + S + V3/ed?'], ['Hành động xảy ra trong quá khứ và còn kéo dài đến hiện tại.', 'Hành động vừa mới xảy ra.', 'Hành động xảy ra trong quá khứ nhưng kết quả còn lưu lại ở hiện tại.', 'Kinh nghiệm, trải nghiệm (không rõ thời điểm cụ thể).', 'Hành động lặp đi lặp lại nhiều lần từ quá khứ đến hiện tại.'], 'since, for, already, yet, just, ever, never, recently, lately, so far, up to now, before…', ['I have lived here for 5 years.', 'She has just finished her homework.', 'Have you ever visited Paris?']),
  'thi-hien-tai-hoan-thanh-tiep-dien-present-perfect-continuous': T('Hiện tại hoàn thành tiếp diễn', 'Present Perfect Continuous', ['S + have/has + been + V-ing', 'S + have/has + not + been + V-ing', 'Have/Has + S + been + V-ing?'], ['Nhấn mạnh tính liên tục, quá trình của hành động bắt đầu trong quá khứ, kéo dài liên tục đến hiện tại và có thể tiếp tục ở tương lai.', 'Hành động vừa mới kết thúc nhưng để lại dấu hiệu/hệ quả rõ rệt ở hiện tại (người ướt mồ hôi, mắt đỏ…).'], 'all day, all week, for + khoảng thời gian, since + mốc thời gian, how long…', ['It has been raining all morning.', 'She is tired because she has been working nonstop.']),
  'thi-qua-khu-don-past-simple': T('Quá khứ đơn', 'Past Simple', ['S + V2/ed · to be: S + was/were', 'S + did + not + V', 'Did + S + V?'], ['Hành động đã xảy ra và chấm dứt hoàn toàn trong quá khứ (biết rõ thời điểm).', 'Thói quen trong quá khứ (nay không còn).', 'Chuỗi hành động xảy ra liên tiếp trong quá khứ.', 'Dùng trong câu điều kiện loại 2, câu ước ở hiện tại (wish).'], 'yesterday, ago, last (week/month/year…), in + năm quá khứ (in 1990), when I was young…', ['I went to the cinema yesterday.', 'He opened the door, walked in, and sat down.']),
  'thi-qua-khu-tiep-dien-past-continuous': T('Quá khứ tiếp diễn', 'Past Continuous', ['S + was/were + V-ing', 'S + was/were + not + V-ing', 'Was/Were + S + V-ing?'], ['Hành động đang diễn ra tại một thời điểm cụ thể trong quá khứ.', 'Hành động đang diễn ra thì có hành động khác xen vào (hành động xen vào dùng quá khứ đơn).', 'Hai hay nhiều hành động diễn ra song song cùng lúc trong quá khứ.', 'Hành động lặp đi lặp lại trong quá khứ gây khó chịu (với always).'], 'at + giờ + thời gian quá khứ (at 8 PM yesterday), at that time, when, while, as…', ['At 9 PM last night, I was watching TV.', 'While I was cooking, the phone rang.']),
  'thi-qua-khu-hoan-thanh-past-perfect': T('Quá khứ hoàn thành', 'Past Perfect', ['S + had + V3/ed', 'S + had + not + V3/ed', 'Had + S + V3/ed?'], ['Hành động xảy ra trước một hành động khác trong quá khứ (hành động trước dùng quá khứ hoàn thành, hành động sau dùng quá khứ đơn).', 'Hành động xảy ra và hoàn tất trước một thời điểm cụ thể trong quá khứ.', 'Dùng trong câu điều kiện loại 3 và câu ước cho quá khứ (wish).'], 'before, after, by the time, prior to, by + mốc thời gian quá khứ, when…', ['When I arrived, the bus had left.', 'By 2020, he had graduated from college.']),
  'thi-qua-khu-hoan-thanh-tiep-dien-past-perfect-continuous': T('Quá khứ hoàn thành tiếp diễn', 'Past Perfect Continuous', ['S + had + been + V-ing', 'S + had + not + been + V-ing', 'Had + S + been + V-ing?'], ['Nhấn mạnh quá trình, tính liên tục của hành động xảy ra trước và kéo dài cho đến khi một hành động khác trong quá khứ xảy ra.', 'Nguyên nhân dẫn đến một kết quả/tình trạng trong quá khứ.'], 'until then, by the time, prior to that time, for + khoảng thời gian + before…', ['They had been talking for an hour before she finally arrived.', 'His eyes were red because he had been crying.']),
  'thi-tuong-lai-don-future-simple': T('Tương lai đơn', 'Future Simple', ['S + will + V', "S + will + not (won't) + V", 'Will + S + V?'], ['Quyết định tức thời ngay tại thời điểm nói (chưa lên kế hoạch từ trước).', 'Dự đoán không có căn cứ (dựa trên cảm tính, quan điểm cá nhân).', 'Lời hứa, lời mời, yêu cầu, đề nghị hoặc lời cảnh báo.', 'Dùng trong mệnh đề chính của câu điều kiện loại 1.'], 'tomorrow, next (week/month/year…), in + khoảng thời gian (in 2 days), think, believe, hope, probably, perhaps…', ['I will help you carry that bag.', 'I think it will rain tonight.']),
  'thi-tuong-lai-tiep-dien-future-continuous': T('Tương lai tiếp diễn', 'Future Continuous', ['S + will + be + V-ing', 'S + will + not + be + V-ing', 'Will + S + be + V-ing?'], ['Hành động sẽ đang diễn ra tại một thời điểm cụ thể trong tương lai.', 'Hành động sẽ đang diễn ra thì có hành động khác xen vào trong tương lai.', 'Hỏi lịch sự về kế hoạch của người khác trong tương lai.'], 'at this time tomorrow, at + giờ + thời gian tương lai (at 8 PM tomorrow), when + S + V (hiện tại)…', ['At this time tomorrow, I will be lying on the beach.', "Don't call him at 7 PM; he will be having dinner."]),
  'thi-tuong-lai-hoan-thanh-future-perfect': T('Tương lai hoàn thành', 'Future Perfect', ['S + will + have + V3/ed', 'S + will + not + have + V3/ed', 'Will + S + have + V3/ed?'], ['Hành động sẽ hoàn thành trước một thời điểm cụ thể trong tương lai.', 'Hành động sẽ hoàn thành trước một hành động khác trong tương lai.'], 'by + mốc thời gian tương lai (by next month), by the end of + thời gian, by the time + S + V (hiện tại)…', ['By next week, I will have finished this project.', 'By the time you wake up, she will have left.']),
  'thi-tuong-lai-hoan-thanh-tiep-dien-future-perfect-continuous': T('Tương lai hoàn thành tiếp diễn', 'Future Perfect Continuous', ['S + will + have + been + V-ing', 'S + will + not + have + been + V-ing', 'Will + S + have + been + V-ing?'], ['Nhấn mạnh khoảng thời gian liên tục của hành động kéo dài đến một thời điểm hoặc một hành động khác trong tương lai (nhấn mạnh tính liên tục hơn là kết quả).'], 'by … for + khoảng thời gian, by the time + S + V (hiện tại) … for + khoảng thời gian', ['By the end of this year, we will have been living here for 10 years.']),
};
const ORDER = Object.keys(TENSES);
const SUMMARY = {
  'present-simple': 'Thói quen, sự thật hiển nhiên, trạng thái cố định và lịch trình; cách chia động từ ngôi thứ ba số ít và các dấu hiệu nhận biết.',
};

const codeCells = (s) => s.split(' · ').map((x) => (x.startsWith('to be: ') ? 'to be: `' + x.slice(7) + '`' : '`' + x + '`')).join(' · ');
const formulaMd = (t) =>
  ['| Thể | Công thức |', '|---|---|', `| Khẳng định (+) | ${codeCells(t.f[0])} |`, `| Phủ định (−) | ${codeCells(t.f[1])} |`, `| Nghi vấn (?) | ${codeCells(t.f[2])} |`].join('\n');
const usesMd = (t) => ['| # | Công dụng |', '|---|---|', ...t.uses.map((u, i) => `| ${i + 1} | ${u} |`)].join('\n');
const signsMd = (t) => t.signs;
const first = (rules, re) => rules.find((r) => re.test(r.title.trim()));

const overview = () => {
  const n = (s) => TENSES[s];
  const cell = (s) => '`' + n(s).f[0].split(' · ')[0] + '`';
  const grid = [
    '| | Đơn | Tiếp diễn | Hoàn thành | Hoàn thành tiếp diễn |',
    '|---|---|---|---|---|',
    `| Hiện tại | ${ORDER.slice(0, 4).map(cell).join(' | ')} |`,
    `| Quá khứ | ${ORDER.slice(4, 8).map(cell).join(' | ')} |`,
    `| Tương lai | ${ORDER.slice(8, 12).map(cell).join(' | ')} |`,
  ].join('\n');
  const group = (from, to) =>
    ['| Thì | Công thức (+) | Dùng khi | Dấu hiệu nhận biết |', '|---|---|---|---|', ...ORDER.slice(from, to).map((s) => `| ${n(s).name} (${n(s).en}) | ${codeCells(n(s).f[0])} | ${n(s).uses[0]} | ${n(s).signs} |`)].join('\n');
  return [
    { title: 'Bảng 12 thì theo công thức', detailMd: `Mỗi thì = **mốc thời gian** (hiện tại / quá khứ / tương lai) × **kiểu** (đơn / tiếp diễn / hoàn thành / hoàn thành tiếp diễn).\n${grid}\n- **Tiếp diễn** luôn có \`be + V-ing\`; **hoàn thành** luôn có \`have + V3/ed\`; **hoàn thành tiếp diễn** = \`have + been + V-ing\`.\n- Đổi mốc thời gian chỉ đổi trợ động từ: am/is/are → was/were → will be; have/has → had → will have.`, example: '', commonErrors: [] },
    { title: 'Nhóm hiện tại', detailMd: group(0, 4), example: 'She works here, she is working on a report now, she has written three reports this week, and she has been working since 8 a.m.', commonErrors: [] },
    { title: 'Nhóm quá khứ', detailMd: group(4, 8), example: 'When I arrived, they were having dinner; they had cooked for hours, and they had been waiting for me since six.', commonErrors: [] },
    { title: 'Nhóm tương lai', detailMd: group(8, 12), example: 'By next June, I will have finished the course and will have been studying English for three years.', commonErrors: [] },
  ];
};

// Tên bài: viết hoa đầu câu, giữ tên tiếng Anh trong ngoặc
const RENAME = {
  'thi-hien-tai-don': ['So sánh hiện tại đơn và hiện tại tiếp diễn', 'So sánh hiện tại đơn và hiện tại tiếp diễn: công thức, công dụng, dấu hiệu nhận biết, quy tắc chia động từ, động từ trạng thái và bẫy Part 5, kèm bảng tổng hợp 4 thì hiện tại.'],
  'hien-tai-hoan-thanh': ['So sánh hiện tại hoàn thành và quá khứ đơn', 'Hiện tại hoàn thành nói về kết quả còn liên quan tới hiện tại; quá khứ đơn nói về hành động đã kết thúc tại thời điểm xác định trong quá khứ.'],
  'su-phoi-hop-thi-trong-tieng-anh-sequence-of-tenses': ['Sự phối hợp thì (Sequence of Tenses)'],
  'cau-truc-cau-so-sanh-comparison': ['Câu so sánh (Comparison)'],
  'cau-truc-cau-dieu-kien-conditionals': ['Câu điều kiện (Conditionals)'],
  'cau-truc-cau-bi-dong-passive-voice': ['Câu bị động (Passive Voice)'],
  'cau-truc-cau-gian-tiep-reported-speech': ['Câu gián tiếp (Reported Speech)'],
  'cau-truc-cau-uoc-wish': ['Câu ước (Wish)'],
  'cau-truc-cau-gia-dinh-subjunctive-mood': ['Câu giả định (Subjunctive Mood)'],
  'cau-truc-cau-dao-ngu-inversion': ['Câu đảo ngữ (Inversion)'],
  'cau-truc-menh-lenh-yeu-cau': ['Câu mệnh lệnh và yêu cầu'],
  'cau-truc-cau-hoi-questions': ['Câu hỏi (Questions)'],
  'cau-truc-cau-nguyen-nhan-ket-qua': ['Câu nguyên nhân – kết quả'],
  'cau-truc-cau-muc-dich': ['Câu chỉ mục đích'],
  'cau-truc-cau-nhuong-bo-clause-sentence-of-concession': ['Câu nhượng bộ (Concession)'],
  'cau-truc-cau-song-song-parallel-structure': ['Cấu trúc song song (Parallel Structure)'],
};

(async () => {
  const all = await p.grammarTopic.findMany({ where: { deletedAt: null } });
  const dir = path.join(__dirname, '..', 'backups', 'grammar');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `12-tenses-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  if (!DRY) fs.writeFileSync(file, JSON.stringify(all, null, 1));
  const bySlug = new Map(all.map((t) => [t.slug, t]));
  const ops = [];

  // 1) Tổng quan 12 thì
  const ovSlug = 'tong-quan-12-thi';
  const ovData = { title: 'Tổng quan 12 thì (bảng tổng hợp)', category: CAT, level: 'A2', summary: 'Bảng tổng hợp 12 thì tiếng Anh: công thức, khi nào dùng và dấu hiệu nhận biết, chia theo nhóm hiện tại, quá khứ, tương lai.', rules: overview(), orderIndex: 0, status: 'PUBLISHED' };
  ops.push(bySlug.has(ovSlug) ? p.grammarTopic.update({ where: { slug: ovSlug }, data: ovData }) : p.grammarTopic.create({ data: { slug: ovSlug, ...ovData } }));

  // 2) Từng thì
  ORDER.forEach((slug, i) => {
    const old = bySlug.get(slug);
    if (!old) throw new Error('Thiếu chủ điểm ' + slug);
    const t = TENSES[slug];
    const rules = old.rules;
    const st = first(rules, /^Cấu trúc$/);
    const use = first(rules, /^Cách dùng$/);
    const sg = first(rules, /^Dấu hiệu nhận biết$/);
    const rest = rules.filter((r) => r !== st && r !== use && r !== sg);
    const next = [
      { title: 'Công thức', detailMd: formulaMd(t), example: st?.example ?? '', commonErrors: st?.commonErrors ?? [] },
      { title: 'Công dụng', detailMd: usesMd(t), example: t.ex.join(' · '), commonErrors: use?.commonErrors ?? [] },
      { title: 'Dấu hiệu nhận biết', detailMd: signsMd(t), example: sg?.example ?? '', commonErrors: sg?.commonErrors ?? [] },
      ...rest,
    ];
    ops.push(p.grammarTopic.update({ where: { slug }, data: { title: `Thì ${t.name.toLowerCase()} (${t.en})`, category: CAT, orderIndex: i + 1, rules: next, ...(SUMMARY[slug] ? { summary: SUMMARY[slug] } : {}) } }));
  });

  // 3) So sánh + phối hợp thì: cuối nhóm; tên chuẩn hoá
  [['thi-hien-tai-don', 13], ['hien-tai-hoan-thanh', 14], ['su-phoi-hop-thi-trong-tieng-anh-sequence-of-tenses', 15]].forEach(([s, o]) =>
    ops.push(p.grammarTopic.update({ where: { slug: s }, data: { category: CAT, orderIndex: o } })),
  );
  // bài Từ loại đang chen giữa nhóm thì (order 10) → đầu nhóm Từ loại
  ops.push(p.grammarTopic.update({ where: { slug: 'tu-loai-trong-toeic-parts-of-speech' }, data: { orderIndex: 21 } }));
  // còn sót category 'Thì' (bài đã lưu trữ) → cùng tên nhóm
  ops.push(p.grammarTopic.updateMany({ where: { category: 'Thì' }, data: { category: CAT } }));
  for (const [s, [title, summary]] of Object.entries(RENAME)) if (bySlug.has(s)) ops.push(p.grammarTopic.update({ where: { slug: s }, data: { title, ...(summary ? { summary } : {}) } }));

  if (DRY) {
    console.log('DRY', ops.length, 'ops');
    console.log(overview()[0].detailMd);
    console.log(formulaMd(TENSES['present-simple']));
  } else {
    await p.$transaction(ops);
    console.log('OK', ops.length, 'ops · backup', file);
  }
  await p.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await p.$disconnect();
  process.exit(1);
});
