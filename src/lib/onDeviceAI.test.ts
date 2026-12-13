import { describe, expect, it, vi } from 'vitest'
import { detectOnDeviceAI, systemPrompt } from './onDeviceAI.ts'

const summary = { balance: 1051 }

describe('detectOnDeviceAI', () => {
  it.each([
    ['nothing', {}],
    ['no scope', null],
    ['a model still to download', { LanguageModel: { availability: async () => 'downloadable' } }],
    ['a half-built API', { LanguageModel: {} }],
    ['an API that throws', { LanguageModel: { availability: () => Promise.reject(new Error('no')) } }],
    ['an unready older API', { ai: { languageModel: { capabilities: async () => ({ available: 'no' }) } } }],
  ])('returns null for %s', async (_, scope) => {
    expect(await detectOnDeviceAI(scope)).toBeNull()
  })

  it('asks the current API, then frees the session', async () => {
    const destroy = vi.fn()
    const create = vi.fn(async () => ({ prompt: async (q: string) => ` Re: ${q} `, destroy }))
    const ask = await detectOnDeviceAI({ LanguageModel: { availability: async () => 'available', create } })
    expect(await ask!('Hi?', summary)).toBe('Re: Hi?')
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ initialPrompts: [{ role: 'system', content: systemPrompt(summary) }] }),
    )
    expect(destroy).toHaveBeenCalledOnce()
  })
  it('asks the older API', async () => {
    const create = vi.fn(async () => ({ prompt: async () => 'ok' }))
    const languageModel = { capabilities: async () => ({ available: 'readily' }), create }
    const ask = await detectOnDeviceAI({ ai: { languageModel } })
    expect(await ask!('Hi?', summary)).toBe('ok')
    expect(create).toHaveBeenCalledWith({ systemPrompt: systemPrompt(summary) })
  })
  it('rejects on a blank answer so the caller can fall back', async () => {
    const create = async () => ({ prompt: async () => '  ' })
    const ask = await detectOnDeviceAI({ LanguageModel: { availability: async () => 'available', create } })
    await expect(ask!('Hi?', summary)).rejects.toThrow()
  })
})

it('grounds the prompt in the figures', () => {
  expect(systemPrompt(summary)).toContain('{"balance":1051}')
})
