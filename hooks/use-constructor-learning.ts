'use client'

import { useEffect, useRef, useState } from 'react'
import { completeStep, LearningState, LearningStep, observeBlocks, readLearning } from '@/shared/constructor-learning'
import type { Block } from '@/shared/types'

export function useConstructorLearning(wishlistId: string, blocks: Block[], enabled: boolean) {
  const key = `constructor_learning_v1:${wishlistId}`
  const [state, setState] = useState<LearningState | null>(null)
  const previous = useRef(blocks)

  useEffect(() => {
    if (!enabled) return
    let restored = readLearning(null)
    try { restored = readLearning(localStorage.getItem(key)) } catch { /* Storage can be disabled. */ }
    setState(restored)
  }, [enabled, key])

  useEffect(() => {
    if (!enabled) return
    const completed = observeBlocks(previous.current, blocks)
    previous.current = blocks
    setState(current => current ? completed.reduce(completeStep, current) : current)
  }, [blocks, enabled])

  useEffect(() => {
    if (!state) return
    try { localStorage.setItem(key, JSON.stringify(state)) } catch { /* Learning still works in memory. */ }
  }, [key, state])

  const complete = (step: LearningStep) => setState(current => current ? completeStep(current, step) : current)
  const show = (visibility: LearningState['visibility']) => setState(current => current ? { ...current, visibility } : current)
  return { state, complete, show }
}
