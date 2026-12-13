'use client'

import { Menu, Moon, Star, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { useApiGetMyProfile } from '@/api/user'
import { UserAvatar } from '@/components/user-avatar'
import { USER_TEMPLATES_ENABLED } from '@/shared/constants'
import { SANTA_LANDING } from '@/shared/santa-route'
import styles from './landing.module.css'

function NavigationLinks() {
  return (
    <>
      <Link href="/wishlist" prefetch={false}>Мои вишлисты</Link>
      <Link href="/wishlist-for">Шаблоны</Link>
      <a href={SANTA_LANDING}><Star className={styles.gold} fill="currentColor" aria-hidden /> Тайный Санта</a>
      {USER_TEMPLATES_ENABLED && <Link href="/templates">Мои шаблоны</Link>}
    </>
  )
}

export function LandingHeader({ children }: { children: ReactNode }) {
  const { data } = useApiGetMyProfile()
  const { resolvedTheme, setTheme } = useTheme()
  const user = data?.user

  return (
    <header className={`${styles.header} ${styles.wrap}`}>
      {children}
      <nav className={styles.nav} aria-label="Основная навигация">
        <NavigationLinks />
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
        {user ? <UserAvatar user={user} /> : (
          <>
            <Link className={styles.login} href="/login">Войти</Link>
            <Link className={styles.register} href="/registration">Регистрация</Link>
          </>
        )}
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
          <NavigationLinks />
          <Link href="/how-it-works">Как это работает</Link>
          <Link href="/blog">Блог</Link>
          {!user && <Link href="/registration">Зарегистрироваться</Link>}
        </nav>
      </div>
    </header>
  )
}
