import { ArrowRight, Cpu, SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { TONES } from '../components/AlertsPanel.tsx'
import { Button, Card, CardHeader, IconButton, cn, inputClass } from '../components/ui.tsx'
import { QUICK_QUESTIONS, coachInsights, type CoachData } from '../lib/coach.ts'
import { useCoach } from '../state/useCoach.ts'
import type { Money } from '../state/useMoney.ts'

export function Coach({ money }: { money: Money }) {
  const { transactions, goal, settings } = money.state
  const data: CoachData = { transactions, goal, monthlyBudget: settings.monthlyBudget, today: money.today }
  const { messages, ask, hasModel } = useCoach(data)
  const [question, setQuestion] = useState('')
  const logRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [messages])

  const submit = (event: SyntheticEvent) => {
    event.preventDefault()
    if (question.trim() === '') return
    void ask(question.trim())
    setQuestion('')
  }

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-12 lg:gap-5">
        <Card className="card-dark lg:sticky lg:top-6 lg:order-2 lg:col-span-5">
          <CardHeader title="Ask about your money" />
          <p data-testid="coach-mode" className="mb-5 flex items-center gap-2 text-sm text-mint">
            <Cpu aria-hidden className="size-4" />
            {hasModel ? 'On-device AI active' : 'Built-in coach, works offline'}
          </p>
          {messages.length > 0 && (
            <ol ref={logRef} aria-live="polite" className="mb-4 max-h-96 space-y-4 overflow-y-auto overscroll-contain">
              {messages.map(({ id, question: asked, answer, fromModel }) => (
                <li key={id} className="space-y-2 text-sm" data-testid="coach-message">
                  <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-mint px-3.5 py-2.5 font-medium break-words text-ink">
                    {asked}
                  </p>
                  <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-white/12 px-3.5 py-2.5 break-words">
                    {answer ?? 'Thinking…'}
                    {answer !== null && fromModel && (
                      <p className="mt-1 text-xs text-white/75">From on-device AI. Check important numbers.</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {QUICK_QUESTIONS.map(({ id, text }) => (
              <Button
                key={id}
                className="bg-white/12 px-4 text-left font-medium text-white ring-0 hover:bg-white/20"
                onClick={() => void ask(text, { preferModel: false })}
              >
                {text}
              </Button>
            ))}
          </div>
          <form onSubmit={submit} className="mt-4 flex gap-2">
            <input
              aria-label="Your question"
              autoComplete="off"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Can I afford ₹500?"
              maxLength={200}
              className={cn(inputClass(), 'flex-1 border-transparent')}
            />
            <IconButton
              type="submit"
              label="Ask"
              disabled={question.trim() === ''}
              className="bg-mint text-ink hover:bg-white disabled:opacity-60"
            >
              <SendHorizontal className="size-5" />
            </IconButton>
          </form>
        </Card>

        <ul className="space-y-3 lg:order-1 lg:space-y-4 lg:col-span-7" data-testid="coach-insights">
          {coachInsights(data).map((insight) => {
            const { icon: Icon, name, ink } = TONES[insight.tone]
            return (
              <li key={insight.id}>
                <Card className="flex gap-3.5">
                  <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-full bg-white', ink)}>
                    <Icon aria-label={name} className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-medium tracking-tight">{insight.title}</h2>
                    <p className="mt-1 text-sm text-muted">{insight.body}</p>
                    <p className="mt-2 flex gap-2 text-sm font-medium">
                      <ArrowRight aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                      {insight.action}
                    </p>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}
