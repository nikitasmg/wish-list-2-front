'use client'

import { BlockContent } from '@/app/s/[shortId]/components/blocks/block-renderer'
import { blockIcon } from '@/app/wishlist/components/constructor/block-icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { BLOCK_CATALOG, LibraryItem, libraryBlock } from '@/shared/editor-model'
import {
  Layout,
  RowView,
  addToCell,
  columnTemplate,
  duplicateBlock,
  insertRow,
  layoutRows,
  nudge,
  ratioShare,
  readingOrder,
  replaceBlock,
  snapRatio,
  updateRow,
} from '@/shared/layout'
import { isEmptyBlock } from '@/shared/block-data'
import { Block, Present, RowRatio, Wishlist } from '@/shared/types'
import { useDraggable, useDroppable, useDndContext } from '@dnd-kit/core'
import { ArrowDown, ArrowUp, Columns2, Copy, Ellipsis, Grip, Lock, Plus, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { InsertButton } from './insert-menu'
import type { PracticeDrop } from './constructor-practice'
import styles from './block-canvas.module.css'

export type Selection = { kind: 'block'; id: string } | { kind: 'row'; index: number } | null

/** Данные перетаскивания: что тянут и куда отпускают. */
export type DragData = { blockId: string }
export type DropData =
  | { kind: 'gap'; at: number }
  | { kind: 'side'; target: string; side: 'left' | 'right' }
  | { kind: 'cell'; row: number; col: number }

export const GAP_PX: Record<string, number> = { s: 16, m: 28, l: 44, '': 28 }

type Props = {
  wishlist: Wishlist
  layout: Layout
  presents: Present[]
  selection: Selection
  phone: boolean
  practiceSelection?: string
  practiceDrop?: PracticeDrop
  schemeClass?: string
  schemeStyle?: React.CSSProperties
  onSelect: (selection: Selection) => void
  onLayout: (layout: Layout, key?: string) => void
  onRemove: (blockId: string) => void
  /** «Добавить подарки» в блоке вишлиста: уводит в раздел «Подарки» с открытой формой. */
  onAddGifts: () => void
}

/**
 * Холст конструктора.
 *
 * Показывает страницу, а не форму: блок выглядит так, как его увидит гость, а
 * управление появляется только у выделенного. Между рядами — «+» для вставки,
 * блок тянется за любую точку: между рядами — встанет отдельным рядом, у
 * бокового края другого блока — соберёт с ним ряд.
 */
export function BlockCanvas(props: Props) {
  const { layout, phone, onLayout, onSelect } = props
  const rows = layoutRows(layout)
  const { active } = useDndContext()
  const dragging = Boolean(active)

  // Новый блок может встать за краем экрана — подводим к нему холст. Блок,
  // вернувшийся по «Отменить», не выделен и холст не двигает.
  const known = useRef(new Set(layout.blocks.map(block => block.id)))
  const selectedId = props.selection?.kind === 'block' ? props.selection.id : null
  const selectedRow = props.selection?.kind === 'row'
    ? props.selection.index
    : layout.blocks.find(block => block.id === selectedId)?.row
  const practiceSourceRow = layout.blocks.find(block => block.id === props.practiceDrop?.sourceId)?.row
  useEffect(() => {
    const added = layout.blocks.filter(block => !known.current.has(block.id))
    known.current = new Set(layout.blocks.map(block => block.id))
    if (added.length !== 1 || added[0].id !== selectedId) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.querySelector(`[data-block-id="${CSS.escape(added[0].id)}"]`)?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
  }, [layout.blocks, selectedId])

  const label = (block?: Block | null) => block ? (block.caption || BLOCK_CATALOG.find(c => c.type === block.type)?.label || 'блок') : ''
  const gapHint = (at: number) => {
    const above = rows[at - 1]?.cells.find(Boolean)
    const below = rows[at]?.cells.find(Boolean)
    if (above && below) return `Вставится между «${label(above)}» и «${label(below)}»`
    if (above) return `Вставится в конец страницы, после «${label(above)}»`
    return below ? `Вставится в начало, перед «${label(below)}»` : 'Первый блок страницы'
  }

  const insert = (item: LibraryItem, at: number) => {
    const block = libraryBlock(item)
    onLayout(insertRow(layout, at, block))
    onSelect({ kind: 'block', id: block.id })
  }

  // Лист страницы на подложке, со скруглением сверху — как в макете.
  const sheet = cn(
    'wishlist-page min-h-full rounded-t-card border border-b-0 bg-background text-foreground shadow-overlay',
    phone ? 'mx-auto w-[390px] max-w-full px-4 pb-6 pt-9' : 'mx-auto w-full max-w-[880px] px-8 py-10',
  )

  return (
    <div
      data-tour="block-canvas"
      className="min-h-0 flex-1 overflow-y-auto bg-muted/50 px-4 pt-6"
      onClick={e => { if (e.target === e.currentTarget) onSelect(null) }}
    >
      <div className={cn(sheet, props.schemeClass)} style={props.schemeStyle}>
        {phone ? (
          // На телефоне ряды встают друг под другом, в порядке чтения.
          <div className="space-y-9">
            {readingOrder(layout).map(block => (
              <div className="relative" key={block.id}>
                {block.id === selectedId && (
                  <div className="absolute inset-x-0 bottom-full z-10 mb-1">
                    <BlockControls {...props} block={block} />
                  </div>
                )}
                <CanvasBlock {...props} block={block} draggable={false} />
              </div>
            ))}
            {!layout.blocks.length && <EmptyPage {...props} onInsert={item => insert(item, 0)} />}
          </div>
        ) : (
          <div>
            {rows.map(row => (
              <React.Fragment key={row.index}>
                <Gap at={row.index} dragging={dragging} hint={gapHint(row.index)} atEdge={row.index === selectedRow || row.index === practiceSourceRow} {...props} onInsert={item => insert(item, row.index)} />
                <CanvasRow {...props} row={row} dragging={dragging} />
              </React.Fragment>
            ))}
            {rows.length > 0 && <Gap at={rows.length} dragging={dragging} hint={gapHint(rows.length)} {...props} onInsert={item => insert(item, rows.length)} last />}
            {!rows.length && <EmptyPage {...props} onInsert={item => insert(item, 0)} />}
          </div>
        )}
      </div>
    </div>
  )
}

function EmptyPage(props: Props & { onInsert: (item: LibraryItem) => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed py-16 text-center text-muted-foreground">
      <p className="text-body-sm">Страница пустая. Добавьте первый блок.</p>
      <InsertButton hint="Первый блок страницы" {...props} onInsert={props.onInsert} />
    </div>
  )
}

/** Промежуток между рядами: «+» при наведении и цель для переноса. */
function Gap({ at, dragging, hint, last, atEdge, onInsert, ...props }: Props & { at: number; dragging: boolean; hint: string; last?: boolean; atEdge?: boolean; onInsert: (item: LibraryItem) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `gap-${at}`, data: { kind: 'gap', at } satisfies DropData })
  return (
    // В промежутке помещается панель, поэтому выбор блока не меняет высоту ряда.
    <div className={cn('group/gap relative flex items-center justify-center', last ? 'h-14' : 'h-9')}>
      {/* Цель шире самого промежутка: в узкую полоску на ходу трудно попасть. */}
      <div ref={setNodeRef} className={cn('absolute inset-x-0', dragging ? '-inset-y-5' : 'inset-y-0')} />
      <div className={cn(
        'absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full transition-colors',
        isOver ? 'bg-primary' : 'bg-transparent',
      )} />
      {!dragging && (
        <div className={cn('transition-opacity', atEdge ? 'absolute -left-8 top-1/2 z-10 -translate-y-1/2' : 'relative', last ? 'opacity-60 hover:opacity-100' : 'opacity-0 group-hover/gap:opacity-100 hover:opacity-100 focus-within:opacity-100')}>
          <InsertButton hint={hint} {...props} onInsert={onInsert} />
        </div>
      )}
    </div>
  )
}

function CanvasRow(props: Props & { row: RowView; dragging: boolean }) {
  const { row, layout, selection, onSelect, onLayout, dragging } = props
  const gridRef = useRef<HTMLDivElement>(null)
  const columns = row.settings.columns ?? 1
  const rowSelected = selection?.kind === 'row' && selection.index === row.index
  const selectedBlock = selection?.kind === 'block' ? row.cells.find(cell => cell?.id === selection.id) : null
  const guidedSource = row.cells.some(cell => cell && cell.id === props.practiceDrop?.sourceId)
  const [liveRatio, setLiveRatio] = useState<RowRatio | null>(null)
  const settings = liveRatio ? { ...row.settings, ratio: liveRatio } : row.settings
  const tracks = {
    gridTemplateColumns: columnTemplate(settings),
    columnGap: GAP_PX[row.settings.gap ?? ''],
  }

  return (
    <div className={cn('group/row relative rounded-card', rowSelected && 'outline outline-2 outline-offset-8 outline-primary')}>
      {selectedBlock && !guidedSource && !dragging && (
        <div className="pointer-events-none absolute inset-x-0 bottom-full z-10 mb-1 grid" style={tracks}>
          <div
            className={cn('pointer-events-auto min-w-0', columns === 1 && selectedBlock.width === 'narrow' && 'mx-auto w-full max-w-[560px]')}
            style={{ gridColumn: selectedBlock.col + 1 }}
          >
            <BlockControls {...props} block={selectedBlock} showRow={columns > 1} />
          </div>
        </div>
      )}
      {columns > 1 && !selectedBlock && !guidedSource && !dragging && (
        <button
          type="button"
          onClick={() => onSelect({ kind: 'row', index: row.index })}
          className={cn(
            'absolute bottom-full left-0 z-10 mb-1 flex items-center gap-1 rounded-control-lg px-2 py-0.5 text-micro font-bold transition-opacity',
            rowSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100',
          )}
        >
          <Columns2 size={12} aria-hidden />
          Ряд · {columns} {columns === 1 ? 'колонка' : 'колонки'}
        </button>
      )}
      <div
        ref={gridRef}
        className="relative grid"
        style={{
          ...tracks,
          alignItems: row.settings.height === 'equal' ? 'stretch' : 'start',
        }}
      >
        {row.cells.map((block, col) => block
          ? <CanvasBlock key={block.id} {...props} block={block} draggable alone={columns === 1} equal={row.settings.height === 'equal'} />
          : <EmptyCell key={`empty-${col}`} {...props} rowIndex={row.index} col={col} />)}

        {columns === 2 && !dragging && (
          <Splitter
            gridRef={gridRef}
            ratio={settings.ratio}
            onLive={setLiveRatio}
            onCommit={ratio => { setLiveRatio(null); onLayout(updateRow(layout, row.index, { ratio })) }}
          />
        )}
      </div>
    </div>
  )
}

/**
 * Разделитель колонок: тянется мышью и прилипает к 1:2, 1:1, 2:1. Подпись с
 * пропорцией видна, пока тянешь.
 */
function Splitter({ gridRef, ratio, onLive, onCommit }: {
  gridRef: React.RefObject<HTMLDivElement | null>
  ratio?: RowRatio
  onLive: (ratio: RowRatio | null) => void
  onCommit: (ratio: RowRatio) => void
}) {
  const [active, setActive] = useState(false)
  const share = ratioShare(ratio)
  const shown = ratio && ratio !== '1:1:1' ? ratio : '1:1'

  const onPointerDown = (event: React.PointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const grid = gridRef.current
    if (!grid) return
    setActive(true)
    const rect = grid.getBoundingClientRect()
    let last: RowRatio = shown as RowRatio
    const move = (e: PointerEvent) => {
      last = snapRatio((e.clientX - rect.left) / rect.width)
      onLive(last)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setActive(false)
      onCommit(last)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Пропорции колонок"
      aria-valuetext={shown.replace(':', ' : ')}
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      onKeyDown={e => {
        const order: RowRatio[] = ['1:2', '1:1', '2:1']
        const index = order.indexOf(shown as RowRatio)
        if (e.key === 'ArrowLeft' && index > 0) onCommit(order[index - 1])
        if (e.key === 'ArrowRight' && index < 2) onCommit(order[index + 1])
      }}
      onPointerDown={onPointerDown}
      className="group/split absolute inset-y-0 z-20 flex w-4 -translate-x-1/2 cursor-col-resize items-center justify-center focus-visible:outline-none"
      style={{ left: `${share * 100}%` }}
    >
      <span className={cn(
        'h-full w-0.5 rounded-full transition-colors',
        active ? 'bg-primary' : 'bg-transparent group-hover/row:bg-primary/40 group-focus-visible/split:bg-primary',
      )} />
      {active && (
        <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-control-lg bg-primary px-2 py-0.5 text-caption font-extrabold text-primary-foreground">
          {shown.replace(':', ' : ')}
        </span>
      )}
    </div>
  )
}

function EmptyCell(props: Props & { rowIndex: number; col: number }) {
  const { rowIndex, col, layout, onLayout, onSelect } = props
  const { setNodeRef, isOver } = useDroppable({ id: `cell-${rowIndex}-${col}`, data: { kind: 'cell', row: rowIndex, col } satisfies DropData })
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[120px] items-center justify-center rounded-card border border-dashed transition-colors',
        isOver ? 'border-primary bg-primary/5' : 'border-border',
      )}
    >
      <InsertButton
        hint="Встанет в пустую колонку"
        {...props}
        onInsert={item => {
          const block = libraryBlock(item)
          onLayout(addToCell(layout, rowIndex, col, block))
          onSelect({ kind: 'block', id: block.id })
        }}
      />
    </div>
  )
}

/** Боковая цель: отпустить у края блока — встать рядом с ним. */
function SideTarget({ block, side, guided }: { block: Block; side: 'left' | 'right'; guided?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `side-${block.id}-${side}`,
    data: { kind: 'side', target: block.id, side } satisfies DropData,
  })
  return (
    <div
      ref={setNodeRef}
      className={cn('absolute inset-y-0 z-20 w-12', side === 'left' ? '-left-3' : '-right-3')}
    >
      {(isOver || guided) && <div className={cn('absolute inset-y-2 rounded-full bg-primary', side === 'left' ? 'left-2' : 'right-2', guided && isOver ? 'w-2 ring-2 ring-background' : 'w-1')} />}
    </div>
  )
}

const ASPECTS: [string, number][] = [['21:9', 9 / 21], ['16:9', 9 / 16], ['4:3', 3 / 4], ['1:1', 1], ['4:5', 5 / 4], ['3:4', 4 / 3]]

/** Пропорция по отношению высоты к ширине — ближайшая из списка. */
export function snapAspect(heightToWidth: number): string {
  return ASPECTS.reduce((best, a) => (Math.abs(a[1] - heightToWidth) < Math.abs(best[1] - heightToWidth) ? a : best))[0]
}

function CanvasBlock(props: Props & { block: Block; draggable: boolean; alone?: boolean; equal?: boolean }) {
  const { block, layout, selection, onSelect, onLayout, onAddGifts, wishlist, presents, draggable, alone, equal } = props
  const selected = selection?.kind === 'block' && selection.id === block.id
  const practiceSelectable = props.practiceSelection === block.id
  const practiceSource = props.practiceDrop?.sourceId === block.id
  const practiceDestination = props.practiceDrop?.targetId === block.id
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: block.id,
    data: { blockId: block.id } satisfies DragData,
    disabled: !draggable,
  })
  const { active } = useDndContext()
  const bodyRef = useRef<HTMLDivElement>(null)
  const [liveAspect, setLiveAspect] = useState<string | null>(null)

  const info = BLOCK_CATALOG.find(b => b.type === block.type)
  const emptyText = block.type === 'text' && !block.data.imageUrl && !String(block.data.html || block.data.content || '').trim()
  const secretDate = block.revealAt ? new Date(block.revealAt) : null
  const resizable = (block.type === 'media' || (block.type === 'cover' && block.view === 'photo'))
  const defaultAspect = block.type === 'media' && block.view === 'row' ? '4:5' : '16:9'
  const aspect = liveAspect ?? (typeof block.data.aspect === 'string' ? block.data.aspect || defaultAspect : defaultAspect)
  const aspectIndex = Math.max(0, ASPECTS.findIndex(([value]) => value === aspect))

  // Перенос начинается с любой точки блока, кроме живых элементов управления.
  const pointerDown = (event: React.PointerEvent) => {
    const target = event.target as Element
    if (target.closest('input, textarea, button, [role="slider"], a')) return
    listeners?.onPointerDown?.(event)
  }

  const startResize = (event: React.PointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const node = bodyRef.current
    const frame = node?.querySelector('[data-media-frame]') ?? node
    const rect = frame?.getBoundingClientRect()
    if (!rect?.width) return
    let last = aspect
    const move = (e: PointerEvent) => {
      last = snapAspect((rect.height + e.clientY - event.clientY) / rect.width)
      setLiveAspect(last)
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cleanup)
      setLiveAspect(null)
    }
    const up = () => {
      cleanup()
      if (last !== aspect) onLayout(replaceBlock(layout, { ...block, data: { ...block.data, aspect: last } }))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cleanup)
  }

  const shown = liveAspect ? { ...block, data: { ...block.data, aspect: liveAspect } } : block

  return (
    <article
      ref={setNodeRef}
      {...attributes}
      onPointerDown={draggable ? pointerDown : undefined}
      tabIndex={practiceSelectable ? 0 : -1}
      onKeyDown={practiceSelectable ? event => {
        if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        onSelect({ kind: 'block', id: block.id })
      } : undefined}
      data-block-id={block.id}
      aria-roledescription="блок"
      aria-label={block.caption || info?.label}
      className={cn(
        'group/block relative min-w-0 rounded-card',
        // Блок остаётся на месте и тускнеет: место под ним не схлопывается.
        isDragging && 'opacity-40',
        equal && 'h-full',
        draggable && 'cursor-grab active:cursor-grabbing',
        selected ? 'outline outline-2 outline-offset-4 outline-primary' : 'outline outline-1 outline-offset-4 outline-transparent hover:outline-border',
        block.hidden && 'opacity-50',
        alone && block.width === 'narrow' && 'mx-auto w-full max-w-[560px]',
        practiceSelectable && 'outline-2 outline-dashed outline-ring',
        practiceSource && !active && 'outline outline-2 outline-offset-4 outline-primary',
      )}
    >
      {practiceSource && (
        <span data-practice-grip className={cn('absolute bottom-full left-0 z-20 mb-1 flex h-control-sm max-w-full cursor-grab select-none items-center gap-1 rounded-control bg-primary px-2.5 text-caption font-bold text-primary-foreground shadow-float', active && 'invisible')}>
          <Grip size={14} aria-hidden />Тяните отсюда
        </span>
      )}
      {practiceDestination && (
        <span data-practice-drop aria-hidden className={cn('pointer-events-none absolute -right-1 z-20 h-9 w-1 rounded-full bg-primary', props.practiceDrop?.edge === 'bottom' ? 'bottom-3' : 'top-3')} />
      )}
      {active && active.id !== block.id && draggable && (
        <>
          <SideTarget block={block} side="left" />
          <SideTarget block={block} side="right" guided={practiceDestination && active.id === props.practiceDrop?.sourceId} />
        </>
      )}

      <div ref={bodyRef} onClick={() => onSelect({ kind: 'block', id: block.id })}>
        <div className="pointer-events-none select-none" inert>
          {block.revealAt && (
            <div className="mb-2 flex items-center gap-1.5 text-caption font-semibold text-muted-foreground">
              <Lock size={12} aria-hidden /> Гости увидят после {secretDate?.toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
          {isEmptyBlock(block) && block.type !== 'location'
            ? <div className="flex min-h-[96px] items-center justify-center rounded-card border border-dashed text-body-sm text-muted-foreground">{block.caption || info?.label}: пусто — заполните справа</div>
            : <BlockContent block={{ ...shown, hidden: false, revealAt: null }} wishlist={wishlist} presents={presents} preview />}
          {emptyText && <p className="flex min-h-control items-center rounded-control border border-dashed px-3 text-body-sm text-muted-foreground">Добавьте текст в настройках блока</p>}
          {/* «Место» пустым выглядит так же, как у гостя, — отличается только подсказка владельцу. */}
          {isEmptyBlock(block) && block.type === 'location' && (
            <p className="mt-2 text-caption text-muted-foreground">Так блок видят гости, пока место не указано. Название или адрес — справа.</p>
          )}
        </div>
        {/* Кнопка только для владельца в редакторе: у гостя и в предпросмотре её нет. */}
        {block.type === 'wishlist' && (
          <button
            type="button"
            onClick={event => { event.stopPropagation(); onAddGifts() }}
            className="mt-4 flex h-control w-full items-center justify-center gap-2 rounded-control-lg border border-dashed border-primary/50 text-label font-semibold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus size={16} aria-hidden />Добавить подарки
          </button>
        )}
      </div>

      {selected && resizable && !isDragging && (
        <div
          role="slider"
          tabIndex={0}
          aria-label="Высота блока"
          aria-valuetext={aspect}
          aria-valuenow={aspectIndex}
          aria-valuemin={0}
          aria-valuemax={ASPECTS.length - 1}
          onPointerDown={startResize}
          onKeyDown={event => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            const next = ASPECTS[aspectIndex + (event.key === 'ArrowUp' ? -1 : 1)]?.[0]
            if (next) onLayout(replaceBlock(layout, { ...block, data: { ...block.data, aspect: next } }))
          }}
          className="absolute -bottom-3 left-1/2 z-20 flex -translate-x-1/2 cursor-ns-resize flex-col items-center gap-1"
        >
          <span className="h-1.5 w-12 rounded-full bg-primary" />
          <span className="whitespace-nowrap rounded-control-lg bg-primary px-2 py-0.5 text-micro font-bold text-primary-foreground">
            Высота · {aspect.replace(':', ' : ')} — потяните за край
          </span>
        </div>
      )}
    </article>
  )
}

function BlockControls({ block, layout, onLayout, onRemove, onSelect, showRow }: Pick<Props, 'layout' | 'onLayout' | 'onRemove' | 'onSelect'> & {
  block: Block
  showRow?: boolean
}) {
  const info = BLOCK_CATALOG.find(item => item.type === block.type)
  const viewName = info?.views?.find(([value]) => value === block.view)?.[1]
  const Icon = blockIcon(block.type)
  const revealDate = block.revealAt ? new Date(block.revealAt).toLocaleDateString('ru', { day: '2-digit', month: '2-digit' }) : null
  const label = [info?.label ?? 'Старый блок', viewName, block.hidden && 'скрыт', revealDate && `скрыт до ${revealDate}`].filter(Boolean).join(' · ')
  const actions = [
    { label: 'Выше (Alt+↑)', Icon: ArrowUp, run: () => onLayout(nudge(layout, block.id, -1)) },
    { label: 'Ниже (Alt+↓)', Icon: ArrowDown, run: () => onLayout(nudge(layout, block.id, 1)) },
    { label: 'Дублировать блок', Icon: Copy, run: () => onLayout(duplicateBlock(layout, block.id)) },
    { label: 'Удалить блок (Backspace)', Icon: Trash2, run: () => onRemove(block.id), destructive: true },
  ]
  if (showRow) actions.unshift({ label: 'Настроить ряд', Icon: Columns2, run: () => onSelect({ kind: 'row', index: block.row }) })

  return (
    <div role="group" aria-label="Управление блоком" className={cn(styles.controls, 'flex h-control-sm items-center justify-between gap-1')}>
      <span title={label} className="flex min-w-0 items-center gap-1 rounded-control bg-muted px-1 py-1 text-caption font-semibold text-foreground">
        <Icon size={13} className={cn(styles.blockIcon, 'shrink-0 text-primary')} aria-hidden />
        <span className="truncate">{label}</span>
      </span>
      <div className={cn(styles.inlineActions, 'shrink-0 gap-0.5 rounded-control border bg-popover p-0.5 text-popover-foreground')}>
        {actions.map(({ label: actionLabel, Icon: ActionIcon, run, destructive }) => (
          <ToolbarButton key={actionLabel} label={actionLabel} onClick={run} destructive={destructive}><ActionIcon size={14} aria-hidden /></ToolbarButton>
        ))}
      </div>
      <div className={cn(styles.compactActions, 'shrink-0')}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Действия с блоком" className="flex h-7 w-7 items-center justify-center rounded-control border bg-popover text-popover-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Ellipsis size={15} aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {actions.map(({ label: actionLabel, Icon: ActionIcon, run, destructive }) => (
              <DropdownMenuItem key={actionLabel} onSelect={run} className={cn(destructive && 'text-destructive focus:text-destructive')}>
                <ActionIcon size={14} aria-hidden />{actionLabel}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

function ToolbarButton({ label, onClick, destructive, children }: {
  label: string
  onClick: () => void
  destructive?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={e => { e.stopPropagation(); onClick() }}
      className={cn(
        'flex h-6 w-6 items-center justify-center rounded-tag text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        destructive && 'hover:text-destructive',
      )}
    >
      {children}
    </button>
  )
}
