/**
 * Bổ sung quy tắc + ví dụ cho chủ điểm ngữ pháp chỉ có 1 mục "Tổng quan" (không ví dụ) — nội dung ở data/grammar-rules-*.ts.
 * Chỉ ghi đè chủ điểm CHƯA có ví dụ nào (không đụng chủ điểm đã soạn tay); chạy lại nhiều lần không đổi thêm:
 *   npx tsx prisma/seed/grammar-rules.ts
 */
import type { Prisma } from '@prisma/client';
import { prisma } from './lib';
import { GRAMMAR_RULES_A } from './data/grammar-rules-a';
import { GRAMMAR_RULES_B } from './data/grammar-rules-b';

type StoredRule = { title?: string; example?: string | null; detailMd?: string; commonErrors?: string[] };

export async function applyGrammarRules(): Promise<string[]> {
  const all = { ...GRAMMAR_RULES_A, ...GRAMMAR_RULES_B };
  const topics = await prisma.grammarTopic.findMany({ where: { slug: { in: Object.keys(all) }, deletedAt: null }, select: { id: true, slug: true, rules: true } });
  const log: string[] = [];
  for (const t of topics) {
    const cur = (Array.isArray(t.rules) ? t.rules : []) as StoredRule[];
    if (cur.some((r) => r.example?.trim())) continue;
    await prisma.grammarTopic.update({ where: { id: t.id }, data: { rules: all[t.slug] as unknown as Prisma.InputJsonValue } });
    log.push(`${t.slug}: ${all[t.slug].length} quy tắc`);
  }
  return log;
}

if (require.main === module)
  applyGrammarRules()
    .then((r) => console.log(r.length ? `Đã bổ sung ${r.length} chủ điểm\n${r.join('\n')}` : 'Các chủ điểm đã có ví dụ'))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
