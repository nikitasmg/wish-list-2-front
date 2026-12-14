'use client'
import { useApiGetMyProfile } from '@/api/user'
import { Logo } from '@/components/logo'
import { UserAvatar } from '@/components/user-avatar'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'

import { useRouter } from 'next/navigation'
import { USER_TEMPLATES_ENABLED } from '@/shared/constants'
import { SANTA_LANDING } from '@/shared/santa-route'
import { LayoutList, LayoutTemplate, Star } from 'lucide-react'
import * as React from 'react'

export const Header = () => {
  const { data } = useApiGetMyProfile()
  const user = data?.user
  const navigate = useRouter()
  const [isScrolled, setIsScrolled] = React.useState(false)

  React.useEffect(() => {
    const handler = () => setIsScrolled(window.scrollY > 0)
    window.addEventListener('scroll', handler, { passive: true })
    handler()
    return () => window.removeEventListener('scroll', handler)
  }, [])

  return (
    <header
      className={`sticky top-0 z-50 flex justify-between py-2 items-center px-2 md:px-5 transition-[background-color,border-color] duration-base ${
        isScrolled
          ? 'backdrop-blur-md bg-background/80 border-b border-border/50'
          : ''
      }`}
    >
      <Logo />

      {/* Navigation links */}
      <nav className={user ? 'hidden items-center gap-1 md:flex' : 'flex items-center gap-1'}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate.push('/wishlist')}
          className="gap-1.5"
        >
          <LayoutList size={16} />
          <span className="hidden md:inline">Мои вишлисты</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate.push('/wishlist-for')}
          className="gap-1.5"
        >
          <LayoutTemplate size={16} />
          <span className="hidden md:inline">Шаблоны</span>
        </Button>
        {/* Санта живёт на своём домене — обычная ссылка, не переход роутера. */}
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <a href={SANTA_LANDING} aria-label="Тайный Санта">
            <Star size={16} className="text-tone-gold" fill="currentColor" aria-hidden />
            <span className="hidden md:inline">Тайный Санта</span>
          </a>
        </Button>
        {USER_TEMPLATES_ENABLED && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate.push('/templates')}
            className="gap-1.5"
          >
            <LayoutTemplate size={16} />
            <span className="hidden md:inline">Шаблоны</span>
          </Button>
        )}
      </nav>

      {/* Auth + Theme */}
      <div className="flex gap-2 items-center">
        <ThemeToggle />
        {user ? (
          <UserAvatar user={user} />
        ) : (
          <div className="flex gap-2">
            <Button className="max-w-max" variant="ghost" size="sm" onClick={() => navigate.push('/login')}>
              Войти
            </Button>
            {/* На узком экране регистрация не влезала рядом со входом и
                раздвигала страницу вбок — со входа до неё один шаг. */}
            <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => navigate.push('/registration')}>
              Зарегистрироваться
            </Button>
          </div>
        )}
      </div>
    </header>
  )
}
