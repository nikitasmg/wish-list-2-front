'use client'

import { useGiftRecognitionStatus, useRecognizeGift } from '@/api/present'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { photoSelection, type RecognizedGift } from '@/shared/gift-screenshot'
import { checkImageFile } from '@/shared/image'
import { isAxiosError } from 'axios'
import { ChevronRight, Gift, ImagePlus, ScanLine, Sparkle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import ReactCrop, { type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import styles from './gift-screenshot.module.css'

type Props = {
  hasCover: boolean
  onApply: (gift: RecognizedGift, cover?: Blob) => void
}

const whole: PercentCrop = { unit: '%', x: 0, y: 0, width: 100, height: 100 }

function renderScanner() {
  return (
    <div aria-hidden className={styles.scanner}>
      <div className="absolute inset-0 overflow-hidden">
        <div className={styles.beam}>
          <Sparkle className="absolute right-[18%] top-1/2 size-5 -translate-y-1/2 fill-current" />
          <Sparkle className="absolute left-[12%] top-1/2 size-3 -translate-y-1/2 fill-current" />
        </div>
      </div>
    </div>
  )
}

// Оба шага обрезки работают локально. Отправляем только пиксели внутри рамки, без метаданных.
async function selectedJpeg(image: HTMLImageElement, crop: PercentCrop): Promise<Blob> {
  const width = Math.round(image.naturalWidth * crop.width / 100)
  const height = Math.round(image.naturalHeight * crop.height / 100)
  const scale = Math.min(1, 1920 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  if (Math.min(canvas.width, canvas.height) < 32) throw new Error('Выделите область побольше')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Браузер не смог обработать скриншот')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, Math.round(image.naturalWidth * crop.x / 100), Math.round(image.naturalHeight * crop.y / 100),
    width, height, 0, 0, canvas.width, canvas.height)
  for (const quality of [0.92, 0.78, 0.6]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= 2 * 1024 * 1024) return blob
  }
  throw new Error('Скриншот слишком большой. Уменьшите область выделения')
}

export function GiftScreenshot({ hasCover, onApply }: Props) {
  const [open, setOpen] = useState(false)
  const { data } = useGiftRecognitionStatus()
  if (!open && data?.enabled !== true) return null
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-start border-primary/30 bg-primary/5 hover:bg-primary/10">
          <ScanLine className="text-primary" aria-hidden /> Заполнить по скриншоту
          <ChevronRight className="ml-auto text-primary" aria-hidden />
        </Button>
      </DialogTrigger>
      {open && <ScreenshotDialog hasCover={hasCover} onApply={(gift, cover) => { onApply(gift, cover); setOpen(false) }} onClose={() => setOpen(false)} />}
    </Dialog>
  )
}

function ScreenshotDialog({ hasCover, onApply, onClose }: Props & { onClose: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const request = useRef<AbortController | null>(null)
  const [src, setSrc] = useState('')
  const [ready, setReady] = useState(false)
  const [crop, setCrop] = useState<PercentCrop | undefined>(whole)
  const [gift, setGift] = useState<RecognizedGift>()
  const [busy, setBusy] = useState(false)
  const scanning = busy && !gift
  const [error, setError] = useState('')
  const { mutateAsync } = useRecognizeGift()

  useEffect(() => () => { request.current?.abort() }, [])
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])

  function choose(file: File) {
    if (busy) return
    const problem = checkImageFile(file)
    if (problem) { setError(problem); return }
    setError('')
    setReady(false)
    setGift(undefined)
    setCrop(whole)
    setSrc(URL.createObjectURL(file))
  }

  // Пока открыто распознавание, обычный загрузчик фото не должен перехватывать Ctrl+V.
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const file = Array.from(event.clipboardData?.files ?? []).find(f => f.type.startsWith('image/'))
      if (!file) return
      event.preventDefault()
      event.stopPropagation()
      choose(file)
    }
    window.addEventListener('paste', paste, true)
    return () => window.removeEventListener('paste', paste, true)
  })

  async function submit() {
    if (!image.current || !crop || !ready || request.current) return
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    setBusy(true)
    setError('')
    try {
      const jpeg = await selectedJpeg(image.current, crop)
      if (signal.aborted) return
      if (gift) { onApply(gift, jpeg); return }
      const { data } = await mutateAsync({ image: jpeg, signal })
      if (signal.aborted) return
      setGift(data)
      setReady(false)
      setSrc(URL.createObjectURL(jpeg))
      setCrop(photoSelection(data.photo))
    } catch (e) {
      if (signal.aborted) return
      if (isAxiosError(e)) {
        setError(e.response?.data?.error || 'Распознавание недоступно. Попробуйте позже или заполните поля вручную')
      } else {
        setError(e instanceof Error ? e.message : 'Не удалось подготовить фото')
      }
    } finally {
      request.current = null
      if (!signal.aborted) setBusy(false)
    }
  }

  return (
    <DialogContent className="max-h-[94dvh] max-w-md gap-3 overflow-y-auto rounded-sheet p-5">
      <DialogTitle className="pr-7">{gift ? 'Проверьте подарок' : 'Подарок по скриншоту'}</DialogTitle>
      <DialogDescription className="grid">
        {/* Сохраняем высоту инструкции, чтобы при запуске сканера фото не смещалось. */}
        <span className="col-start-1 row-start-1 aria-hidden:invisible" aria-hidden={scanning}>
          {gift
            ? 'Заполним только пустые поля. Проверьте цену и ссылку перед сохранением.'
            : 'Оставьте в рамке один товар с названием и ценой. Уберите адрес, имя и уведомления. В Cloudflare Workers AI отправим только выделенную область.'}
        </span>
        {scanning && <span className="col-start-1 row-start-1 text-balance">
          Ищем название, цену и другие детали товара. Вы сможете проверить и изменить их перед сохранением.
        </span>}
      </DialogDescription>
      <input type="file" className="hidden" ref={fileInput} accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
        onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) choose(file)
        }} />
      {!src ? (
        <button type="button" aria-label="Выбрать скриншот" aria-describedby="screenshot-hint" onClick={() => fileInput.current?.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) choose(file) }}
          className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-control-lg border-2 border-dashed border-primary/40 bg-primary/5 px-4 text-body-sm hover:border-primary focus-visible:ring-2 focus-visible:ring-ring">
          <ImagePlus className="text-primary" aria-hidden />
          <b>Выбрать скриншот</b>
          <span id="screenshot-hint" className="text-caption text-muted-foreground">До 10 МБ · Можно вставить через Ctrl + V</span>
        </button>
      ) : (
        <>
          {gift && <div className="min-w-0 break-words text-body-sm" role="status">
            <p className="font-bold">{gift.title}{gift.price ? ` · ${gift.price.toLocaleString('ru-RU')} ₽` : ''}</p>
            <p>{gift.description}</p>
            <p className="text-muted-foreground">{[gift.marketplace, gift.article && `Артикул ${gift.article}`].filter(Boolean).join(' · ')}</p>
            {gift.link && <p className="break-all text-caption">{gift.link}</p>}
          </div>}
          {(!gift || !hasCover) && (
            <div aria-busy={scanning} className={`flex items-center justify-center rounded-control-lg bg-muted p-3 ${scanning ? styles.scanning : ''}`}>
              <ReactCrop className="max-h-[42dvh]" crop={crop} onChange={(_, percent) => setCrop(percent)}
                renderSelectionAddon={scanning ? renderScanner : undefined}
                keepSelection disabled={busy} minWidth={16} minHeight={16}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img key={src} ref={image} alt="Скриншот товара" src={src} draggable={false}
                  onLoad={() => setReady(true)} onError={() => { setSrc(''); setError('Не удалось открыть скриншот. Попробуйте JPG или PNG') }} />
              </ReactCrop>
            </div>
          )}
          {gift && !hasCover && <p className="text-caption text-muted-foreground">
            {crop ? 'В рамке — фото для обложки. Границы можно изменить.' : 'Выделите фото для обложки или продолжите без него.'}
          </p>}
        </>
      )}
      {error && <p role="alert" className="text-body-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {!gift && src && !busy && <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>Заменить</Button>}
        {(!src || busy) && <Button type="button" variant={scanning ? 'outline' : 'ghost'} onClick={onClose}>Отмена</Button>}
        {scanning && (
          <div role="status" className="ml-auto flex items-center gap-2 text-body-sm font-bold">
            <Gift aria-hidden className="size-5 text-primary" />
            <span>Распознаём<span className={styles.dots} aria-hidden><i /><i /><i /></span></span>
          </div>
        )}
        {gift && !busy && <Button type="button" variant={hasCover || !crop ? 'default' : 'outline'} onClick={() => onApply(gift)}>
          {hasCover ? 'Заполнить поля' : 'Без фото'}
        </Button>}
        {src && !scanning && (!gift || (!hasCover && crop)) && <Button type="button" onClick={submit} disabled={!ready || !crop || busy}>
          {busy ? <span role="status">Готовим фото…</span> : gift ? 'Заполнить с фото' : 'Распознать'}
        </Button>}
      </div>
    </DialogContent>
  )
}
