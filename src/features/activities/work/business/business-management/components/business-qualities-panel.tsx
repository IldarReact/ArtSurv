'use client'

import { BadgeAlert, BadgeCheck } from 'lucide-react'

import { isRoleFilled } from '@/core/lib/business'
import type { Business, BusinessQualityStrategy } from '@/core/types'
import { Button } from '@/shared/components/button'

interface BusinessQualitiesPanelProps {
  business: Business
  onResolveLegalCase: (qualityId: string, strategy: BusinessQualityStrategy) => void
}

const LEGAL_STRATEGIES: {
  fee: number
  label: string
  strategy: BusinessQualityStrategy
}[] = [
  { fee: 25_000, label: 'Договориться', strategy: 'settle' },
  { fee: 0, label: 'Защищать дело', strategy: 'defend' },
  { fee: 5_000, label: 'Отложить', strategy: 'delay' },
]

export function BusinessQualitiesPanel({
  business,
  onResolveLegalCase,
}: BusinessQualitiesPanelProps) {
  const qualities = business.businessQualities ?? []
  const recentEvents = business.eventsHistory.slice(-5).reverse()

  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6">
      <div className="flex items-center gap-3">
        <BadgeCheck className="h-6 w-6 text-amber-400" />
        <h3 className="text-xl font-bold text-white">Состояние бизнеса</h3>
      </div>

      {qualities.length === 0 ? (
        <p className="text-sm text-white/50">Активных качеств и проблем нет.</p>
      ) : (
        <div className="space-y-3">
          {qualities.map((quality) => {
            const isLegalCase = quality.code === 'legal_case'
            const canResolve = isLegalCase && isRoleFilled(business, 'lawyer')

            return (
              <article
                className="rounded-xl border border-white/10 bg-black/20 p-4"
                key={quality.id}
              >
                <div className="flex items-start gap-3">
                  {quality.kind === 'debuff' ? (
                    <BadgeAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                  ) : (
                    <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-semibold text-white">{quality.title}</h4>
                      <span className="text-xs text-white/50">
                        Осталось кварталов: {quality.remainingQuarters}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-white/60">
                      {isLegalCase
                        ? 'У бизнеса открыто юридическое дело. Для его решения нужен юрист.'
                        : quality.description}
                    </p>
                    {isLegalCase &&
                      (canResolve ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {LEGAL_STRATEGIES.map(({ fee, label, strategy }) => (
                            <Button
                              className="border border-white/10 bg-white/10 text-white hover:bg-white/20"
                              key={strategy}
                              onClick={() => {
                                onResolveLegalCase(quality.id, strategy)
                              }}
                              size="sm"
                              variant="outline"
                            >
                              {label}
                              {fee > 0 && ` · $${fee.toLocaleString()}`}
                            </Button>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-amber-300">
                          Назначьте или наймите юриста, чтобы работать с делом.
                        </p>
                      ))}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {recentEvents.length > 0 && (
        <div className="border-t border-white/10 pt-4">
          <h4 className="mb-3 text-sm font-semibold text-white/70">История событий</h4>
          <ul className="space-y-2">
            {recentEvents.map((event) => (
              <li className="text-sm text-white/60" key={event.id}>
                <span className="mr-2 text-white/40">Квартал {event.turn}:</span>
                <span className="text-white/80">{event.title}</span>
                <span> — {event.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
