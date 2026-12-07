#!/usr/bin/env node
'use strict';

// Задание 4 (Сложный уровень): форматированный вывод — chalk (цвета), ora (спиннеры),
// cli-progress (прогресс-бары), разделение stdout/stderr и принцип "Silence is Golden".
//
//   node task4.js colors            — цветной вывод
//   node task4.js spinner           — спиннер (успех и ошибка)
//   node task4.js progress          — прогресс-бар
//   node task4.js process --files a.txt b.txt c.txt
//   node task4.js process --files a.txt > result.json

const fs = require('fs');
const path = require('path');
const { Command } = require('commander');
const chalkLib = require('chalk'); // chalk v4 (CommonJS)
const ora = require('ora'); // ora v5 (CommonJS)
const cliProgress = require('cli-progress');
const pkg = require('./package.json');

// "Красивый" режим только если вывод идёт в терминал, а не в файл или конвейер
const pretty = Boolean(process.stdout.isTTY && process.stderr.isTTY);
// Цвета отключаются автоматически при перенаправлении stdout (process.stdout.isTTY)
const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR && !process.argv.includes('--no-color');
const chalk = new chalkLib.Instance({ level: useColor ? 1 : 0 });

let verboseMode = false;
// Info/success показываем в терминале или при --verbose; предупреждения и ошибки — всегда
const chatty = () => pretty || verboseMode;

// Логи, предупреждения, ошибки -> stderr. Данные -> stdout
const log = {
  success: (m) => chatty() && console.error(chalk.green(`✔ ${m}`)),
  info: (m) => chatty() && console.error(chalk.blue(`ℹ ${m}`)),
  warn: (m) => console.error(chalk.yellow(`⚠ ${m}`)),
  error: (m) => console.error(chalk.red(`✖ ${m}`)),
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

// Спиннер показывается только в терминале и автоматически скрывается при завершении
// successText может быть строкой или функцией от результата задачи
async function withSpinner(text, task, successText) {
  const doneText = (result) => (typeof successText === 'function' ? successText(result) : successText || text);
  if (!pretty) {
    const result = await task();
    if (successText) log.success(doneText(result)); // покажется только при --verbose
    return result;
  }
  const spinner = ora({ text, stream: process.stderr }).start();
  try {
    const result = await task();
    spinner.succeed(doneText(result));
    return result;
  } catch (e) {
    spinner.fail(chalk.red(e.message));
    throw e;
  }
}

function createBar() {
  return new cliProgress.SingleBar(
    {
      format: '[{bar}] {percentage}% | {value}/{total} | ETA: {eta_formatted}',
      barCompleteChar: '█',
      barIncompleteChar: '░',
      hideCursor: true,
      stream: process.stderr,
      etaBuffer: 5,
    },
    cliProgress.Presets.shades_classic
  );
}

// Простая поддержка масок вида *.txt (в cmd Windows оболочка их не раскрывает)
function expandPatterns(patterns) {
  const result = [];
  for (const p of patterns) {
    if (!/[*?]/.test(p)) {
      result.push(p);
      continue;
    }
    const dir = path.dirname(p);
    const re = new RegExp(
      `^${path.basename(p).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`
    );
    let matches = [];
    try {
      matches = fs.readdirSync(dir).filter((f) => re.test(f)).sort().map((f) => (dir === '.' ? f : path.join(dir, f)));
    } catch (e) {
      /* каталога нет — маска останется как есть и будет сообщена как отсутствующий файл */
    }
    result.push(...(matches.length ? matches : [p]));
  }
  return result;
}

function analyzeFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  return {
    file,
    bytes: Buffer.byteLength(text),
    lines: text === '' ? 0 : text.split(/\r?\n/).length,
    words: (text.match(/\S+/g) || []).length,
  };
}

// ---------- Программа ----------

const program = new Command();
program
  .name('my-cli')
  .description('Форматированный вывод: цвета, спиннеры, прогресс-бары')
  .version(pkg.version, '-V, --version')
  .option('-v, --verbose', 'подробный вывод (показывать success/info даже при перенаправлении)')
  .option('--no-color', 'отключить цвета')
  .hook('preAction', () => {
    verboseMode = Boolean(program.opts().verbose);
  });

program
  .command('colors')
  .description('показать цветной вывод: успех, предупреждение, ошибка, информация')
  .action(() => {
    verboseMode = true; // демонстрация: показываем все типы сообщений
    log.success('Успешная операция (зелёный)');
    log.warn('Предупреждение (жёлтый)');
    log.error('Ошибка (красный)');
    log.info('Информационное сообщение (синий)');
  });

program
  .command('spinner')
  .description('показать спиннер (успешная и неудачная операция)')
  .action(async () => {
    await withSpinner('Выполняется длительная операция...', () => sleep(2000), 'Операция выполнена успешно');
    try {
      await withSpinner('Выполняется операция с ошибкой...', async () => {
        await sleep(1500);
        throw new Error('Операция завершилась ошибкой');
      });
    } catch (e) {
      process.exitCode = 1;
    }
  });

program
  .command('progress')
  .description('показать прогресс-бар')
  .option('--total <n>', 'количество шагов', '10')
  .option('--delay <ms>', 'пауза на шаг, мс', '250')
  .action(async (opts) => {
    const total = Number(opts.total) || 10;
    const delay = Number(opts.delay) || 0;
    if (!pretty) return; // Silence is Golden: вне терминала бар не рисуем
    const bar = createBar();
    bar.start(total, 0);
    for (let i = 1; i <= total; i++) {
      await sleep(delay);
      bar.update(i);
    }
    bar.stop();
    log.success('Готово');
  });

program
  .command('process')
  .description('обработать файлы (результат в stdout/файл, логи в stderr)')
  .option('--files <files...>', 'список файлов или маски (например *.txt)')
  .option('-o, --output <file>', 'сохранить результат в файл (по умолчанию в терминале: output.json)')
  .option('--delay <ms>', 'пауза на файл, мс (для демонстрации прогресс-бара)', '0')
  .action(async (opts) => {
    if (!opts.files || opts.files.length === 0) {
      log.error('Не указаны файлы. Используйте --files a.txt b.txt');
      process.exitCode = 1;
      return;
    }
    const delay = Number(opts.delay) || 0;
    const requested = expandPatterns(opts.files);

    // Поиск файлов (спиннер)
    const { found, missing } = await withSpinner(
      'Поиск файлов...',
      async () => {
        await sleep(pretty ? 400 : 0);
        return {
          found: requested.filter((f) => fs.existsSync(f) && fs.statSync(f).isFile()),
          missing: requested.filter((f) => !(fs.existsSync(f) && fs.statSync(f).isFile())),
        };
      },
      (r) => `Файлы найдены (${r.found.length} шт.)`
    );

    for (const f of missing) log.error(`Файл ${f} не найден`);

    // Обработка (прогресс-бар только в терминале)
    const processed = [];
    const bar = pretty && found.length > 0 ? createBar() : null;
    if (bar) bar.start(found.length, 0);
    for (const f of found) {
      if (delay) await sleep(delay);
      processed.push(analyzeFile(f));
      if (bar) bar.increment();
    }
    if (bar) bar.stop();

    if (missing.length === 0) {
      log.success('Обработка завершена');
    } else {
      for (const r of processed) log.success(`Файл ${r.file} обработан`);
    }

    if (missing.length > 0) {
      log.warn(
        `Пропущено ${missing.length} ${plural(missing.length, 'файл', 'файла', 'файлов')} ` +
          `(обработано ${found.length} из ${requested.length})`
      );
      process.exitCode = 1;
    }
    if (found.length === 0) return;

    // Данные -> stdout (или в файл). В терминале по умолчанию сохраняем в output.json
    const result = { total: requested.length, processed, skipped: missing };
    const json = JSON.stringify(result, null, 2) + '\n';
    const target = opts.output || (process.stdout.isTTY ? 'output.json' : null);
    if (target) {
      fs.writeFileSync(target, json);
      if (process.stdout.isTTY) console.log(`Результат сохранён: ${target}`);
    } else {
      process.stdout.write(json);
    }
  });

program.parseAsync(process.argv).catch((e) => {
  log.error(e.message);
  process.exit(1);
});
