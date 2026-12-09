'use client'

import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { BLOCK_CATALOG } from '@/shared/editor-model'
import { slashMatches, slashQuery } from '@/shared/slash-menu'
import { BlockType } from '@/shared/types'
import DOMPurify from 'isomorphic-dompurify'
import { Bold, ChevronDown, Italic, Link2, List, Underline } from 'lucide-react'
import * as React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Редактор форматированного текста блока.
 *
 * Тот же набор тегов, что пропускает TextBlockView на странице гостя:
 * чистим на сохранении, а не только на выдаче. Иначе в базу уезжает мусор,
 * который оставляет contenteditable — <div>, <font>, инлайновые стили, —
 * и текст на странице гостя выглядит не так, как в редакторе.
 */
const ALLOWED_TAGS = ['b', 'strong', 'i', 'em', 'u', 'h2', 'h3', 'p', 'br', 'ul', 'ol', 'li', 'a', 'mark']
const ALLOWED_ATTR = ['href', 'target', 'rel']

/** Сколько знаков в тексте блока: длиннее — уже не абзац, а статья. */
const MAX_TEXT = 2000
const PARAGRAPH_STYLES = { p: 'Обычный', h2: 'Заголовок', h3: 'Подзаголовок' } as const
type ParagraphStyle = keyof typeof PARAGRAPH_STYLES
const EMPTY_FORMAT = { paragraph: 'p' as ParagraphStyle, bold: false, italic: false, underline: false, list: false, mark: false }

function editorRange(editor: HTMLElement, selection = window.getSelection()): Range | null {
  if (!selection?.rangeCount || !editor.contains(selection.anchorNode) || !editor.contains(selection.focusNode)) return null
  return selection.getRangeAt(0)
}

function readFormatting(editor: HTMLElement, range: Range | null) {
  const start = range?.startContainer
  const element = !start || start === editor
    ? editor.children.item(range?.startOffset ?? 0) ?? editor.firstElementChild
    : start instanceof Element ? start : start.parentElement
  const tag = element?.closest('p, h2, h3')?.tagName
  return {
    paragraph: tag === 'H2' ? 'h2' as const : tag === 'H3' ? 'h3' as const : 'p' as const,
    bold: range ? document.queryCommandState('bold') : Boolean(element?.closest('b, strong')),
    italic: range ? document.queryCommandState('italic') : Boolean(element?.closest('i, em')),
    underline: range ? document.queryCommandState('underline') : Boolean(element?.closest('u')),
    list: range ? document.queryCommandState('insertUnorderedList') || document.queryCommandState('insertOrderedList') : Boolean(element?.closest('ul, ol')),
    mark: Boolean(element?.closest('mark')),
  }
}

export function sanitizeRichText(html: string): string {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR })
}

type Props = {
  html: string
  onChange: (html: string) => void
  /** Ctrl/Cmd+Enter — блок следом. */
  onSplit?: () => void
  /** Выбор типа через «/»: блок превращается в выбранный. */
  onConvert?: (type: BlockType) => void
  inPanel?: boolean
  className?: string
}

export function InlineTextEditor({ html, onChange, onSplit, onConvert, inPanel = false, className }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)
  const [paragraphOpen, setParagraphOpen] = useState(false)
  const [formatting, setFormatting] = useState(EMPTY_FORMAT)
  const rememberedRange = useRef<Range | null>(null)
  const [highlight, setHighlight] = useState(0)
  // Форма ссылки: выделение запоминаем до того, как фокус уйдёт в её поле.
  const [link, setLink] = useState<{ url: string; error: boolean } | null>(null)
  const linkRange = useRef<Range | null>(null)

  const syncFormatting = useCallback((fromCaretOnly = false) => {
    const node = ref.current
    if (!node) return
    const range = editorRange(node)
    if (!range && fromCaretOnly) return
    if (range) rememberedRange.current = range.cloneRange()
    const next = readFormatting(node, range)
    setFormatting(previous => (Object.keys(next) as (keyof typeof next)[]).every(key => previous[key] === next[key]) ? previous : next)
  }, [])

  useEffect(() => {
    const onSelection = () => syncFormatting(true)
    document.addEventListener('selectionchange', onSelection)
    return () => document.removeEventListener('selectionchange', onSelection)
  }, [syncFormatting])

  // Меню открывается, только когда «/» — это всё содержимое блока: иначе
  // «ул. Мира 7/2» открывало бы его посреди набора адреса.
  const query = onConvert ? slashQuery(html) : null
  // В меню — те же блоки, что и в библиотеке: дата, таймер и разделитель
  // остались только для чтения старых страниц.
  const matches = query === null ? [] : slashMatches(BLOCK_CATALOG.filter(item => !['date', 'timing', 'divider'].includes(item.type)), query)
  const menuOpen = active && query !== null && matches.length > 0

  // Подсветка возвращается на первый пункт, когда список поменялся: иначе
  // после набора она указывает на строку, которой уже нет.
  useEffect(() => { setHighlight(0) }, [query])

  const pick = (type: BlockType) => {
    // Команда не должна остаться в блоке: convertBlock даёт чистые данные,
    // но поле всё ещё показывает «/мес» до перерисовки.
    if (ref.current) ref.current.innerHTML = ''
    onConvert?.(type)
  }

  // Внешние изменения втягиваем, только когда поле не в фокусе: иначе
  // перерисовка на каждый ввод сбрасывала бы курсор в начало.
  useEffect(() => {
    const node = ref.current
    if (!node || active || paragraphOpen) return
    const clean = sanitizeRichText(html)
    if (node.innerHTML !== clean) {
      node.innerHTML = clean
      rememberedRange.current = null
    }
    syncFormatting()
  }, [html, active, paragraphOpen, syncFormatting])

  const commit = () => {
    const node = ref.current
    if (!node) return
    const clean = sanitizeRichText(node.innerHTML)
    if (clean !== html) onChange(clean)
    syncFormatting()
  }

  const focusEditor = () => {
    const node = ref.current
    if (!node) return
    const range = editorRange(node) ?? rememberedRange.current
    node.focus()
    if (!range || !node.contains(range.commonAncestorContainer)) return
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }

  /**
   * execCommand объявлен устаревшим, но замены для contenteditable без
   * внешнего редактора нет: Selection API умеет читать выделение и не умеет
   * его форматировать. Тянуть ради жирного начертания целый редактор дороже.
   */
  const format = (command: string, value?: string) => {
    focusEditor()
    document.execCommand(command, false, value)
    commit()
  }

  /**
   * Выделение акцентом.
   *
   * Через hiliteColor не выходит: execCommand оборачивает выделение в
   * <span style> или <font>, а чистилка их вырезает — подсветка появлялась
   * и тут же пропадала. Вставляем <mark> руками: этот тег разрешён и на
   * странице гостя, и здесь.
   */
  const applyHighlight = () => {
    const selection = window.getSelection()
    const text = selection?.toString()
    if (!text) return

    const inside = ref.current?.contains(selection!.anchorNode ?? null)
    if (!inside) return

    format('insertHTML', `<mark>${text.replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char] ?? char))}</mark>`)
  }

  const openLink = () => {
    const selection = window.getSelection()
    const inside = selection?.rangeCount && ref.current?.contains(selection.anchorNode)
    linkRange.current = inside ? selection.getRangeAt(0).cloneRange() : null
    ref.current?.focus()
    setLink({ url: '', error: false })
  }

  const applyLink = () => {
    if (!link) return
    const raw = link.url.trim()
    let href = ''
    try {
      // «site.ru» без протокола — тоже ссылка, человек так её и набирает.
      const parsed = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : `https://${raw}`)
      // Только http(s): javascript: в ссылке — это XSS, и чистилка его
      // вырежет, но лучше не давать человеку думать, что ссылка сохранилась.
      if (['http:', 'https:'].includes(parsed.protocol) && parsed.hostname.includes('.')) href = parsed.href
    } catch {
      /* не ссылка — покажем ошибку ниже */
    }
    if (!href) { setLink({ ...link, error: true }); return }
    setLink(null)
    ref.current?.focus()
    if (linkRange.current) {
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(linkRange.current)
    }
    document.execCommand('createLink', false, href)
    commit()
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (menuOpen) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const step = event.key === 'ArrowDown' ? 1 : -1
        setHighlight(current => (current + step + matches.length) % matches.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        pick(matches[highlight].type)
        return
      }
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      ref.current?.blur()
      return
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && onSplit) {
      event.preventDefault()
      commit()
      onSplit()
    }
  }

  const plain = html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')
  const isEmpty = !plain.trim()
  const length = plain.length

  return (
    // В мобильном редакторе меню абзаца остаётся видимым, пока открыто.
    <div
      className={cn('relative', inPanel && 'rounded-control-lg border bg-background')}
      onFocus={() => setActive(true)}
      onBlur={event => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        setActive(false)
        commit()
      }}
    >
      {(active || inPanel || paragraphOpen) && (
        <div role="group" aria-label="Форматирование текста" className={cn('flex items-center gap-0.5 p-1', inPanel
          ? 'flex-wrap rounded-t-control-lg border-b bg-muted/40'
          : 'absolute -top-11 left-0 z-20 rounded-control-lg border bg-popover shadow-float')}>
          <DropdownMenu modal={false} open={paragraphOpen} onOpenChange={open => {
            if (open) syncFormatting(true)
            setParagraphOpen(open)
          }}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Стиль абзаца: ${PARAGRAPH_STYLES[formatting.paragraph]}`}
                className="flex h-control-sm items-center gap-1.5 rounded-tag px-2 text-body-sm font-semibold text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {PARAGRAPH_STYLES[formatting.paragraph]} <ChevronDown size={14} aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              onCloseAutoFocus={event => event.preventDefault()}
              onEscapeKeyDown={event => {
                event.preventDefault()
                setParagraphOpen(false)
                focusEditor()
              }}
            >
              <DropdownMenuRadioGroup value={formatting.paragraph} onValueChange={value => format('formatBlock', value)}>
                {Object.entries(PARAGRAPH_STYLES).map(([value, name]) => (
                  <DropdownMenuRadioItem key={value} value={value}>{name}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {!inPanel && <span className="mx-1 h-5 w-px bg-border" aria-hidden />}
          <ToolbarButton label="Жирный" pressed={formatting.bold} onClick={() => format('bold')}><Bold className="h-4 w-4" /></ToolbarButton>
          <ToolbarButton label="Курсив" pressed={formatting.italic} onClick={() => format('italic')}><Italic className="h-4 w-4" /></ToolbarButton>
          <ToolbarButton label="Подчёркнутый" pressed={formatting.underline} onClick={() => format('underline')}><Underline className="h-4 w-4" /></ToolbarButton>
          {!inPanel && <span className="mx-1 h-5 w-px bg-border" aria-hidden />}
          <ToolbarButton label="Ссылка" onClick={openLink}><Link2 className="h-4 w-4" /></ToolbarButton>
          <ToolbarButton label="Список" pressed={formatting.list} onClick={() => format('insertUnorderedList')}><List className="h-4 w-4" /></ToolbarButton>
          <ToolbarButton label="Выделить акцентом" pressed={formatting.mark || undefined} onClick={applyHighlight}>
            <span className="h-4 w-4 rounded-full bg-primary" />
          </ToolbarButton>
        </div>
      )}

      <div className="relative">
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-label="Текст блока"
          tabIndex={0}
          contentEditable
          suppressContentEditableWarning
          onInput={commit}
          onKeyDown={onKeyDown}
          className={cn(
            'wishlist-prose min-w-0 break-words rounded-control-lg px-3 py-2 outline-none transition-colors focus:cursor-text',
            active ? 'ring-2 ring-primary' : 'ring-1 ring-transparent hover:ring-border',
            inPanel && 'min-h-28 rounded-none text-body-sm focus-visible:ring-inset',
            className,
          )}
        />
        {isEmpty && (
          <p aria-hidden className="pointer-events-none absolute inset-0 px-3 py-2 text-muted-foreground">
            {active ? (onConvert ? 'Начните печатать или нажмите «/», чтобы выбрать тип' : 'Начните печатать') : 'Нажмите, чтобы изменить'}
          </p>
        )}
      </div>

      {active && link && (
        <div className={cn('mt-1 max-w-full space-y-1.5 rounded-control-lg border bg-popover p-2 shadow-float', !inPanel && 'absolute left-0 top-full z-30 w-72')}>
          <div className="flex gap-1.5">
            <input
              autoFocus
              aria-label="Адрес ссылки"
              aria-invalid={link.error}
              placeholder="https://"
              value={link.url}
              onChange={event => setLink({ url: event.target.value, error: false })}
              onKeyDown={event => {
                if (event.key === 'Enter') { event.preventDefault(); applyLink() }
                if (event.key === 'Escape') { event.preventDefault(); setLink(null); ref.current?.focus() }
              }}
              className="h-control-sm min-w-0 flex-1 rounded-tag border border-input bg-background px-2.5 text-body-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring"
            />
            <button
              type="button"
              onClick={applyLink}
              className="h-control-sm shrink-0 rounded-tag bg-primary px-3 text-body-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Готово
            </button>
          </div>
          <p className={cn('px-1 text-caption', link.error ? 'text-destructive' : 'text-muted-foreground')}>
            {link.error ? 'Не похоже на ссылку. Нужен адрес вида site.ru или https://…' : linkRange.current && !linkRange.current.collapsed ? 'Ссылкой станет выделенный текст.' : 'Сначала выделите текст, который станет ссылкой.'}
          </p>
        </div>
      )}

      {menuOpen && (
        <ul
          role="listbox"
          aria-label="Тип блока"
          className={cn('mt-1 max-h-64 max-w-full overflow-y-auto rounded-control-lg border bg-popover p-1 shadow-float', !inPanel && 'absolute left-0 top-full z-30 w-64')}
        >
          {matches.map((item, index) => (
            <li key={item.type}>
              <button
                type="button"
                role="option"
                aria-selected={index === highlight}
                onMouseEnter={() => setHighlight(index)}
                // Клик мышью не должен уводить фокус раньше, чем сработает выбор
                onMouseDown={event => { event.preventDefault(); pick(item.type) }}
                className={cn(
                  'flex w-full items-baseline justify-between gap-3 rounded-control-lg px-3 py-2 text-left text-body-sm',
                  index === highlight ? 'bg-accent text-accent-foreground' : 'text-foreground',
                )}
              >
                <span className="font-medium">{item.label}</span>
                <span className="shrink-0 text-caption text-muted-foreground">{item.group}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {(active || inPanel) && (
        <span className={cn('pointer-events-none text-micro tabular-nums', inPanel ? 'block px-2 py-1 text-right' : 'absolute -bottom-5 right-1', length > MAX_TEXT ? 'text-destructive' : 'text-muted-foreground')}>
          {length} / {MAX_TEXT}
        </span>
      )}
    </div>
  )
}

function ToolbarButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      // Кнопку нажимают мышью, и обычный клик успел бы снять выделение
      // раньше, чем сработает форматирование.
      onMouseDown={event => event.preventDefault()}
      onClick={onClick}
      className={cn('flex size-control-sm items-center justify-center rounded-tag hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', pressed ? 'bg-primary/15 text-primary ring-1 ring-inset ring-primary/40' : 'text-muted-foreground')}
    >
      {children}
    </button>
  )
}
