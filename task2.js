#!/usr/bin/env node
'use strict';

// Задание 2 (Средний уровень): опции и флаги с библиотекой commander.
// Подкоманды: generate, convert. Запуск: node task2.js generate --type pdf --output report.pdf --verbose

const fs = require('fs');
const path = require('path');
const { Command } = require('commander');
const pkg = require('./package.json');

const REPORT_TYPES = ['html', 'pdf', 'json', 'csv'];
const CONVERT_FORMATS = ['json', 'csv'];
const GROUP = 'ББМО-01-23';
const STUDENT = 'Бартош Любомила';

const program = new Command();

program
  .name('my-cli')
  .description('CLI-приложение для лабораторной работы №17')
  .version(pkg.version, '-V, --version')
  .option('-v, --verbose', 'подробный вывод');

// ---------- Вспомогательные функции ----------

function fail(message, hint) {
  console.error(`Ошибка: ${message}`);
  if (hint) console.error(hint);
  process.exit(1);
}

function verbose(...lines) {
  if (program.opts().verbose) lines.forEach((l) => console.log(`[VERBOSE] ${l}`));
}

// ---------- Генерация отчёта ----------

function reportData() {
  return {
    title: 'Отчёт лабораторной работы №17',
    group: GROUP,
    student: STUDENT,
    generatedAt: new Date().toISOString(),
  };
}

// Минимальный валидный PDF (только латиница, шрифт Helvetica)
function buildPdf(lines) {
  const esc = (s) => s.replace(/[\\()]/g, '\\$&');
  const content = `BT /F1 14 Tf 50 780 Td 18 TL ${lines.map((l) => `(${esc(l)}) Tj T*`).join(' ')} ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

function renderReport(type) {
  const d = reportData();
  switch (type) {
    case 'html':
      return `<!DOCTYPE html>\n<html lang="ru"><head><meta charset="utf-8"><title>${d.title}</title></head>\n` +
        `<body><h1>${d.title}</h1><p>Группа: ${d.group}</p><p>Студент: ${d.student}</p>` +
        `<p>Создан: ${d.generatedAt}</p></body></html>\n`;
    case 'json':
      return JSON.stringify(d, null, 2) + '\n';
    case 'csv':
      return `title,group,student,generatedAt\n"${d.title}",${d.group},"${d.student}",${d.generatedAt}\n`;
    case 'pdf':
      return buildPdf(['Lab 17 report', `Group: BBMO-01-23`, `Generated: ${d.generatedAt}`]);
    default:
      throw new Error(`Неизвестный тип: ${type}`);
  }
}

program
  .command('generate')
  .description('сгенерировать отчёт')
  .option('-t, --type <type>', 'тип отчёта', 'html')
  .option('-o, --output <path>', 'путь для сохранения')
  .option('-f, --force', 'перезаписать существующий файл')
  .option('--dry-run', 'показать что будет сделано без выполнения')
  .action((options) => {
    const { type, force, dryRun } = options;

    if (!REPORT_TYPES.includes(type)) {
      fail(`недопустимый тип отчёта "${type}".`, `Допустимые значения: ${REPORT_TYPES.join(', ')}`);
    }
    const output = options.output || `./output.${type}`;

    if (dryRun) {
      console.log(`[DRY-RUN] Будет сгенерирован отчёт типа: ${type}`);
      console.log(`[DRY-RUN] Файл будет сохранён в: ${output}`);
      console.log('[DRY-RUN] Действия не выполнены (режим проверки)');
      return;
    }

    verbose('Запуск генерации отчёта...', `Тип отчёта: ${type}`, `Путь сохранения: ${output}`);

    if (fs.existsSync(output) && !force) {
      fail(`файл "${output}" уже существует.`, 'Используйте --force для перезаписи');
    }
    try {
      fs.writeFileSync(output, renderReport(type));
    } catch (e) {
      fail(`не удалось записать файл "${output}": ${e.message}`);
    }
    console.log(`Отчёт успешно сгенерирован: ${output}`);
  });

// ---------- Конвертация файла json <-> csv ----------

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

const csvEscape = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function convertContent(text, from, to) {
  if (from === 'json' && to === 'csv') {
    const data = JSON.parse(text);
    if (!Array.isArray(data) || data.length === 0) throw new Error('JSON должен быть непустым массивом объектов');
    const cols = [...new Set(data.flatMap((o) => Object.keys(o)))];
    return [cols.join(',')].concat(data.map((o) => cols.map((c) => csvEscape(o[c])).join(','))).join('\n') + '\n';
  }
  if (from === 'csv' && to === 'json') {
    const [header, ...rows] = parseCsv(text);
    if (!header) throw new Error('CSV пуст');
    return JSON.stringify(rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? '']))), null, 2) + '\n';
  }
  throw new Error(`Конвертация ${from} -> ${to} не поддерживается`);
}

program
  .command('convert')
  .description('конвертировать файл (json <-> csv)')
  .requiredOption('-i, --input <path>', 'входной файл')
  .requiredOption('-f, --format <format>', `целевой формат (${CONVERT_FORMATS.join(', ')})`)
  .option('-o, --output <path>', 'путь для сохранения')
  .option('--force', 'перезаписать существующий файл')
  .option('--dry-run', 'показать что будет сделано без выполнения')
  .action((options) => {
    const { input, format, force, dryRun } = options;
    if (!CONVERT_FORMATS.includes(format)) {
      fail(`недопустимый формат "${format}".`, `Допустимые значения: ${CONVERT_FORMATS.join(', ')}`);
    }
    if (!fs.existsSync(input)) fail(`входной файл "${input}" не найден`);

    const from = path.extname(input).slice(1).toLowerCase();
    const output = options.output || path.join(path.dirname(input), `${path.basename(input, path.extname(input))}.${format}`);

    if (dryRun) {
      console.log(`[DRY-RUN] Будет выполнена конвертация ${from} -> ${format}`);
      console.log(`[DRY-RUN] Файл будет сохранён в: ${output}`);
      console.log('[DRY-RUN] Действия не выполнены (режим проверки)');
      return;
    }

    verbose(`Чтение файла: ${input}`, `Конвертация ${from} -> ${format}`);
    if (fs.existsSync(output) && !force) fail(`файл "${output}" уже существует.`, 'Используйте --force для перезаписи');
    try {
      fs.writeFileSync(output, convertContent(fs.readFileSync(input, 'utf8'), from, format));
    } catch (e) {
      fail(`не удалось конвертировать файл: ${e.message}`);
    }
    console.log(`Файл успешно сконвертирован: ${output}`);
  });

program.parse(process.argv);
