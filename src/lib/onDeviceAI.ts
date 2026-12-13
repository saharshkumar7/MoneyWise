/**
 * Optional on-device model built into some versions of Chrome. Nothing leaves
 * the computer and no key is involved. Every step is feature-detected, because
 * most browsers have none of this and the API has changed shape before.
 */

export type AskModel = (question: string, summary: object) => Promise<string>

type Method = (...args: unknown[]) => unknown

const LANGUAGE = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}

function property(target: unknown, key: string): unknown {
  return target !== null && (typeof target === 'object' || typeof target === 'function')
    ? (target as Record<string, unknown>)[key]
    : undefined
}

async function call(target: unknown, key: string, ...args: unknown[]): Promise<unknown> {
  const method = property(target, key)
  if (typeof method !== 'function') throw new TypeError(`${key} is not available`)
  return (method as Method).apply(target, args)
}

export function systemPrompt(summary: object): string {
  return [
    'You are a friendly money coach for a school or college student in India.',
    'Answer in at most 3 short sentences of plain text, using ₹ for money.',
    'Use only the figures in this JSON. If they cannot answer the question, say so. Never invent numbers.',
    'Do not recommend loans, trading or specific investments.',
    JSON.stringify(summary),
  ].join('\n')
}

/** A fresh session per question, so answers always use the latest figures. */
function makeAsk(model: unknown, sessionOptions: (prompt: string) => object): AskModel {
  return async (question, summary) => {
    const session = await call(model, 'create', sessionOptions(systemPrompt(summary)))
    try {
      const answer = await call(session, 'prompt', question)
      if (typeof answer !== 'string' || answer.trim() === '') throw new Error('The model gave no answer')
      return answer.trim()
    } finally {
      if (typeof property(session, 'destroy') === 'function') await call(session, 'destroy')
    }
  }
}

/** Returns null unless a model is already downloaded and ready. Never throws. */
export async function detectOnDeviceAI(scope: unknown): Promise<AskModel | null> {
  try {
    const current = property(scope, 'LanguageModel')
    if (current) {
      if ((await call(current, 'availability', LANGUAGE)) !== 'available') return null
      return makeAsk(current, (content) => ({ ...LANGUAGE, initialPrompts: [{ role: 'system', content }] }))
    }
    const legacy = property(property(scope, 'ai'), 'languageModel')
    if (!legacy || property(await call(legacy, 'capabilities'), 'available') !== 'readily') return null
    return makeAsk(legacy, (prompt) => ({ systemPrompt: prompt }))
  } catch {
    return null
  }
}
