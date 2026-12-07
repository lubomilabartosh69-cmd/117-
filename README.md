# Лабораторная работа №17
Исследование методов создания CLI-приложений

**Студент:** Бартош Любомила, группа 477 (ББМО-01-23)

## Установка

Нужен Node.js 18 или новее.

```bash
npm install            # зависимости заданий 1–4 (в папке lab17)
cd task5
npm install            # зависимости задания 5 (отдельный проект)
```

Во всех примерах ниже `my-cli` — это `node taskN.js`. Например, `my-cli greet "Иван"` = `node task1.js greet "Иван"`.

Код возврата: Linux/macOS — `echo $?`, Windows cmd — `echo %ERRORLEVEL%`, PowerShell — `echo $LASTEXITCODE`.

## Задание 1 — позиционные аргументы (без библиотек)

```bash
node task1.js                 # справка
node task1.js greet "Иван"    # приветствие
node task1.js info            # информация о группе
node task1.js unknown         # ошибка, код возврата 1
```

## Задание 2 — commander (опции и флаги)

```bash
node task2.js --help
node task2.js generate --help
node task2.js generate --type pdf --output report.pdf --verbose
node task2.js generate --type html --dry-run
node task2.js generate --type unknown        # ошибка, код 1
node task2.js --version
```
Повторный запуск с тем же `--output` даст ошибку «файл уже существует», нужен `--force`.
Подкоманда `convert`: `node task2.js convert -i data.json -f csv` (json ⇄ csv).

## Задание 3 — inquirer (интерактивный режим)

```bash
node task3.js init                                                       # диалог: input, list, checkbox, confirm, password
node task3.js init --name my-project --type cli --typescript --prettier --git   # без диалога
node task3.js init --no-interactive                                      # ошибка, код 1
echo "my-project" | node task3.js init --no-interactive                  # данные через stdin -> ошибка, нужен --type
```
Типы проекта: `web`, `cli`, `lib`, `service`.

## Задание 4 — chalk, ora, cli-progress

```bash
node task4.js colors                  # зелёный / жёлтый / красный / синий
node task4.js spinner                 # спиннер: успех и ошибка
node task4.js progress                # прогресс-бар
```

Для обработки файлов создайте тестовые файлы:

```bash
echo "hello world" > a.txt
echo "second file" > b.txt
echo "third file" > c.txt
```

```bash
node task4.js process --files a.txt b.txt c.txt             # результат -> output.json, логи в терминал
node task4.js process --files "*.txt" --delay 300           # спиннер + прогресс-бар
node task4.js process --files a.txt missing.txt             # ошибка в stderr, код 1
node task4.js process --files a.txt > result.json           # Silence is Golden: в терминале пусто
node task4.js process --files a.txt missing.txt > result.json   # stdout -> файл, предупреждение остаётся в терминале
node task4.js process --files a.txt 2> errors.log           # stderr в файл, данные в терминале (при перенаправлении цвета выключены)
```
Содержимое файла: `type result.json` (Windows) или `cat result.json`.

Правила вывода: результаты идут в stdout, логи/ошибки/предупреждения в stderr. Сообщения об успехе, спиннер и прогресс-бар показываются только когда вывод идёт в терминал (или с `--verbose`).

## Задание 5 — полноценное приложение (папка `task5`)

```
task5/
├── bin/my-cli.js          точка входа (#!/usr/bin/env node)
├── commands/              init.js, build.js, test.js, deploy.js (+ crash.js, index.js)
├── services/              бизнес-логика: project, config, builder, tester, deployer
├── utils/                 errors.js (обработка ошибок), output.js (цвета, спиннер)
└── tests/                 services/ (юнит), integration/ (child_process.spawnSync)
```

```bash
cd task5
npm link                                   # команда my-cli появится в системе
my-cli init --name my-app --type cli
cd my-app
my-cli build
my-cli test
my-cli deploy --env production             # спросит подтверждение (y/N); с --force без вопроса
```

Обработка ошибок:
```bash
cd ..                                      # в каталог без config.json
my-cli build                               # понятное сообщение, код 1, без стектрейса
NODE_ENV=development my-cli build          # со стектрейсом   (Windows cmd: set NODE_ENV=development && my-cli build)
NODE_ENV=production my-cli build           # краткое сообщение (PowerShell: $env:NODE_ENV="production"; my-cli build)
my-cli crash                               # неотловленная ошибка (uncaughtException)
my-cli crash --async                       # unhandledRejection
```

Тесты:
```bash
npm test
```

Автономный бинарник (работает без установленного Node.js):
```bash
npm run build:bin                          # файлы появятся в task5/dist-bin
./dist-bin/my-cli-linux --version          # Windows: dist-bin\my-cli-win.exe --version
```
Примечание: команда `my-cli test` запускает тесты через `node`, поэтому для неё Node.js всё же нужен; остальные команды в бинарнике работают без него.

## Фиксация изменений (Git)

Проще всего через сайт GitHub:

1. Создайте репозиторий, **creating a new file** → `README.md` → Commit в `main`.
2. **Add file → Upload files**. Перетащите файлы и папки лабораторной: `task1.js`…`task4.js`, `package.json`, `.gitignore`, `README.md` и папку `task5` (без `node_modules`).
3. Внизу выберите **Create a new branch for this commit and start a pull request**, ветка `lab17`, **Propose changes**.
4. **Create pull request**. Ссылку на него и сдайте.

Через терминал:

```bash
git init
git checkout -b lab17
git add .
git commit -m "Лабораторная работа №17: CLI-приложения (задания 1-5)"
git remote add origin <URL_репозитория>
git push -u origin lab17
```
