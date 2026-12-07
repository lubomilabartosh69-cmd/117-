#!/usr/bin/env node
'use strict';

// Задание 1 (Базовый уровень): простое CLI-приложение с позиционными аргументами.
// Жизненный цикл: инициализация -> логика -> завершение с кодом возврата.
// Без внешних зависимостей. Запуск: node task1.js greet "Иван"

const CLI_NAME = 'my-cli';
const GROUP = 'ББМО-01-23';
const STUDENT = 'Бартош Любомила';
const LAB = '№17';

const EXIT_OK = 0;
const EXIT_ERROR = 1;

function printHelp() {
  console.log(`Использование: ${CLI_NAME} <команда> [аргументы]
Доступные команды:
  greet <имя>   - поприветствовать пользователя
  info          - вывести информацию о группе`);
}

// Ошибки выводятся в stderr, код возврата 1
function fail(message, hint) {
  console.error(`Ошибка: ${message}`);
  if (hint) console.error(hint);
  return EXIT_ERROR;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const commands = new Map([
  [
    'greet',
    (args) => {
      if (args.length === 0) {
        return fail('команда greet требует имя', `Пример: ${CLI_NAME} greet "Иван"`);
      }
      const name = args.join(' ');
      console.log(`Привет, ${name}! Добро пожаловать в CLI-приложение группы ${GROUP}.`);
      return EXIT_OK;
    },
  ],
  [
    'info',
    () => {
      console.log(`Группа: ${GROUP}`);
      console.log(`Студент: ${STUDENT}`);
      console.log(`Лабораторная работа: ${LAB}`);
      console.log(`Дата: ${today()}`);
      return EXIT_OK;
    },
  ],
]);

function main(argv) {
  // 1. Инициализация: разбор аргументов
  const [command, ...args] = argv;

  // 2. Логика
  if (command === undefined || ['--help', '-h', 'help'].includes(command)) {
    printHelp();
    return EXIT_OK;
  }

  const handler = commands.get(command);
  if (!handler) {
    return fail(`неизвестная команда "${command}"`, `Для справки используйте: ${CLI_NAME} --help`);
  }
  return handler(args);
}

// 3. Завершение с кодом возврата
process.exitCode = main(process.argv.slice(2));
