import { ArrowRight, Cpu, SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { TONES } from '../components/AlertsPanel.tsx'
import { Button, Card, CardHeader, IconButton, PageTitle, Prose, cn, inputClass } from '../components/ui.tsx'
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
      <PageTitle title="Coach">
        <p
          data-testid="coach-mode"
          className={cn(
            'flex items-center gap-2 rounded-full normal-nums px-3 py-1.5 text-sm font-medium',
            hasModel ? 'bg-emerald-50 text-inflow-ink' : 'bg-slate-100 text-muted',
          )}
        >
          <Cpu aria-hidden className="size-4" />
          {hasModel ? 'On-device AI active' : 'Built-in coach, works offline'}
        </p>
      </PageTitle>

      <div className="grid items-start gap-4 lg:grid-cols-12 lg:gap-5">
        <Card className="lg:sticky lg:top-6 lg:order-2 lg:col-span-5">
          <CardHeader title="Ask about your money" />
          {messages.length > 0 && (
            <ol ref={logRef} aria-live="polite" className="mb-4 max-h-96 space-y-4 overflow-y-auto overscroll-contain">
              {messages.map(({ id, question: asked, answer, fromModel }) => (
                <li key={id} className="space-y-2 text-sm" data-testid="coach-message">
                  <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 break-words text-white">
                    <Prose>{asked}</Prose>
                  </p>
                  <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 break-words">
                    {answer === null ? 'Thinking…' : <Prose>{answer}</Prose>}
                    {answer !== null && fromModel && (
                      <p className="mt-1 text-xs text-muted">From on-device AI. Check important numbers.</p>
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
                className="px-3 text-left font-medium"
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
              className={cn(inputClass(), 'flex-1')}
            />
            <IconButton
              type="submit"
              label="Ask"
              disabled={question.trim() === ''}
              className="bg-accent text-white hover:bg-indigo-700 hover:text-white disabled:opacity-50"
            >
              <SendHorizontal className="size-5" />
            </IconButton>
          </form>
        </Card>

        <ul className="space-y-4 lg:order-1 lg:col-span-7" data-testid="coach-insights">
          {coachInsights(data).map((insight) => {
            const { icon: Icon, name, box, ink } = TONES[insight.tone]
            return (
              <li key={insight.id}>
                <Card className="flex gap-3.5">
                  <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', box, ink)}>
                    <Icon aria-label={name} className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-semibold">
                      <Prose>{insight.title}</Prose>
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      <Prose>{insight.body}</Prose>
                    </p>
                    <p className="mt-2 flex gap-2 text-sm font-medium">
                      <ArrowRight aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                      <Prose>{insight.action}</Prose>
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
