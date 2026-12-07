#!/usr/bin/env node
'use strict';

// Задание 3 (Продвинутый уровень): интерактивный режим на inquirer.
// Интерактивно: node task3.js init
// Через флаги:  node task3.js init --name my-project --type cli --typescript --prettier --git
// Без диалога:  node task3.js init --no-interactive
// Через stdin:  echo "my-project" | node task3.js init --no-interactive

const { Command } = require('commander');
const inquirer = require('inquirer'); // inquirer v8 (CommonJS)
const pkg = require('./package.json');

const PROJECT_TYPES = {
  web: 'Web-приложение',
  cli: 'CLI-утилита',
  lib: 'Библиотека',
  service: 'Микросервис',
};
const FEATURES = {
  typescript: 'TypeScript',
  eslint: 'ESLint',
  prettier: 'Prettier',
  jest: 'Jest',
};

function fail(message) {
  console.error(`Ошибка: ${message}`);
  process.exit(1);
}

// Читает первую непустую строку из stdin. Таймаут защищает от «вечного» ожидания в CI.
function readStdin(timeoutMs = 1000) {
  return new Promise((resolve) => {
    let data = '';
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      process.stdin.destroy();
      resolve(data.split(/\r?\n/).map((s) => s.trim()).find(Boolean) || '');
    };
    const timer = setTimeout(finish, timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
  });
}

function validateName(name) {
  if (!name || !name.trim()) return 'Название проекта не должно быть пустым';
  if (!/^[A-Za-z0-9._-]+$/.test(name.trim())) return 'Допустимы только латинские буквы, цифры, ".", "_" и "-"';
  return true;
}

async function runInit(opts) {
  const stdinPiped = !process.stdin.isTTY;
  let name = opts.name;
  let nameFromStdin = false;

  // Данные через stdin: интерактивность отключается автоматически
  if (stdinPiped && name === undefined) {
    const piped = await readStdin();
    if (piped) {
      name = piped;
      nameFromStdin = true;
    }
  }

  const hasAllRequired = Boolean(name) && Boolean(opts.type);
  const interactive = opts.interactive !== false && !stdinPiped && !hasAllRequired;

  let { type, git, token } = opts;
  let features = Object.keys(FEATURES).filter((f) => opts[f]);

  if (interactive) {
    // Диалог: задаём только те вопросы, ответы на которые не переданы флагами
    const answers = await inquirer.prompt([
      { type: 'input', name: 'name', message: 'Введите название проекта:', when: () => !name, validate: validateName },
      {
        type: 'list',
        name: 'type',
        message: 'Выберите тип проекта:',
        when: () => !type,
        choices: Object.entries(PROJECT_TYPES).map(([value, label]) => ({ name: label, value })),
      },
      {
        type: 'checkbox',
        name: 'features',
        message: 'Выберите дополнительные опции:',
        when: () => features.length === 0,
        choices: Object.entries(FEATURES).map(([value, label]) => ({ name: label, value })),
      },
      { type: 'confirm', name: 'git', message: 'Использовать Git?', when: () => git === undefined, default: true },
      { type: 'password', name: 'token', message: 'Введите токен доступа:', mask: '*', when: () => !token },
    ]);
    name = name || answers.name;
    type = type || answers.type;
    if (answers.features) features = answers.features;
    if (answers.git !== undefined) git = answers.git;
    if (answers.token) token = answers.token;
  } else {
    // Неинтерактивный режим: все обязательные данные должны прийти извне
    const missing = [];
    if (!name) missing.push('--name');
    if (!type) missing.push('--type');
    if (missing.length > 0) {
      if (nameFromStdin) fail(`недостаточно данных. Укажите ${missing.join(' и ')}`);
      fail('в неинтерактивном режиме необходимо указать --name и --type');
    }
  }

  if (!PROJECT_TYPES[type]) {
    fail(`недопустимый тип проекта "${type}". Допустимые значения: ${Object.keys(PROJECT_TYPES).join(', ')}`);
  }
  const nameCheck = validateName(name);
  if (nameCheck !== true) fail(nameCheck);

  const featureLabels = features.map((f) => FEATURES[f]);
  console.log(`✓ Проект "${name.trim()}" успешно инициализирован!`);
  console.log(`  Тип: ${PROJECT_TYPES[type]}`);
  console.log(`  Опции: ${featureLabels.length ? featureLabels.join(', ') : 'нет'}`);
  console.log(`  Git: ${git === false ? 'нет' : 'да'}`);
  if (token) console.log('  Токен доступа: указан');
}

const program = new Command();
program.name('my-cli').description('CLI с интерактивным режимом (лабораторная работа №17)').version(pkg.version, '-V, --version');

program
  .command('init')
  .description('инициализировать проект (интерактивно или через флаги)')
  .option('--name <name>', 'название проекта')
  .option('--type <type>', `тип проекта (${Object.keys(PROJECT_TYPES).join(', ')})`)
  .option('--typescript', 'добавить TypeScript')
  .option('--eslint', 'добавить ESLint')
  .option('--prettier', 'добавить Prettier')
  .option('--jest', 'добавить Jest')
  .option('--git', 'использовать Git')
  .option('--no-git', 'не использовать Git')
  .option('--token <token>', 'токен доступа')
  .option('--no-interactive', 'отключить интерактивные вопросы (для CI/CD)')
  .action(async (opts) => {
    try {
      await runInit(opts);
    } catch (e) {
      // Ctrl+C или ошибка терминала
      if (e && (e.isTtyError || e.name === 'ExitPromptError')) fail('интерактивный режим недоступен в этом терминале');
      throw e;
    }
  });

program.parseAsync(process.argv).catch((e) => {
  console.error(`Ошибка: ${e.message}`);
  process.exit(1);
});
