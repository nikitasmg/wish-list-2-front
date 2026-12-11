# Аутентификация и настройки безопасности — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Реализовать email и Telegram-вход, подтверждение почты, восстановление, отзывные сессии, новые настройки профиля и предпочтение уведомлений о будущих складчинах.

**Architecture:** Существующие user ID и данные сохраняются. Авторизация переходит с автономного JWT на случайный токен с записью сессии в PostgreSQL, а Telegram — на отдельную идентичность провайдера. SMTP использует существующий клиент и Yandex Cloud Postbox; доставка событий складчины подключается при реализации самих сборов.

**Tech Stack:** Go / Fiber / GORM / PostgreSQL / bcrypt; Next.js 16 / React / TanStack Query / react-hook-form / zod; pnpm 8.14.0.

**Spec:** `docs/superpowers/specs/2026-12-10-auth-and-gift-notifications-design.md`, согласован пользователем 2026-12-10.

## Global Constraints

- Не создавать коммиты, ветки, теги и не выполнять push без явного запроса пользователя. Эти ограничения заменяют шаги commit из шаблонов навыков.
- Не выполнять деплой, изменение production-БД, облачных ресурсов или DNS. Не отправлять проверочные письма реальным пользователям.
- Не добавлять секреты, `.env`, логи, отчёты с данными аккаунтов и артефакты сборки в Git.
- Frontend root: `C:\Users\nvsma\OneDrive\Документы\projects\wish-list-2-front`; backend root: соседний `wish-list-2-back`. В заданиях ниже пути B относятся к backend, F — к frontend.
- Backend находится вне текущего writable root. Перед фактической записью использовать предусмотренный средой запрос доступа; не обходить ограничения копированием или произвольной перезаписью.
- Участнику складчины достаточно аккаунта, организатору нужна подтверждённая почта. Получатель не видит подготовку.
- Сохранить существующий парольный вход по логину. Не связывать Telegram по числовому username. Не объединять аккаунты по совпавшему адресу.
- Неподтверждённая почта не является идентификатором входа/восстановления. Повторное письмо не должно заменять пароль или сессию существующего пользователя.
- Письма событий добровольные, предпочтение по умолчанию false. Сервисные письма восстановления и безопасности от него не зависят.
- Серверные сроки по умолчанию: сессия 30 дней абсолютно / 14 дней бездействия; подтверждение адреса 24 часа; сброс пароля 30 минут; свежая повторная аутентификация 10 минут.
- Новые пароли: минимум 15 символов, максимум 72 байта UTF-8 при bcrypt; без молчаливого усечения и без запрета вставки. Правила регистрации не применяются к проверке старого пароля при входе.

## Review Focus

1. Исторический числовой username не даёт Telegram-пользователю чужой аккаунт; сомнительное происхождение блокирует production-переход, а не теряет данные.
2. Предварительная регистрация чужого email не сохраняет инициатору пароль, сессии и привязки после активации владельцем адреса.
3. Новый способ авторизации применяется и к необязательному входу, и к организаторам Санты; токены гостей/участников Санты сохраняют своё отдельное назначение.
4. Почтовый сканер, повторная/конкурентная отправка и одновременная смена адреса не потребляют чужие полномочия и не подтверждают устаревшие токены.
5. Отключение подписки и выход из складчины проверяются непосредственно перед доставкой; письма не раскрывают подготовку получателю или отдельные взносы остальным.

## Общий HTTP-контракт

Префикс `/api/v1`. Ошибки: `{error: string, code: string}` без внутренних причин; `401` для отсутствующей/отозванной сессии, `403` для недостаточных прав/CSRF, `409` для конфликта, `422` для валидации, `429` для лимита, `503` для недоступного почтового канала.

```ts
type AuthUser = {
  id: string; username: string; displayName: string; avatar: string;
}
type AuthResponse = { user: AuthUser; csrfToken: string }
type SecuritySettings = {
  email: string | null; pendingEmail: string | null; emailVerified: boolean;
  hasPassword: boolean; telegramLinked: boolean;
  giftEmailNotifications: boolean; securityNoticeVersion: number;
}
type SessionView = {
  id: string; current: boolean; browser: string;
  createdAt: string; lastSeenAt: string; expiresAt: string;
}
```

`GET auth/me` возвращает `{user: AuthUser}`, а не JWT claims. Пароль, хеши, Telegram ID и сессионный токен не входят в общий профиль или публичные ответы.

Cookie новой сессии называется `auth_session`; cookie `token` очищается при успешном входе и выходе. Сервер не принимает старую cookie или bearer JWT как вход в новой системе. Подписанная гостевая cookie `wl_guest` и заголовок `X-Santa-Token` остаются независимыми.

CSRF: `GET auth/csrf` выдаёт `{csrfToken}` и создаёт короткий анонимный контекст, если нет входа. Для изменяющих browser-запросов нужны доверенный Origin и `X-CSRF-Token`, связанный с текущим серверным контекстом. После входа/ротации frontend заменяет CSRF-токен из `AuthResponse`; не повторяет автоматически неидемпотентный запрос при ошибке. Проверки Origin не затрагивают webhook Telegram, защищённый собственным секретом.

## Task 1: Данные авторизации и проверяемый переход старых аккаунтов

**Files:** B `internal/entity/user.go`, new `internal/entity/auth.go`, `internal/repo/contracts.go`, new `internal/repo/persistent/auth_models.go`, new `internal/repo/persistent/auth_postgres.go`, `internal/repo/persistent/models.go`, `internal/repo/persistent/converters.go`, `internal/repo/persistent/user_postgres.go`, new `cmd/auth-audit/main.go`, new `internal/repo/persistent/auth_integration_test.go`.

**Interfaces:**
- Добавить `AuthIdentity` с уникальным `(provider, subject)` и user ID; почту хранить отдельно от legacy username, с уникальным нормализованным подтверждённым значением. `PasswordHash` допускает отсутствие, не использовать строку Telegram ID как пароль.
- `AuthSession`: ID, user ID, hash случайного секрета, created/expires/lastSeen/revoked, hash CSRF, метаданные устройства. Наружу отдавать только `SessionView`.
- `AuthAction`: user ID, purpose (`registration`, `email_link`, `password_reset`, `email_change`, `reauth`), token hash, адрес, binding к сессии/версии операции, expiry/used. Добавить отдельную версию учётных данных для конкурентного отзыва.
- `AuthRepo` предоставляет транзакционные `ActivateRegistration`, `ConfirmEmail`, `ResetPassword`, `ReplacePassword`, `LinkIdentity`, `RevokeSessions`, а не набор несвязанных Save. Параметры включают ожидаемые версии/идентификатор операции и текущее время; несовпадение даёт typed conflict/invalid token.
- Отдельные поля предпочтений: `gift_email_notifications=false`, `security_notice_version=0`. Обновление аватара/имени не перезаписывает эти поля.

- [ ] Написать PostgreSQL integration tests: конкурентное подтверждение одного адреса даёт одного победителя; повторное использование action не меняет данные; обычный update профиля не затирает email/сессии; rollback оставляет все данные прежними.
- [ ] Запустить новые тесты с `go test -tags=integration ./internal/repo/persistent -run 'TestAuth' -count=1`; убедиться, что они падают из-за отсутствующей функции, затем реализовать минимальные схемы и транзакции.
- [ ] Добавить read-only `go run ./cmd/auth-audit`: агрегированные количества password/legacy-Telegram/ambiguous, без вывода паролей, хешей, email и raw Telegram ID. Никаких записей или автоматического backfill идентичностей.
- [ ] Написать тест `TestAuthAuditNumericUsernameIsNotProof`: числовой username с bcrypt-паролем не считается Telegram; даже старое совпадение raw password/username маркируется кандидатом, не доказательством.
- [ ] Добавить явный release gate миграции: новый режим нельзя включить в production до инвентаризации и подтверждённого mapping исторических Telegram-аккаунтов. Достоверного источника в текущей модели нет; не изобретать автоматическое доказательство. Инструмент проверки mapping должен проверять уникальность provider/subject и существование user ID без изменения владельцев вишлистов.
- [ ] Повторить целевые тесты. Если Docker/БД недоступны, записать это как незавершённую проверку, не заменять PostgreSQL моками для тестов конкурентности.

## Task 2: Сессии, Telegram и общая защита API

**Files:** B new `internal/usecase/auth/session.go`, new `internal/usecase/auth/telegram.go`, new `internal/usecase/auth/auth_test.go`, new `internal/controller/restapi/middleware/session.go`, new `internal/controller/restapi/middleware/csrf.go`, `internal/controller/restapi/middleware/jwt.go`, `internal/controller/restapi/router.go`, `internal/controller/restapi/v1/router.go`, `internal/controller/restapi/v1/helpers.go`, `internal/controller/restapi/v1/santa.go`, `internal/controller/restapi/v1/user.go`, `internal/app/app.go`, `config/config.go`, related controller tests/mocks.

**Interfaces:**
- Общий `AuthContext{UserID, SessionID}` доступен через middleware. `getUserID` и `getOptionalUserID` читают его; не собирать искусственный JWT ради совместимости.
- Required session middleware возвращает 401, optional — гостевой результат только при отсутствии/невалидности сессии; ошибка хранилища даёт 503, не тихое понижение в гостя.
- `POST auth/login`: `{method:'email'|'legacy', identifier, password}`; lookup явно зависит от method. `POST auth/telegram/start`: `{purpose:'login'|'link'|'reauth', next?:string}` создаёт одноразовое состояние, связанное с browser-контекстом. `POST auth/telegram` принимает состояние и подписанные Telegram-параметры, атомарно потребляет состояние; срок Telegram-подтверждения 5 минут, будущая дата отвергается.
- `GET auth/sessions` -> `{sessions: SessionView[]}`; `DELETE auth/sessions/:id` отзывает только свою сессию; `POST auth/sessions/revoke-others` сохраняет текущую; `POST auth/logout` идемпотентен, удаляет обе cookie.
- `POST auth/reauth/password` -> `{reauthToken}` на 10 минут, связан с текущей сессией и назначением. Для Telegram тот же результат приходит после нового подтверждения уже привязанного provider subject.
- `POST auth/telegram/link` требует `reauthToken` и одноразовый результат Telegram link; `POST auth/telegram/unlink` требует reauth и рабочего пароля с подтверждённой почтой.

- [ ] До реализации написать тесты отказа после logout/reset, idle/absolute expiry, чужого session ID, необязательного входа с отозванным токеном и невозможности передать legacy JWT вместо новой сессии. Запустить и проверить ожидаемые падения.
- [ ] Реализовать 32 случайных байта для session/action secret, SHA-256-хеш хранения, серверный отзыв и ограниченное обновление lastSeen без продления абсолютного срока. Конфигурация срока валидируется на старте.
- [ ] Написать тесты Telegram: совпавший числовой username не связывается; повторное состояние, подмена purpose/browser context, устаревший auth_date и чужая привязка отвергаются. После этого реализовать вход и привязку через отдельную identity.
- [ ] Написать тесты CSRF: чужой/missing Origin, отсутствующий или от другого контекста токен, ротация после входа; доверенный Santa-origin работает. Реализовать middleware и лимиты: login по IP и нормализованному identifier, письма по адресу и аккаунту. Ключи лимита не содержат raw email; правила работают через доверенные proxy-настройки.
- [ ] Обновить все authenticated/optional маршруты основного API и Санты. Webhook и гостевые механизмы сохраняют отдельную защиту. Не оставлять jwtware в маршрутах как обход отзыва.
- [ ] Выполнить `go test ./internal/controller/restapi/... ./internal/usecase/auth/... ./config/...` и проверить контракт `auth/me` без секретов. Старые controller fixtures перевести на реальный новый контекст, не оставлять тестовую ветку JWT в production.

## Task 3: Email, пароли, уведомления безопасности и настройки аккаунта

**Files:** B new `internal/usecase/auth/email.go`, new `internal/usecase/auth/password.go`, new `internal/usecase/auth/settings.go`, new `internal/usecase/auth/email_test.go`, new `internal/controller/restapi/v1/auth.go`, new `internal/controller/restapi/v1/security.go`, new `internal/repo/persistent/auth_mail_postgres.go`, new `internal/usecase/auth/notifier.go`, new `internal/usecase/auth/mail_templates.go`, `internal/app/app.go`, `config/config.go`, `config/config_test.go`. Existing `pkg/mailer` reused.

**Interfaces:**
- `POST auth/register`: `{displayName,email,password}` -> `AuthResponse` с неподтверждённым аккаунтом. Не допускает перезапись существующей pending-регистрации по совпадению адреса; повторный запрос не отдаёт сессию существующего аккаунта.
- `POST auth/email/resend`: `{email}` -> одинаковый `{message}` независимо от наличия аккаунта. Для подтверждённого аккаунта не выпускает registration action. Rate limit до очереди.
- `POST auth/email/confirm`: `{token,password?}`. Для registration нужен новый пароль: атомарно установить его, подтвердить адрес, отозвать старые сессии/actions и незавершённые привязки; response `{message}`, без входа. Для email_link/change пароль через этот endpoint менять нельзя.
- `POST auth/password/forgot`: `{email}` -> нейтральное `{message}`; `POST auth/password/reset`: `{token,password}` -> `{message}`, отзывает все сессии и outstanding recovery/reauth/опасные actions.
- `GET users/me/security` -> `SecuritySettings`; `POST users/me/email` `{email,reauthToken}` начинает привязку/смену; `POST users/me/password` `{password,reauthToken}` устанавливает/меняет пароль и ротирует текущую сессию, возвращает `AuthResponse`.
- `PATCH users/me/notifications` `{giftEmailNotifications:boolean}` -> `SecuritySettings`, true разрешён лишь с подтверждённой почтой. `POST users/me/security-notice` `{version:1}` сохраняет показ сообщения один раз на аккаунт.
- `GET` почтовой ссылки только рендерит страницу; action потребляется отдельным POST. Ссылки берут app origin из серверной конфигурации, не из Host запроса.

- [ ] Написать и запустить failing tests: expiry, used token, replacement token, purpose confusion, concurrent activation, предрегистрация чужой почты и сохранение действующего адреса при незавершённой смене.
- [ ] Реализовать операции на транзакциях Task 1, серверную валидацию и допустимые переходы. Для email trim + lower-case по единому правилу, без удаления точек/plus-частей; уникальность в БД. Для legacy username не менять правила входа без проверки исторических значений.
- [ ] Написать тест сброса пароля Telegram-only аккаунта по подтверждённой почте: нельзя обойти установленный порядок установки первого пароля. Первый пароль — только settings с reauth; password-reset применяется к аккаунтам с настроенным password method.
- [ ] Создать надёжную очередь сервисных писем: action и письмо в одной транзакции, уникальность доставки, retry/backoff, worker с остановкой по context. Рабочий token нужен только для текста письма: хранить payload очереди в зашифрованном виде с отдельным ключом окружения; после отправки/истечения удалять payload. Не хранить plain token в БД или логах. Нет ключа/SMTP в production — честный 503, не «письмо отправлено».
- [ ] Шаблоны: подтверждение регистрации/привязки/смены адреса, сброс, уведомление прежнего адреса об изменении и смене пароля. Вывод адресов и имени экранировать, восстановительный токен не попадёт в analytics/referrer; ссылки ведут на страницы с noindex и Referrer-Policy no-referrer.
- [ ] SMTP использует `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` и отдельный `AUTH_MAIL_FROM` с fallback на существующий MAIL_FROM без изменения отправителя Санты. Для Postbox выбран `postbox.cloud.yandex.net`, порт 587 с обязательным STARTTLS либо 465 с TLS. Перед реальным подключением подтвердить отправителя/DKIM; секреты не запрашивать в чате.
- [ ] Сохранить preference уведомлений, версию показанного сообщения; не добавлять обработчик фиктивных событий складчины. Добавить тесты: false по умолчанию, нельзя включить без verified email, настройки профиля не затирают preference, 503 не раскрывает существование адреса.
- [ ] Выполнить `go test ./...`, `go vet ./...` и integration tests новых транзакций/очереди. Не использовать log-mailer для auth-секретов даже в разработке: тестовый sender хранит письмо только в памяти теста.

## Task 4: Frontend входа и настроек профиля

**Files:** F `api/auth/index.ts`, `api/user/index.ts`, `lib/api.ts`, `shared/types.ts`, new `shared/auth-validation.ts`, `shared/auth-next.ts`, `middleware.ts`, `components/auth-form.tsx`, `components/registration-form.tsx`, `components/Auth/components/login-form.tsx`, `components/Auth/components/tg-auth-button.tsx`, `components/Auth/remember-next.tsx`, `app/oauth/page.tsx`, new `app/forgot-password/page.tsx`, new `app/reset-password/page.tsx`, new `app/verify-email/page.tsx`, new `components/Auth/email-action-form.tsx`, `app/wishlist/settings/page.tsx`, new `components/Auth/security-settings.tsx`, new `components/Auth/security-notice.tsx`, `app/wishlist/site-chrome.tsx`, `components/user-avatar.tsx`, new `tests/auth.test.cjs`, new `tests/auth.browser.cjs`.

**Interfaces:** Frontend types match общий HTTP-контракт. CSRF хранится только в памяти `ApiHelper`; credentials отправляются как сейчас. До mutation helper получает CSRF через single-flight promise; после входа/ротации заменяет его. Public GET не требует CSRF. Все запросы проходят existing `api` singleton.

- [ ] Написать behavior tests `auth.test.cjs`: новые и legacy password constraints различаются; ограничение bcrypt считает UTF-8 bytes; malicious next отвергается; переход registration/login сохраняет safe next; CSRF parallel requests получают один контекст, не повторяют mutation на 403. Запустить `node --test tests/auth.test.cjs`, подтвердить отсутствие функциональности.
- [ ] Реализовать validation и API hooks с отдельными входами email/legacy, typed security responses, контролируемыми ошибками, invalidation me/profile/security/sessions. Не показывать успешный logout, если сервер не отозвал сессию; не продолжать показывать кэш предыдущего аккаунта после смены входа.
- [ ] Обновить login/register, восстановление и страницы ссылок. Сохранить согласие на обработку данных для обоих способов регистрации. Telegram login/link/reauth имеет явные разные состояния и purpose, widget создаётся только после получения state; при отмене понятный возврат без потери next.
- [ ] Новая сессионная cookie используется в middleware только для предварительного UX-редиректа; проверка личности остаётся API. Истёкшая/отозванная cookie не приводит к бесконечному циклу login -> кабинет -> login. Показать понятное сообщение о повторном входе после обновления.
- [ ] Разбить настройки на небольшие компоненты почты, пароля, Telegram, сессий и уведомлений внутри `security-settings.tsx` либо соседних файлов. Existing имя/аватар сохраняются. Состояния pending/error/expired/retry доступны с клавиатуры; новые label, autocomplete и aria-live проверяются по frontend-a11y.
- [ ] Добавить сообщение об обновлении на уровне кабинета с серверной версией 1 и dismiss «Позже». Не использовать localStorage как единственный признак показа. Ссылка ведёт `/wishlist/settings#security`. Для Telegram-only аккаунта привязка почты просит повторно подтвердить Telegram, а не несуществующий пароль.
- [ ] Галочка уведомлений по умолчанию выключена, без verified email доступно объяснение «Сначала подтвердите почту». До выпуска складчин явно обозначить назначение «О событиях в складчинах, когда они станут доступны», не обещать работающие события.
- [ ] Выполнить `pnpm test`, `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`. Добавить browser tests на контролируемых локальных данных: неверный вход, registration activation, Telegram mocked provider callback без обращения к реальным аккаунтам, почта pending/confirmed, reauth и session revoke. Проверять поведение, не строки исходников.

## Task 5: Общая проверка и инструкция подключения

**Files:** F new `docs/auth-security.md`; B new `docs/auth-migration.md`, new `docs/auth-mail.md`. Обновить этот план отметками выполнения и свидетельствами проверок.

- [ ] Выполнить отдельное ревью Go и TypeScript через соответствующих reviewer-агентов, передав конкретный diff и согласованный spec; исправить существенные находки с регрессионными тестами.
- [ ] Проверить end-to-end локально: existing username/password -> новый вход -> добавление/подтверждение почты -> выход на других устройствах; Telegram -> settings -> первый пароль; повторный reset; access после revoke на основном API и Santa owner routes. Не трогать production.
- [ ] Проверить сохранность guest reservations и X-Santa-Token, safe next между origin, работу CSRF с FormData и обязательный запрет чужих действий на сервере.
- [ ] Документировать настройку Yandex Cloud Postbox и отправителя по официальной документации; только имена env и безопасные примеры. Источники: https://yandex.cloud/ru/docs/postbox/operations/send-email и https://yandex.cloud/ru/docs/postbox/operations/check-domain .
- [ ] Документировать release gate для исторических Telegram identities, повторный вход и отсутствие автоматического переноса сомнительных аккаунтов. Отдельно указать отсутствующие проверки: live SMTP, production inventory, delivery/bounce, если их не выполняли.
- [ ] Проверить `git diff --check`, показать `git diff` обеих репозиториев и новые файлы. Не коммитить и не деплоить. Финал содержит фактические изменённые файлы, выполненные проверки и оставшиеся ограничения.

## Граница с последующей реализацией складчин

В этом плане реализуется сохранение добровольного предпочтения писем, а не события ещё не существующих сборов. Следующий план складчин обязан использовать подтверждённую почту для допуска организатора и транзакционную доставку с перепроверкой членства/подписки перед отправкой. Его тесты должны исключать получателя подарка, вышедших участников и раскрытие чужих сумм. Отписка от событий имеет отдельный ограниченный токен и не требует входа; сервисные письма остаются отдельной категорией.

## Состояние исполнения

Реализовано локально 2026-12-10 в текущем чате без коммитов, веток и деплоя. Пять этапов выполнены; серверная логика сосредоточена в `internal/usecase/auth/service.go`, `telegram.go`, `security.go`, хранилище — в `internal/repo/persistent/auth_store.go`, `auth_audit.go`, `auth_mapping.go`. Фактические проверки и ограничения записаны в `docs/auth-security.md`.

В результате ревью анонимный CSRF-контекст отделён от cookie входа; аналитика исключена из страниц аккаунта, URL-токены захватываются до гидратации; добавлены публичное повторное подтверждение и серверное согласие на Telegram-регистрацию. Решения по историческим идентичностям хранятся отдельно от текущих способов входа. Отменённая почтовая доставка защищена от запоздавшего worker через lease.

Удалённая инвентаризация, живая доставка SMTP, облачная настройка, standalone/Docker-упаковка в Linux и production-переключение не выполнялись. События самих складчин остаются отдельным этапом. Оригинальные checkbox-шаги выше сохранены как исходный план; свидетельства исполнения приведены здесь и в инструкции.
