# Wishlist share preview Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for inline execution.

**Goal:** Персональное превью публичной ссылки.
**Architecture:** Серверный загрузчик публичного API, общая подготовка данных,
метаданные layout и PNG route через next/og. Клиентскую страницу не менять.
**Tech Stack:** Next.js 16, TypeScript, node:test, next/og.
**Spec:** docs/superpowers/specs/2026-12-02-wishlist-share-preview-design.md

## Global Constraints

1200 × 630, кириллица, существующие схемы и custom. Только публичные данные.
Без коммитов, веток и деплоя. Существующие изменения сохраняются.

## Review Focus

Скрытая/секретная обложка, длинные строки, ошибочный API, SSRF через изображение,
недоступная фотография: проверить соответственно фильтрацию, сокращение,
фирменный fallback, allowlist без redirects и fallback генерации.

### Task 1: Подготовка данных

Files: shared/share-preview.ts, lib/wishlist-share.ts, tests/share-preview.test.cjs.
Interface: sharePreview(wishlist?: Wishlist | null), trustedCoverUrl(value: string).
- [x] Написать и запустить падающие тесты публичной обложки, схем, сокращения и URL.
- [x] Реализовать подготовку данных и серверную загрузку с timeout и кешем 300 секунд.
- [x] Проверить тесты.

### Task 2: Метаданные и PNG

Files: app/s/[shortId]/layout.tsx, app/s/[shortId]/preview/route.tsx,
lib/share-preview-image.tsx, assets/fonts/.
- [x] Добавить локальный свободный шрифт с кириллицей и его лицензию.
- [x] Сформировать OG/Twitter metadata и общий PNG для обеих карточек.
- [x] Проверить PNG, HTML metadata, отсутствие обложки и fallback API.
- [x] Запустить lint, tests, tsc, build, выполнить независимое ревью и показать diff.

## Execution notes

Пользователь одобрил дизайн и поручил реализацию. Выполнение здесь, без
дополнительных согласований и изменений Git. Публичный API регистрирует
просмотр даже для серверного запроса; кеш ограничивает их частоту, но полностью
устранить эффект без изменения бэкенда нельзя.

## Результат проверки

181 тест прошёл; TypeScript без ошибок; lint без ошибок, два существующих предупреждения.
PNG проверен для кириллицы, трёх схем, длинных строк, отсутствующего/повреждённого фото.
Независимое ревью завершено; замечания по S3, пустой обложке и emoji исправлены.
Production build --webpack в временной копии завершился; postbuild тоже.
Обычная сборка заблокирована EPERM в OneDrive .next, Turbopack временной копии
не принимает junction node_modules; standalone tracing предупреждает об EPERM symlink.
Docker не запускался. HTTP smoke проверяет персональные OG/Twitter в head для
TelegramBot (like TwitterBot), noindex и PNG 1200 × 630.
В растровом тексте emoji удалены ради независимости от CDN; в metadata сохранены.
