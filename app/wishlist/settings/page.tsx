'use client'

import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Image from 'next/image'
import { prepareAvatar } from '@/lib/prepare-avatar'
import { Loader2, Camera } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { useApiGetMyProfile, useApiUpdateMe } from '@/api/user'
import { useSecuritySettings } from '@/api/auth'
import { useToast } from '@/hooks/use-toast'
import { SecuritySettings } from '@/components/Auth/security-settings'

const schema = z.object({
  displayName: z.string().max(100, 'Не более 100 символов'),
})
type FormData = z.infer<typeof schema>

export default function Page() {
  const { data, isLoading } = useApiGetMyProfile()
  const { data: security } = useSecuritySettings()
  const { mutate, isPending } = useApiUpdateMe()
  const { toast } = useToast()
  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null)
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null)
  const [preparing, setPreparing] = React.useState(false)
  const selection = React.useRef(0)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const user = data?.user

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: '' },
  })

  React.useEffect(() => {
    if (user) {
      form.reset({ displayName: user.displayName ?? '' })
    }
  }, [user, form])

  React.useEffect(() => {
    if (!avatarFile) return
    const url = URL.createObjectURL(avatarFile)
    setAvatarPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [avatarFile])

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    const current = ++selection.current
    setPreparing(true)
    try {
      const prepared = await prepareAvatar(file)
      if (current === selection.current) setAvatarFile(prepared)
    } catch (error) {
      if (current !== selection.current) return
      setAvatarFile(null)
      toast({
        title: 'Не удалось загрузить фото',
        description: error instanceof Error && !(error instanceof DOMException) ? error.message : 'Выберите другое изображение в формате JPG или PNG.',
        variant: 'destructive',
      })
    } finally {
      if (current === selection.current) setPreparing(false)
    }
  }

  const handleSubmit = (data: FormData) => {
    if (!user || preparing || isPending) return
    const fd = new FormData()
    fd.append('display_name', data.displayName)
    if (avatarFile) {
      fd.append('avatar', avatarFile)
    }
    mutate({ data: fd, userId: user.id }, {
      onSuccess: () => {
        toast({ title: 'Профиль обновлён' })
        setAvatarFile(null)
      },
      onError: () => {
        toast({ title: 'Ошибка сохранения', variant: 'destructive' })
      },
    })
  }

  if (isLoading) return null

  const currentAvatar = avatarFile ? avatarPreview : user?.avatar

  return (
    <div className="max-w-md">
      <h2 className="text-title-lg mb-6">Настройки профиля</h2>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
          {/* Avatar */}
          <div className="flex flex-col items-start gap-3">
            <p className="text-body-sm font-medium">Аватар</p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Выбрать фото профиля"
              aria-busy={preparing}
              disabled={isPending}
              className="relative w-20 h-20 rounded-full overflow-hidden bg-muted border-2 border-dashed border-border hover:border-primary transition-colors group"
            >
              {preparing ? <Loader2 className="mx-auto animate-spin" aria-hidden /> : currentAvatar ? (
                <Image unoptimized width={80} height={80} src={currentAvatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-title text-muted-foreground">👤</span>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera size={20} className="text-white" />
              </div>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
              className="hidden"
              onChange={handleAvatarChange}
            />
          </div>

          {/* Display Name */}
          <FormField
            control={form.control}
            name="displayName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Отображаемое имя</FormLabel>
                <FormControl>
                  <Input placeholder="Как тебя показывать в галерее" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {security?.legacyLogin && security.userId === user?.id && <div className="space-y-1.5">
            <p className="text-body-sm font-medium">Логин</p>
            <p className="text-body-sm text-muted-foreground bg-muted rounded-control-lg px-3 py-2">
              {security.legacyLogin}
            </p>
          </div>}

          <Button type="submit" disabled={preparing || isPending || !user}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Сохранить
          </Button>
        </form>
      </Form>
      <div className="mt-10"><SecuritySettings /></div>
    </div>
  )
}
