import type { LocaleDef } from '..';

/** Tiếng Việt — ngôn ngữ nguồn: câu trong code chính là khoá, không cần bảng dịch */
const vi: LocaleDef = { code: 'vi', name: 'Tiếng Việt', short: 'VI', load: async () => ({}) };
export default vi;
