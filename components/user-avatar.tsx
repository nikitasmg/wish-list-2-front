'use client'
import { useApiLogout } from '@/api/user'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import Link from 'next/link'
import { USER_TEMPLATES_ENABLED } from '@/shared/constants'
import { SANTA_LANDING } from '@/shared/santa-route'
import { User } from '@/shared/types'
import { UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import { toast } from '@/hooks/use-toast'
import { authError } from '@/shared/auth-validation'

type Props = {
  user: User
  /**
   * Адрес основного сайта — когда меню стоит вне его (у Санты свой домен):
   * ссылки ведут туда целиком, а после выхода человек остаётся на месте.
   */
  origin?: string
  /** Классы темы для меню и диалога: они рисуются в портале, мимо темы страницы. */
  contentClassName?: string
  /** Свои пункты в начале меню — у Санты это «Мои комнаты». */
  menuStart?: React.ReactNode
};

export const UserAvatar = ({ user, origin, contentClassName, menuStart }: Props) => {
  const [ isConfirmModalOpen, setIsConfirmModalOpen ] = React.useState(false)
  const { mutate: logoutMutate, isPending: loggingOut } = useApiLogout()
  const navigation = useRouter()
  const go = (path: string) => {
    if (origin) window.location.assign(`${origin}${path}`)
    else navigation.push(path)
  }
  const logout = () => {
    logoutMutate(undefined, {
      onSuccess: () => origin ? window.location.reload() : window.location.replace('/login'),
      onError: error => toast({ title: 'Не удалось выйти', description: authError(error), variant: 'destructive' }),
    })
  }

  return (
    <AlertDialog open={isConfirmModalOpen} onOpenChange={setIsConfirmModalOpen}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger aria-label="Мой аккаунт">
          <Avatar>
            {user.avatar && <AvatarImage className="object-cover" src={user.avatar} alt={user.displayName ?? user.username} />}
            <AvatarFallback><UserRound size={18} aria-hidden /></AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className={cn(
            'max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto',
            !origin && 'max-md:min-w-52 max-md:[&_[role=menuitem]]:min-h-11',
            contentClassName,
          )}
        >
          <DropdownMenuLabel>Мой аккаунт</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {menuStart}
          <DropdownMenuItem onClick={() => go('/wishlist')}>Мои вишлисты</DropdownMenuItem>
          {!origin && (
            <>
              <DropdownMenuItem asChild><Link href="/wishlist-for">Шаблоны</Link></DropdownMenuItem>
              {USER_TEMPLATES_ENABLED && <DropdownMenuItem asChild><Link href="/templates">Мои шаблоны</Link></DropdownMenuItem>}
              <DropdownMenuItem asChild><Link href="/how-it-works">Как это работает</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link href="/blog">Блог</Link></DropdownMenuItem>
            </>
          )}
          {/* У самого Санты этот пункт лишний: там меню начинается с «Моих комнат». */}
          {!origin && (
            <DropdownMenuItem asChild>
              <a href={SANTA_LANDING}>Тайный Санта</a>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => go('/wishlist/settings')}>Настройки профиля</DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive dark:text-tone-pink"
            onClick={() => setIsConfirmModalOpen(true)}
          >
            Выйти
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialogContent className={contentClassName}>
        <AlertDialogHeader>
          <AlertDialogTitle>Вы уверены, что хотите выйти?</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={logout} disabled={loggingOut}>Выйти</AlertDialogCancel>
          <AlertDialogAction>Отмена</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
