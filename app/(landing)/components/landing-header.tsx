'use client'

import { Menu, Moon, Star, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { useApiGetMyProfile } from '@/api/user'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { UserAvatar } from '@/components/user-avatar'
import { USER_TEMPLATES_ENABLED } from '@/shared/constants'
import { MAIN_ORIGIN, SANTA_LANDING, loginUrl, santaHref } from '@/shared/santa-route'
import styles from './landing.module.css'

function NavigationLinks({ santa }: { santa: boolean }) {
  if (santa) return (
    <>
      <a href={`${MAIN_ORIGIN}/wishlist`}>Мои вишлисты</a>
      <Link href={santaHref('/rooms')} prefetch={false}>Мои комнаты</Link>
      <a href="#how">Как играть</a>
    </>
  )
  return (
    <>
      <Link href="/wishlist" prefetch={false}>Мои вишлисты</Link>
      <Link href="/wishlist-for">Шаблоны</Link>
      <a href={SANTA_LANDING}><Star className={styles.gold} fill="currentColor" aria-hidden /> Тайный Санта</a>
      {USER_TEMPLATES_ENABLED && <Link href="/templates">Мои шаблоны</Link>}
    </>
  )
}

export function LandingHeader({ children, santa = false }: { children: ReactNode; santa?: boolean }) {
  const { data } = useApiGetMyProfile()
  const { resolvedTheme, setTheme } = useTheme()
  const user = data?.user
  const login = santa ? loginUrl(SANTA_LANDING) : '/login'
  const registration = santa ? `${MAIN_ORIGIN}/registration?next=${encodeURIComponent(SANTA_LANDING)}` : '/registration'

  return (
    <header className={`${styles.header} ${styles.wrap}`}>
      {children}
      <nav className={styles.nav} aria-label="Основная навигация">
        <NavigationLinks santa={santa} />
      </nav>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.theme}
          aria-label="Переключить тему"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        >
          <Sun className={styles.sun} aria-hidden />
          <Moon className={styles.moon} aria-hidden />
        </button>
        {user ? (
          <UserAvatar
            user={user}
            origin={santa ? MAIN_ORIGIN : undefined}
            menuStart={santa && (
              <DropdownMenuItem asChild>
                <Link href={santaHref('/rooms')} prefetch={false}>Мои комнаты</Link>
              </DropdownMenuItem>
            )}
          />
        ) : (
          <>
            <Link className={styles.login} href={login}>Войти</Link>
            <Link className={styles.register} href={registration}>Регистрация</Link>
            <button type="button" className={styles.menuButton} aria-label="Меню" popoverTarget="landing-menu">
              <Menu aria-hidden />
            </button>
            <nav
              id="landing-menu"
              className={styles.menu}
              popover="auto"
              aria-label="Мобильная навигация"
              onClick={event => event.currentTarget.hidePopover()}
            >
              <NavigationLinks santa={santa} />
              {santa ? <a href="#questions">Частые вопросы</a> : <Link href="/how-it-works">Как это работает</Link>}
              <Link href={santa ? `${MAIN_ORIGIN}/blog/secret-santa` : '/blog'}>Блог</Link>
              <Link href={registration}>Зарегистрироваться</Link>
            </nav>
          </>
        )}
      </div>
    </header>
  )
}
