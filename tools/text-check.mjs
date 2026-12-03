// Сверка текста слайдов с исходниками: check/text.md (вызывается из deck.mjs build).
// Блок текста слайда ищется в исходниках после нормализации (регистр, ё/е, кавычки, тире, пробелы, знаки препинания).
// Числа сверяет number-check; здесь — формулировки. Допуск к final — по режиму верности meta.fidelity.text.
import fs from 'node:fs';
import path from 'node:path';
import { readSources } from './number-check.mjs';

export const textMode = (meta) => meta?.fidelity?.text || null;

// Буквы и цифры через один пробел; числа без разрядных пробелов
export const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .replace(/(\d) (?=\d{3}\b)/g, '$1')
  .trim();
const words = (s) => norm(s).split(' ').filter((w) => /\p{L}/u.test(w) && w.length > 2);

const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const FILE = (dir) => path.join(dir, 'check/text.md');
const keyOf = (n, t) => n + '|' + cell(t);
const PREFIX = { strict: ['ответ', 'служебное', 'типографика'], careful: ['ответ', 'служебное', 'типографика', 'сокращение'], free: null };

function readReasons(dir) {
  const map = new Map();
  if (fs.existsSync(FILE(dir))) for (const l of fs.readFileSync(FILE(dir), 'utf8').split('\n')) {
    const m = /^\|\s*(\d+)\s*\|([^|]*)\|[^|]*\|([^|]*)\|\s*$/.exec(l);
    if (m) map.set(keyOf(m[1], m[2]), m[3].trim());
  }
  return map;
}

export function judgeText(reason, mode) {
  const r = (reason || '').trim();
  if (!r || r === '?') return 'нет обоснования';
  const allowed = PREFIX[mode] || PREFIX.careful;
  const m = /^([а-яё]+)\s*:\s*(.{6,})/i.exec(r);
  if (!m || !allowed.includes(m[1].toLowerCase())) return `начните с ${allowed.map((p) => `«${p}: …»`).join(', ')}`;
  return null;
}

// slides — результат collectNumbers (тексты блоков по слайдам)
export function writeText(dir, slides, meta) {
  const text = readSources(dir);
  if (!text) { fs.rmSync(FILE(dir), { force: true }); return { skipped: true, summary: '  Текст: исходников нет, сверка не выполнена' }; }
  const mode = textMode(meta);
  const src = ' ' + norm(text) + ' ', srcWords = new Set(words(text));
  const reasons = readReasons(dir), rows = new Map();
  let found = 0;
  slides.forEach((s, i) => {
    for (const t of s.texts) {
      const n = norm(t);
      if ((n.match(/\p{L}/gu) || []).length < 3) continue; // числа и подписи вида «1 кв.» — у number-check
      if (src.includes(' ' + n + ' ')) { found++; continue; }
      const w = words(t);
      const share = w.length ? w.filter((x) => srcWords.has(x)).length / w.length : 0;
      if (w.length && w.length <= 3 && share === 1 && n.split(' ').length <= 4) { found++; continue; } // подпись из слов исходника: «План продаж»
      const k = keyOf(i + 1, t);
      if (!rows.has(k)) rows.set(k, { n: i + 1, t: cell(t), share, reason: reasons.get(k) || '?' });
    }
  });
  const list = [...rows.values()].map((r) => ({ ...r, bad: mode === 'free' ? null : judgeText(r.reason, mode) }));
  const open = list.filter((r) => r.bad);
  const MODE = { strict: 'строго — дословно, правится только типографика', careful: 'бережно — можно сокращать без смены смысла', free: 'свободно — сверка для сведения' };
  fs.mkdirSync(path.join(dir, 'check'), { recursive: true });
  fs.writeFileSync(FILE(dir), `# Сверка текста

Режим текста: ${mode ? MODE[mode] : 'не записан — `node tools/deck.mjs fidelity <папка> …`'}. Совпало с исходником: ${found}, нет дословно: ${list.length}, без обоснования: ${open.length}.

Блоки текста слайдов, которых нет в исходниках дословно (после нормализации регистра, ё, кавычек, тире и пробелов); короткие подписи до трёх слов, все слова которых есть в исходниках, считаются совпавшими. «Слова» — доля слов блока, найденных в исходниках: низкая доля — пересказ или текст не из исходника. Исправить в \`deck.jsx\` или заполнить «Обоснование»: \`типографика: …\` (неразрывные пробелы, кавычки, тире — если нормализация не сняла), \`служебное: …\` (надзаголовок, футер, подписи осей и легенды, месяцы шкалы, подписи схем и моделей), \`ответ: …\` (так решил пользователь)${mode === 'careful' ? ', `сокращение: …` (что убрано, смысл тот же)' : ''}.

| Слайд | Текст | Слова | Обоснование |
|---|---|---|---|
${list.map((r) => `| ${r.n} | ${r.t} | ${Math.round(r.share * 100)}% | ${cell(r.reason)} |`).join('\n')}
${open.some((r) => r.reason !== '?') ? '\nНе принято:\n' + open.filter((r) => r.reason !== '?').map((r) => `- слайд ${r.n}, «${r.t.slice(0, 50)}»: ${r.bad}`).join('\n') + '\n' : ''}`);
  return {
    mode, found, differ: list.length,
    problems: open.map((r) => `слайд ${r.n}: «${r.t.slice(0, 60)}» — ${r.bad}`),
    summary: `  Текст${mode ? ` (${mode === 'strict' ? 'строго' : mode === 'careful' ? 'бережно' : 'свободно'})` : ''}: совпало ${found}, нет дословно ${list.length}${open.length ? `, без обоснования ${open.length} → заполните check/text.md` : ''}${mode ? '' : '; режим верности не записан'}`,
  };
}

// Что мешает финалу и PPTX: колоды, собранные до сверки текста, и колоды без исходников не проверяются
export function textProblems(meta) {
  if (!meta.text || meta.text.skipped) return [];
  if (!meta.fidelity) return ['не записан режим верности исходнику: node tools/deck.mjs fidelity <папка> <строго|бережно|свободно>'];
  const p = meta.text.problems || [];
  return p.length ? [...p.slice(0, 10), ...(p.length > 10 ? [`и ещё блоков: ${p.length - 10}`] : []), 'исправьте текст или заполните check/text.md и выполните build'] : [];
}
