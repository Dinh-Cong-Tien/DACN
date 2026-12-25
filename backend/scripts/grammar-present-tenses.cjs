/**
 * Bổ sung nội dung các thì hiện tại (bảng công thức, đủ công dụng, dấu hiệu, quy tắc chia, động từ trạng thái, bảng tổng hợp).
 * Chạy: node scripts/grammar-present-tenses.cjs [--apply]  (mặc định chỉ in thay đổi; --apply ghi DB, sao lưu trước vào backups/grammar/)
 */
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const USES_SIMPLE = `Hiện tại đơn có các công dụng sau:
| Công dụng | Ví dụ |
|---|---|
| Thói quen, hành động lặp lại | The manager reviews expense reports every Friday. |
| Sự thật hiển nhiên, chân lý | Water boils at 100°C. |
| Trạng thái lâu dài, sự việc cố định | Our head office is in Singapore. |
| Lịch trình, thời gian biểu cố định (tàu xe, sự kiện) — kể cả trong tương lai | The train leaves at 8 a.m. tomorrow. |
| Nói về tương lai sau when, before, after, as soon as, until, once, if, unless | Please call me as soon as the shipment arrives. |
| Động từ trạng thái (know, believe, own, need, prefer…) | This laptop belongs to the marketing team. |
| Hướng dẫn, chỉ dẫn từng bước | You press the green button and wait for the light. |
| Tiêu đề báo, tóm tắt nội dung, bình luận trực tiếp | Local firm wins national award. |`;

const USES_CONT = `Hiện tại tiếp diễn có các công dụng sau:
| Công dụng | Ví dụ |
|---|---|
| Hành động đang xảy ra tại lúc nói | The IT team is updating the server right now. |
| Hành động đang diễn ra quanh hiện tại (không nhất thiết đúng lúc nói) | I am reading a book about leadership this week. |
| Tình huống tạm thời (khác với thói quen / trạng thái lâu dài) | He usually works in Hanoi, but he is working in Da Nang this month. |
| Kế hoạch tương lai đã sắp xếp chắc chắn (thường có thời gian cụ thể) | We are meeting the new client at 3 p.m. tomorrow. |
| Xu hướng, sự thay đổi đang diễn ra | More customers are choosing online payment these days. |
| Phàn nàn về thói quen gây khó chịu (đi với always / constantly) | He is always leaving the door open. |`;

const USES_PERFECT = `Hiện tại hoàn thành có các công dụng sau:
| Công dụng | Ví dụ |
|---|---|
| Hành động đã xảy ra, không nói rõ thời điểm, kết quả còn ở hiện tại | The client has already signed the contract. |
| Hành động bắt đầu trong quá khứ, kéo dài đến hiện tại (since / for) | Ms. Park has worked for the firm since 2018. |
| Trải nghiệm tính đến nay (ever, never, … times) | I have visited Japan three times. |
| Hành động vừa mới xảy ra (just, recently, lately) | The shipment has just arrived. |
| Số lượng tích luỹ đến nay (so far, up to now) | We have received 200 applications so far. |
| Khoảng thời gian chưa kết thúc (today, this week, this year) | Sales have increased this quarter. |
| Sau "It is the first/second time…" và sau so sánh nhất | This is the best report I have ever read. |`;

const USES_PERF_CONT = `Hiện tại hoàn thành tiếp diễn có các công dụng sau:
| Công dụng | Ví dụ |
|---|---|
| Hành động bắt đầu trong quá khứ, vẫn đang tiếp diễn — nhấn mạnh thời lượng | The engineers have been testing the system since Monday. |
| Hành động vừa dừng nhưng còn để lại dấu vết ở hiện tại | I'm tired because I have been running. |
| Hành động lặp lại liên tục trong thời gian gần đây | She has been calling the supplier all week. |
| Hỏi / nói về khoảng thời gian kéo dài (How long…?) | How long have you been waiting for the shipment? |`;

const OVERVIEW = {
  summary: 'So sánh Hiện tại đơn và Hiện tại tiếp diễn: công thức, đầy đủ công dụng, dấu hiệu nhận biết, quy tắc chia động từ, động từ trạng thái và bẫy Part 5 — kèm bảng tổng hợp 4 thì hiện tại.',
  rules: [
    {
      title: 'Bảng công thức',
      detailMd: `| Thể | Hiện tại đơn | Hiện tại tiếp diễn |
|---|---|---|
| Khẳng định | \`S + V(s/es)\` · với to be: \`S + am/is/are + N/Adj\` | \`S + am/is/are + V-ing\` |
| Phủ định | \`S + do/does + not + V\` · \`S + am/is/are + not\` | \`S + am/is/are + not + V-ing\` |
| Nghi vấn | \`Do/Does + S + V?\` · \`Am/Is/Are + S …?\` | \`Am/Is/Are + S + V-ing?\` |
| Câu hỏi Wh- | \`Wh- + do/does + S + V?\` | \`Wh- + am/is/are + S + V-ing?\` |
Chủ ngữ ngôi thứ ba số ít (he, she, it, danh từ số ít) → động từ thêm **-s/-es**; dùng **does** thì động từ trở về nguyên mẫu.`,
      example: 'She works in Hanoi, but this month she is working in Da Nang.',
      commonErrors: ["Dùng does rồi vẫn chia động từ: 'Does she works…?'", "Thiếu to be ở thì tiếp diễn: 'The team updating…'"],
    },
    { title: 'Công dụng của Hiện tại đơn', detailMd: USES_SIMPLE, example: '', commonErrors: ["Dùng will sau when / as soon as: 'when the shipment will arrive'", "Quên -s với chủ ngữ số ít: 'The company offer…'"] },
    { title: 'Công dụng của Hiện tại tiếp diễn', detailMd: USES_CONT, example: '', commonErrors: ["Dùng tiếp diễn với động từ trạng thái: 'I am knowing', 'is belonging'"] },
    {
      title: 'Dấu hiệu nhận biết',
      detailMd: `| Hiện tại đơn | Hiện tại tiếp diễn |
|---|---|
| always, usually, often, sometimes, rarely, seldom, never | now, right now, at the moment, at present, currently |
| every day / week / month, once / twice a week, on Mondays | today, this week / month / year, these days, nowadays (khi nói về thay đổi) |
| generally, normally, as a rule | Look!, Listen!, Be quiet! (đứng đầu câu) |
| Mệnh đề when / if / as soon as nói về tương lai | tomorrow, next week… đi với kế hoạch đã sắp xếp |
Trạng từ tần suất đứng **trước** động từ thường và **sau** to be: She **always** checks her email · She **is always** on time.`,
      example: 'Our technicians usually respond within an hour, but they are currently handling a backlog.',
      commonErrors: ["Đặt trạng từ tần suất sau động từ thường: 'She checks always her email'"],
    },
    {
      title: 'Quy tắc thêm -s/-es và -ing',
      detailMd: `| Động từ tận cùng | Thêm -s/-es (Hiện tại đơn, ngôi 3 số ít) | Thêm -ing (Hiện tại tiếp diễn) |
|---|---|---|
| Thông thường | work → works | work → working |
| -o, -s, -ss, -sh, -ch, -x, -z | go → goes, fix → fixes, watch → watches | go → going, fix → fixing |
| Phụ âm + y | study → studies | study → studying (giữ y) |
| Nguyên âm + y | play → plays | play → playing |
| -e câm | make → makes | make → making (bỏ e) · see → seeing (ee giữ nguyên) |
| -ie | die → dies | die → dying, lie → lying (ie → y) |
| 1 âm tiết: phụ âm + nguyên âm + phụ âm | stop → stops | stop → stopping (gấp đôi phụ âm cuối) |
| 2 âm tiết, trọng âm ở âm cuối | begin → begins | begin → beginning, prefer → preferring |
| Bất quy tắc | have → has | — |`,
      example: 'The new manager plans every meeting carefully and is planning a training day now.',
      commonErrors: ["Viết sai: 'studys', 'makeing', 'stoping'"],
    },
    {
      title: 'Động từ trạng thái (thường không dùng tiếp diễn)',
      detailMd: `- **Nhận thức:** know, believe, understand, realize, remember, forget, mean, suppose
- **Cảm xúc, mong muốn:** like, love, hate, prefer, want, need, wish
- **Sở hữu, bao gồm:** own, belong, possess, include, contain, have (= sở hữu)
- **Giác quan, trạng thái:** seem, appear, cost, weigh, see, hear, smell, taste, look (= trông có vẻ)
Một số động từ đổi nghĩa thành hành động thì **dùng được** tiếp diễn:
| Động từ | Nghĩa trạng thái (Hiện tại đơn) | Nghĩa hành động (Tiếp diễn) |
|---|---|---|
| have | I have two cars. (sở hữu) | We are having lunch. (ăn) |
| think | I think it is a good idea. (cho rằng) | I am thinking about the offer. (cân nhắc) |
| see | I see what you mean. (hiểu) | She is seeing a client at 3 p.m. (gặp) |
| taste | The soup tastes salty. (có vị) | The chef is tasting the soup. (nếm) |`,
      example: 'This laptop belongs to the marketing department.',
      commonErrors: ["Viết 'is belonging', 'am knowing', 'are needing'"],
    },
    {
      title: 'Bảng tổng hợp 4 thì hiện tại',
      detailMd: `| Thì | Công thức | Công dụng chính | Dấu hiệu |
|---|---|---|---|
| Hiện tại đơn | \`S + V(s/es)\` | Thói quen, sự thật, trạng thái lâu dài, lịch trình | always, usually, every day |
| Hiện tại tiếp diễn | \`S + am/is/are + V-ing\` | Đang xảy ra, tạm thời, kế hoạch đã sắp xếp, xu hướng | now, at the moment, currently |
| Hiện tại hoàn thành | \`S + have/has + V3\` | Kết quả ở hiện tại, trải nghiệm, kéo dài đến nay, vừa mới xảy ra | already, yet, just, ever, since, for, so far |
| Hiện tại hoàn thành tiếp diễn | \`S + have/has + been + V-ing\` | Nhấn mạnh quá trình / thời lượng kéo dài đến nay | for, since, all day, how long |
Xem chi tiết từng thì trong các bài Hiện tại hoàn thành và Hiện tại hoàn thành tiếp diễn.`,
      example: 'She works here, she is working on a report now, she has written three reports this week, and she has been working since 8 a.m.',
      commonErrors: [],
    },
    {
      title: 'Bẫy thường gặp trong Part 5',
      detailMd: `- Chủ ngữ thật quyết định chia V hay V-s/es; cụm "of + danh từ" xen giữa không quyết định số: The list of vendors **is** updated every quarter.
- **currently / at the moment / now** → tiếp diễn; **usually / every / always** → hiện tại đơn.
- Sau **when / as soon as / if / until** nói về tương lai → hiện tại đơn, không dùng will.
- Kế hoạch cá nhân đã sắp xếp có giờ cụ thể → tiếp diễn; lịch trình tàu xe / sự kiện chung → hiện tại đơn.`,
      example: 'The company is currently seeking an experienced accountant.',
      commonErrors: ["Chia theo danh từ gần nhất: 'The list of vendors are…'"],
    },
  ],
};

/** Thay "Cách dùng" một dòng bằng bảng đầy đủ (giữ nguyên các quy tắc khác) */
const USES = {
  'present-simple': USES_SIMPLE,
  'thi-hien-tai-tiep-dien-present-continuous': USES_CONT,
  'thi-hien-tai-hoan-thanh-present-perfect': USES_PERFECT,
  'thi-hien-tai-hoan-thanh-tiep-dien-present-perfect-continuous': USES_PERF_CONT,
};

(async () => {
  const apply = process.argv.includes('--apply');
  const slugs = ['thi-hien-tai-don', ...Object.keys(USES)];
  const rows = await p.grammarTopic.findMany({ where: { slug: { in: slugs }, deletedAt: null }, select: { id: true, slug: true, summary: true, rules: true } });
  if (rows.length !== slugs.length) throw new Error(`Thiếu chủ điểm: có ${rows.length}/${slugs.length}`);
  const updates = rows.map((r) => {
    if (r.slug === 'thi-hien-tai-don') return { id: r.id, slug: r.slug, data: { summary: OVERVIEW.summary, rules: OVERVIEW.rules } };
    const rules = r.rules.map((x) => (x.title === 'Cách dùng' ? { ...x, detailMd: USES[r.slug] } : x));
    if (!r.rules.some((x) => x.title === 'Cách dùng')) throw new Error(`${r.slug}: không có quy tắc "Cách dùng"`);
    return { id: r.id, slug: r.slug, data: { rules } };
  });
  for (const u of updates) console.log(u.slug, '→', u.data.rules.length, 'quy tắc');
  if (!apply) return console.log('(dry run — thêm --apply để ghi)');
  const dir = path.join(__dirname, '..', 'backups', 'grammar');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `present-tenses-before-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(rows, null, 2));
  console.log('Đã sao lưu:', file);
  await p.$transaction(updates.map((u) => p.grammarTopic.update({ where: { id: u.id }, data: u.data })));
  console.log('Đã cập nhật', updates.length, 'chủ điểm');
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => p.$disconnect());
