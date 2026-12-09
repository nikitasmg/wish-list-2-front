import type { Block } from './types'

export const LEARNING_STEPS = ['text', 'block', 'preview', 'share'] as const
export type LearningStep = typeof LEARNING_STEPS[number]
export type LearningState = {
  completed: LearningStep[]
  visibility: 'open' | 'collapsed' | 'hidden'
}

export function readLearning(raw: string | null): LearningState {
  try {
    const value = JSON.parse(raw ?? 'null')
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid learning state')
    return {
      completed: Array.isArray(value.completed)
        ? Array.from(new Set<LearningStep>(value.completed.filter((step: unknown) => LEARNING_STEPS.includes(step as LearningStep))))
        : [],
      visibility: ['open', 'collapsed', 'hidden'].includes(value.visibility) ? value.visibility : 'open',
    }
  } catch {
    return { completed: [], visibility: 'open' }
  }
}

export function completeStep(state: LearningState, step: LearningStep): LearningState {
  return state.completed.includes(step) ? state : { ...state, completed: [...state.completed, step] }
}

// Сравниваем только текст существующих блоков: вставка, перенос и оформление
// не должны выдавать себя за редактирование. title относится и к обложке.
function textContent(block: Block) {
  const body = block.type === 'text'
    ? String(block.data.html ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')
    : block.type === 'quote' ? block.data.text ?? '' : ''
  return JSON.stringify([block.title ?? '', body])
}

export function observeBlocks(before: Block[], after: Block[]): LearningStep[] {
  const steps: LearningStep[] = []
  const previous = new Map(before.map(block => [block.id, block]))
  if (after.some(block => !previous.has(block.id) || !['cover', 'wishlist'].includes(block.type))) steps.push('block')
  if (after.some(block => {
    const old = previous.get(block.id)
    return old && old.type === block.type && textContent(old) !== textContent(block)
  })) steps.push('text')
  return steps
}
