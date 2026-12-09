# Constructor Learning Implementation Plan

> Execute inline with superpowers:executing-plans; final TypeScript review.

**Goal:** Replace the spotlight tour with persistent action-based learning.

**Architecture:** Pure progress helpers, a local-storage hook, a compact accessible card, and editor event integration. No API changes.

**Tech Stack:** React, TypeScript, existing Tailwind primitives, node:test.

**Spec:** ../specs/2026-12-09-constructor-learning-design.md

## Constraints

- Desktop only; no commits, branches, deployment or new dependencies.
- Never mark failed sharing, reordering or styling as completed actions.
- Preserve progress and hide/collapse preferences across reloads, scoped to wishlist.

## Review Focus

- Corrupt/unavailable storage: safe defaults and usable editor.
- Template blocks: do not infer text editing from their existence.
- Added/reordered blocks: do not count as text changes.
- Help after hiding/completion: reopen without resetting progress.
- Preview/sharing outside the checklist: still count real actions.

## Tasks

- [x] Add failing behavior tests for storage validation, existing blocks, text changes and progress merging.
- [x] Implement shared/constructor-learning.ts and hooks/use-constructor-learning.ts; rerun tests.
- [x] Add constructor/learning-card.tsx, wire actual editor actions and replace old tour imports/styles.
- [x] Verify pnpm test, pnpm lint, pnpm exec tsc --noEmit, pnpm build and browser flow where tooling permits.
- [x] Review changes with a TypeScript reviewer, address findings, show git diff.

## Verification

- 187 node:test tests passed, including five learning tests (observed failures before implementation/fixes).
- ESLint: no errors, two existing img warnings in gallery-block-view.tsx and wishlist/settings/page.tsx.
- TypeScript: passed.
- Browser: constructor-learning.browser.cjs passed with mocked API; editor.browser.cjs passed insert, drag beside and undo scenarios.
- Production build: compilation, type checks and static page generation passed; standalone packaging failed on Windows symlink EPERM. No configuration changed to bypass it.
- pnpm invoked with --config.manage-package-manager-versions=false to avoid automatic package-manager installation in the sandbox.
- Review findings fixed: formatting no longer counts as text editing; activated step controls contextual explanation.
