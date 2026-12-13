import { useEffect, useRef, useState } from 'react'
import { answerOffline, coachSummary, type CoachData } from '../lib/coach.ts'
import { detectOnDeviceAI, type AskModel } from '../lib/onDeviceAI.ts'

const MODEL_TIMEOUT_MS = 20_000

export interface CoachMessage {
  id: number
  question: string
  /** Null while the on-device model is thinking. */
  answer: string | null
  fromModel: boolean
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The model took too long')), MODEL_TIMEOUT_MS)
    promise.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}

/** Answers with the on-device model when the browser has one, and with the built-in coach otherwise. */
export function useCoach(data: CoachData) {
  const [askModel, setAskModel] = useState<AskModel | null>(null)
  const [messages, setMessages] = useState<CoachMessage[]>([])
  const nextId = useRef(0)

  useEffect(() => {
    let active = true
    void detectOnDeviceAI(window).then((found) => active && setAskModel(() => found))
    return () => {
      active = false
    }
  }, [])

  const ask = async (question: string, { preferModel = true } = {}) => {
    const id = nextId.current++
    const offline = answerOffline(question, data)
    if (!askModel || !preferModel) {
      setMessages((list) => [...list, { id, question, answer: offline, fromModel: false }])
      return
    }
    setMessages((list) => [...list, { id, question, answer: null, fromModel: true }])
    const reply = await withTimeout(askModel(question, coachSummary(data))).then(
      (answer) => ({ answer, fromModel: true }),
      () => ({ answer: offline, fromModel: false }),
    )
    setMessages((list) => list.map((message) => (message.id === id ? { ...message, ...reply } : message)))
  }

  return { messages, ask, hasModel: askModel !== null }
}
