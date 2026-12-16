'use client'

import { PoolConfig } from '@/components/Gifts/pool-config'
import { giftAmount } from '@/shared/gift-pool'
import { authError } from '@/shared/auth-validation'
import { Switch } from '@/components/ui/switch'

import { useApiCreatePresent, useApiEditPresent } from '@/api/present'
import { ImageUpload, ImageUploadValue } from '@/components/image-upload'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { MultiImageUpload } from '@/components/multi-image-upload'
import { cn } from '@/lib/utils'
import { MAX_PRESENT_DESCRIPTION, Present } from '@/shared/types'
import { giftSuggestions, type RecognizedGift } from '@/shared/gift-screenshot'
import { GiftScreenshot } from './gift-screenshot'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import React from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

// Лимит совпадает с MaxPresentLinks на бэкенде.
const MAX_PRESENT_LINKS = 5

const FormSchema = z.object({
  title: z.string().trim().min(1, { message: 'Как называется подарок?' }),
  // Тот же лимит проверяет бэк — расхождение дало бы ошибку уже после отправки.
  description: z
    .string()
    .max(MAX_PRESENT_DESCRIPTION, { message: `Не больше ${MAX_PRESENT_DESCRIPTION} символов` })
    .optional(),
  link: z
    .string()
    .refine(
      (v) => v === '' || z.string().url().safeParse(v).success,
      { message: 'Некорректный URL' }
    )
    .optional(),
  price: z
    .string()
    .refine((v) => v === '' || !isNaN(parseFloat(v ?? '')), { message: 'Значение не число' })
    .optional(),
  coverUrl: z.string().optional(),
  type: z.enum(['single', 'group', 'multi']),
  images: z.array(z.string()).optional(),
  links: z.array(z.string()).max(MAX_PRESENT_LINKS, { message: `Не больше ${MAX_PRESENT_LINKS} ссылок` }).optional(),
  isMain: z.boolean().optional(),
  poolEnabled: z.boolean(),
  poolTarget: z.string(),
}).superRefine((data, ctx) => {
  if (data.poolEnabled && !giftAmount(data.poolTarget)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['poolTarget'], message: 'Укажите цель от 0,01 до 100 000 000 ₽' })
  }
})

type FormValues = z.infer<typeof FormSchema>

/**
 * Слепок формы для вопроса «закрыть и потерять?». Тип у нового подарка не
 * считаем: переключатель без единого заполненного поля терять не жалко.
 */
const snapshot = (v: Partial<FormValues>, withType: boolean) => JSON.stringify([
  v.title ?? '', v.description ?? '', v.link ?? '', v.price ?? '', v.coverUrl ?? '',
  withType ? v.type : '', v.images ?? [], v.links ?? [], Boolean(v.isMain),
  Boolean(v.poolEnabled), v.poolTarget ?? '',
])

type Props = {
  wishlistId: string
  present?: Present
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Вызывается только на создании: экран подарков показывает тост с отменой. */
  onCreated?: (present: Present) => void
}

export function PresentModal({ wishlistId, present, open, onOpenChange, onCreated }: Props) {
  const isEdit = !!present
  const queryClient = useQueryClient()

  const { mutateAsync: createMutate, isPending: createPending } = useApiCreatePresent(wishlistId)
  const { mutateAsync: editMutate, isPending: editPending } = useApiEditPresent(wishlistId)
  const isPending = createPending || editPending

  const [isImageUploading, setIsImageUploading] = React.useState(false)
  const [scanCover, setScanCover] = React.useState<{ url: string; blob: Blob }>()
  const [askClose, setAskClose] = React.useState(false)
  const initial = React.useRef('')

  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      title: present?.title ?? '',
      description: present?.description ?? '',
      link: present?.link ?? '',
      price: present?.price != null ? String(present.price) : '',
      coverUrl: present?.cover ?? '',
      type: present?.type ?? 'single',
      images: present?.images ?? [],
      links: present?.links ?? [],
      isMain: present?.isMain ?? false,
      poolEnabled: false,
      poolTarget: '',
    },
  })

  const presentType = form.watch('type')
  const links = form.watch('links') ?? []

  React.useEffect(() => () => { if (scanCover) URL.revokeObjectURL(scanCover.url) }, [scanCover])
  React.useEffect(() => { if (!open) setScanCover(undefined) }, [open])

  const applyScreenshot = (gift: RecognizedGift, blob?: Blob) => {
    const current = form.getValues()
    const fields = giftSuggestions(gift, current)
    const options = { shouldDirty: true, shouldValidate: true }
    for (const name of ['title', 'price', 'description', 'link'] as const) {
      if (fields[name]) form.setValue(name, fields[name], options)
    }
    if (blob && !current.coverUrl) {
      const url = URL.createObjectURL(blob)
      setScanCover({ url, blob })
      form.setValue('coverUrl', url, options)
    }
  }

  // Reset form when modal opens or present changes
  React.useEffect(() => {
    if (open) {
      form.reset({
        title: present?.title ?? '',
        description: present?.description ?? '',
        link: present?.link ?? '',
        price: present?.price != null ? String(present.price) : '',
        coverUrl: present?.cover ?? '',
        type: present?.type ?? 'single',
        images: present?.images ?? [],
        links: present?.links ?? [],
        isMain: present?.isMain ?? false,
        poolEnabled: false,
        poolTarget: '',
      })
      initial.current = snapshot(form.getValues(), Boolean(present))
    }
  }, [open, present, form])

  // Крестик, Esc, клик мимо и «Отмена» идут сюда: заполненную форму молча не закрываем.
  const requestClose = () => {
    if (snapshot(form.getValues(), isEdit) !== initial.current) setAskClose(true)
    else onOpenChange(false)
  }

  const onSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['presents', wishlistId] })
    onOpenChange(false)
  }

  async function onSubmit(data: FormValues) {
    form.clearErrors('root')
    const formData = new FormData()
    formData.append('title', data.title)
    if (data.description) formData.append('description', data.description)
    if (data.link) formData.append('link', data.link)
    if (data.price) formData.append('price', data.price)
    if (scanCover && data.coverUrl === scanCover.url) {
      if (data.type !== 'multi') formData.append('file', scanCover.blob, 'gift.jpg')
    } else if (data.coverUrl) formData.append('cover_url', data.coverUrl)
    formData.append('type', data.type)
    formData.append('is_main', String(Boolean(data.isMain)))
    if (data.type === 'multi') {
      formData.append('images', JSON.stringify(data.images ?? []))
      formData.append('links', JSON.stringify((data.links ?? []).filter(Boolean)))
    }

    try {
      if (isEdit && present) {
        await editMutate({ data: formData, id: present.id })
        onSuccess()
      } else {
        if (data.poolEnabled) formData.append('pool_target', String(giftAmount(data.poolTarget)))
        const res = await createMutate(formData)
        onSuccess()
        onCreated?.(res.data)
      }
    } catch (error) {
      form.setError('root', { message: authError(error) })
    }
  }

  return (
    <>
    <Dialog open={open} onOpenChange={next => { if (next) onOpenChange(true); else requestClose() }}>
      {/* На телефоне форма — шторка снизу, как в макете AddGiftMobile. */}
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto max-sm:bottom-0 max-sm:top-auto max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-sheet">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Редактировать подарок' : 'Новый подарок'}</DialogTitle>
        </DialogHeader>

        {isEdit && present && <PoolConfig key={present.id} presentId={present.id} />}
        {/* Форма */}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {open && !isEdit && presentType === 'single' && !isPending && !isImageUploading && (
              <GiftScreenshot hasCover={Boolean(form.watch('coverUrl'))} onApply={applyScreenshot} />
            )}
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Тип подарка</FormLabel>
                  <FormControl>
                    <div className="flex gap-2">
                      {([
                        ['single', 'Обычный'],
                        ['group', 'Групповой'],
                        ['multi', 'Набор'],
                      ] as const).filter(([val]) => val !== 'group' || present?.type === 'group').map(([val, label]) => (
                        <Button
                          key={val}
                          type="button"
                          size="sm"
                          variant={field.value === val ? 'default' : 'outline'}
                          className="grow"
                          onClick={() => field.onChange(val)}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  </FormControl>
                </FormItem>
              )}
            />

            {!isEdit && <section className="space-y-3 rounded-card border bg-muted/30 p-4" aria-label="Доступность складчины">
              <FormField control={form.control} name="poolEnabled" render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-3 space-y-0">
                  <FormLabel className="font-semibold">Можно подарить в складчину</FormLabel>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )} />
              <p className="text-body-sm text-muted-foreground">Друзья смогут объединиться ради большого подарка. Кто участвует и сколько собрали — останется для вас сюрпризом.</p>
              {form.watch('poolEnabled') && <FormField control={form.control} name="poolTarget" render={({ field }) => (
                <FormItem><FormLabel>Цель складчины, ₽</FormLabel><FormControl><Input inputMode="decimal" placeholder="Например, 15000" {...field} /></FormControl><FormMessage /></FormItem>
              )} />}
            </section>}

            {presentType !== 'multi' && (
              <FormField
                control={form.control}
                name="coverUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <ImageUpload
                        key={scanCover?.url}
                        pasteAnywhere
                        label="Фото"
                        previewUrl={field.value}
                        onUploadingChange={setIsImageUploading}
                        onChange={(val: ImageUploadValue | null) => {
                          field.onChange(val?.type === 'url' ? val.value : undefined)
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Название</FormLabel>
                  <FormControl>
                    <Input placeholder="Название подарка" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Цена, ₽</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="any"
                        placeholder="0"
                        value={field.value ?? ''}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {presentType !== 'multi' && (
                <FormField
                  control={form.control}
                  name="link"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ссылка</FormLabel>
                      <FormControl>
                        <Input placeholder="https://..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {presentType === 'multi' && (
              <>
                <MultiImageUpload
                  value={form.watch('images') ?? []}
                  onChange={(urls) => form.setValue('images', urls)}
                  onUploadingChange={setIsImageUploading}
                />
                <div className="space-y-2">
                  <p className="text-body-sm font-medium">Ссылки · {links.length} / {MAX_PRESENT_LINKS}</p>
                  {links.map((_, i) => (
                    <div key={i} className="flex gap-2">
                      <Input
                        placeholder="https://..."
                        aria-label={`Ссылка ${i + 1}`}
                        value={links[i]}
                        onChange={(e) => {
                          const next = [...(form.watch('links') ?? [])]
                          next[i] = e.target.value
                          form.setValue('links', next, { shouldValidate: true })
                        }}
                      />
                      <Button type="button" variant="outline" size="icon"
                        aria-label={`Удалить ссылку ${i + 1}`}
                        onClick={() => {
                          const next = (form.watch('links') ?? []).filter((_, idx) => idx !== i)
                          form.setValue('links', next, { shouldValidate: true })
                        }}>
                        <X size={16} />
                      </Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm"
                    disabled={links.length >= MAX_PRESENT_LINKS}
                    onClick={() => {
                      const current = form.getValues('links') ?? []
                      if (current.length < MAX_PRESENT_LINKS) form.setValue('links', [...current, ''])
                    }}>
                    <Plus size={16} className="mr-1" /> Добавить ссылку
                  </Button>
                  {links.length >= MAX_PRESENT_LINKS && <p className="text-caption text-muted-foreground">Можно добавить до {MAX_PRESENT_LINKS} ссылок. Удалите одну, чтобы добавить другую.</p>}
                  {form.formState.errors.links?.message && <p role="alert" className="text-body-sm text-destructive">{form.formState.errors.links.message}</p>}
                </div>
              </>
            )}

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => {
                const used = field.value?.length ?? 0
                const left = MAX_PRESENT_DESCRIPTION - used
                // Предупреждаем не на самом лимите, а за 20 символов до него:
                // иначе человек упирается в стену на середине мысли.
                const nearLimit = left <= 20

                return (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Описание</FormLabel>
                      <span className={cn(
                        'text-caption tabular-nums',
                        nearLimit ? 'text-warning font-semibold' : 'text-muted-foreground',
                      )}>
                        {used} / {MAX_PRESENT_DESCRIPTION}
                      </span>
                    </div>
                    <FormControl>
                      <Textarea
                        placeholder="Размер, цвет, модель — всё, что поможет не ошибиться"
                        className="resize-none h-[80px]"
                        maxLength={MAX_PRESENT_DESCRIPTION}
                        {...field}
                      />
                    </FormControl>
                    {nearLimit && left >= 0 && (
                      <p className="text-caption text-warning">Осталось {left} символов</p>
                    )}
                    <FormMessage />
                  </FormItem>
                )
              }}
            />

            <button
              type="button"
              aria-pressed={Boolean(form.watch('isMain'))}
              onClick={() => form.setValue('isMain', !form.watch('isMain'))}
              className={cn(
                'flex w-full items-center gap-3 rounded-control-lg border p-3 text-left transition-colors',
                form.watch('isMain') ? 'border-warning/50 bg-warning/5' : 'hover:border-warning/40',
              )}
            >
              <span className={cn('text-title-sm', form.watch('isMain') ? 'text-warning' : 'text-muted-foreground')} aria-hidden>★</span>
              <span>
                <span className="block text-body-sm font-bold">Главная мечта</span>
                <span className="block text-caption text-muted-foreground">Покажем первой и крупнее остальных</span>
              </span>
            </button>

            {form.formState.errors.root?.message && <p role="alert" className="text-body-sm text-destructive">{form.formState.errors.root.message}</p>}
            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="flex-1"
                onClick={requestClose}
              >
                Отмена
              </Button>
              <Button
                type="submit"
                variant="brand"
                size="lg"
                className="flex-1"
                disabled={isPending || isImageUploading}
                loading={isPending}
              >
                {isImageUploading ? 'Загрузка фото…' : isEdit ? 'Сохранить' : 'Добавить'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
    <ConfirmDialog
      open={askClose}
      title={isEdit ? 'Закрыть без сохранения?' : 'Закрыть и не добавлять подарок?'}
      description={isEdit ? 'Изменения в подарке потеряются.' : 'Всё, что вы заполнили, потеряется.'}
      confirmLabel="Закрыть"
      cancelLabel="Вернуться к форме"
      onConfirm={() => { setAskClose(false); onOpenChange(false) }}
      onCancel={() => setAskClose(false)}
    />
    </>
  )
}
