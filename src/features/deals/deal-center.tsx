'use client'

import { Handshake, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import {
  getMyConnectionId,
  getOnlinePlayers,
  isMultiplayerActive,
  subscribeToPresenceChanges,
} from '@/core/lib/multiplayer'
import type { OnlinePlayer } from '@/core/lib/multiplayer/multiplayer.types'
import { useGameStore } from '@/core/model/store'
import type { EmployeeRole } from '@/core/types/business.types'
import type { DealSide, DealTerm, PlayerDeal } from '@/core/types/deal.types'

const EMPLOYEE_ROLES: EmployeeRole[] = [
  'manager',
  'salesperson',
  'accountant',
  'marketer',
  'technician',
  'worker',
  'lawyer',
  'hr',
  'cook',
  'warehouse',
  'cleaner',
  'ad_manager',
  'content_creator',
]

const ROLE_LABELS: Record<EmployeeRole, string> = {
  accountant: 'Бухгалтер',
  ad_manager: 'Менеджер по рекламе',
  cleaner: 'Уборщик',
  content_creator: 'Контент-мейкер',
  cook: 'Повар',
  hr: 'HR-менеджер',
  lawyer: 'Юрист',
  manager: 'Управляющий',
  marketer: 'Маркетолог',
  salesperson: 'Продавец',
  technician: 'Техник',
  warehouse: 'Склад',
  worker: 'Рабочий',
}

const DEAL_STATUS_LABELS: Record<PlayerDeal['status'], string> = {
  accepting: 'Проверяется',
  active: 'Действует',
  cancelled: 'Расторгнута',
  completed: 'Исполнена',
  expired: 'Истекла',
  failed: 'Ошибка исполнения',
  pending: 'Ожидает ответа',
  rejected: 'Отклонена',
}

function describeTerm(
  term: DealTerm,
  deal: Pick<PlayerDeal, 'initiatorName' | 'recipientName'>,
): string {
  const payer =
    term.type === 'money'
      ? term.fromSide === 'initiator'
        ? deal.initiatorName
        : deal.recipientName
      : ''

  switch (term.type) {
    case 'money':
      return `${payer} переводит $${term.amount.toLocaleString()}`
    case 'business_share':
      return `${term.businessName}: ${deal.initiatorName} передаёт ${String(term.sharePercent)}% доли`
    case 'employment':
      return `${deal.initiatorName} нанимает игрока в «${term.businessName}» на роль «${ROLE_LABELS[term.role]}» за $${term.salaryPerQuarter.toLocaleString()}/квартал`
    case 'housing_rental':
      return `Аренда жилья за $${term.rentPerQuarter.toLocaleString()}/квартал`
  }
}

export function DealCenter() {
  const businesses = useGameStore((state) => state.player?.businesses ?? [])
  const playerName = useGameStore((state) => state.player?.name ?? 'Вы')
  const deals = useGameStore((state) => state.deals)
  const acceptDeal = useGameStore((state) => state.acceptDeal)
  const cancelDeal = useGameStore((state) => state.cancelDeal)
  const proposeDeal = useGameStore((state) => state.proposeDeal)
  const rejectDeal = useGameStore((state) => state.rejectDeal)

  const [isOpen, setIsOpen] = useState(false)
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([])
  const [connectionId, setConnectionId] = useState<string | null>(null)
  const [recipientConnectionId, setRecipientConnectionId] = useState('')
  const [termType, setTermType] = useState<'money' | 'business_share' | 'employment'>('money')
  const [moneyFromSide, setMoneyFromSide] = useState<DealSide>('initiator')
  const [amount, setAmount] = useState('1000')
  const [businessId, setBusinessId] = useState('')
  const [sharePercent, setSharePercent] = useState('10')
  const [role, setRole] = useState<EmployeeRole>('worker')
  const [salary, setSalary] = useState('1000')
  const [message, setMessage] = useState('')
  const [terms, setTerms] = useState<DealTerm[]>([])

  useEffect(() => {
    const refresh = () => {
      setOnlinePlayers(getOnlinePlayers())
      setConnectionId(getMyConnectionId())
    }
    refresh()
    return subscribeToPresenceChanges(refresh)
  }, [])

  const availableRecipients = onlinePlayers.filter(
    (onlinePlayer) => !onlinePlayer.isLocal && onlinePlayer.clientId !== connectionId,
  )
  const selectedRecipient = availableRecipients.find(
    (onlinePlayer) => onlinePlayer.clientId === recipientConnectionId,
  )
  const relevantDeals = deals.filter(
    (deal) =>
      deal.initiatorConnectionId === connectionId || deal.recipientConnectionId === connectionId,
  )

  if (!isMultiplayerActive()) return null

  const addTerm = () => {
    if (termType === 'money') {
      const parsedAmount = Number(amount)
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return
      setTerms((current) => [
        ...current,
        { amount: parsedAmount, fromSide: moneyFromSide, type: 'money' },
      ])
      return
    }

    const business = businesses.find((item) => item.id === businessId)
    if (!business) return

    if (termType === 'business_share') {
      const parsedShare = Number(sharePercent)
      if (!Number.isFinite(parsedShare) || parsedShare <= 0 || parsedShare > 100) return
      setTerms((current) => [
        ...current,
        {
          businessId: business.id,
          businessName: business.name,
          businessSnapshot: business,
          sellerSide: 'initiator',
          sharePercent: parsedShare,
          type: 'business_share',
        },
      ])
      return
    }

    const parsedSalary = Number(salary)
    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) return
    setTerms((current) => [
      ...current,
      {
        businessId: business.id,
        businessName: business.name,
        employerSide: 'initiator',
        role,
        salaryPerQuarter: parsedSalary,
        type: 'employment',
      },
    ])
  }

  const handlePropose = () => {
    if (!selectedRecipient || terms.length === 0) return
    if (!proposeDeal(selectedRecipient.clientId, selectedRecipient.name, terms, message)) return
    setTerms([])
    setMessage('')
  }

  return (
    <div className="fixed bottom-6 left-6 z-40 pointer-events-auto">
      <button
        aria-expanded={isOpen}
        className="flex items-center gap-2 rounded-full border border-white/15 bg-zinc-900/95 px-4 py-3 text-sm font-semibold text-white shadow-xl"
        onClick={() => {
          setIsOpen((open) => !open)
        }}
        type="button"
      >
        <Handshake aria-hidden="true" className="h-5 w-5" />
        Сделки
        {relevantDeals.filter((deal) => deal.status === 'pending').length > 0 && (
          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs text-black">
            {relevantDeals.filter((deal) => deal.status === 'pending').length}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Сделки между игроками"
          className="absolute bottom-14 left-0 max-h-[75vh] w-[min(94vw,28rem)] overflow-y-auto rounded-2xl border border-white/15 bg-zinc-950 p-4 text-white shadow-2xl"
        >
          <h2 className="mb-3 text-lg font-bold">Новая сделка</h2>
          <label className="mb-3 block text-sm">
            Получатель
            <select
              className="mt-1 w-full rounded-lg border border-white/15 bg-zinc-900 p-2"
              onChange={(event) => {
                setRecipientConnectionId(event.target.value)
              }}
              value={recipientConnectionId}
            >
              <option value="">Выбрать игрока</option>
              {availableRecipients.map((onlinePlayer) => (
                <option key={onlinePlayer.clientId} value={onlinePlayer.clientId}>
                  {onlinePlayer.name}
                </option>
              ))}
            </select>
          </label>

          <div className="mb-3 grid grid-cols-[1fr_auto] gap-2">
            <select
              aria-label="Тип условия"
              className="rounded-lg border border-white/15 bg-zinc-900 p-2"
              onChange={(event) => {
                setTermType(event.target.value as typeof termType)
              }}
              value={termType}
            >
              <option value="money">Перевод денег</option>
              <option value="business_share">Доля бизнеса</option>
              <option value="employment">Работа и зарплата</option>
            </select>
            <button
              aria-label="Добавить условие"
              className="rounded-lg border border-white/15 px-3 hover:bg-white/10"
              disabled={terms.length >= 10}
              onClick={addTerm}
              type="button"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {termType === 'money' && (
            <div className="mb-3 grid grid-cols-2 gap-2">
              <select
                aria-label="Кто переводит деньги"
                className="rounded-lg border border-white/15 bg-zinc-900 p-2"
                onChange={(event) => {
                  setMoneyFromSide(event.target.value as DealSide)
                }}
                value={moneyFromSide}
              >
                <option value="initiator">Перевожу я</option>
                <option value="recipient">Переводит получатель</option>
              </select>
              <input
                aria-label="Сумма перевода"
                className="rounded-lg border border-white/15 bg-zinc-900 p-2"
                min="1"
                onChange={(event) => {
                  setAmount(event.target.value)
                }}
                type="number"
                value={amount}
              />
            </div>
          )}

          {(termType === 'business_share' || termType === 'employment') && (
            <label className="mb-3 block text-sm">
              Бизнес
              <select
                className="mt-1 w-full rounded-lg border border-white/15 bg-zinc-900 p-2"
                onChange={(event) => {
                  setBusinessId(event.target.value)
                }}
                value={businessId}
              >
                <option value="">Выбрать бизнес</option>
                {businesses.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {termType === 'business_share' && (
            <label className="mb-3 block text-sm">
              Доля, %
              <input
                className="mt-1 w-full rounded-lg border border-white/15 bg-zinc-900 p-2"
                min="0.01"
                max="100"
                onChange={(event) => {
                  setSharePercent(event.target.value)
                }}
                type="number"
                value={sharePercent}
              />
            </label>
          )}

          {termType === 'employment' && (
            <div className="mb-3 grid grid-cols-2 gap-2">
              <select
                aria-label="Должность"
                className="rounded-lg border border-white/15 bg-zinc-900 p-2"
                onChange={(event) => {
                  setRole(event.target.value as EmployeeRole)
                }}
                value={role}
              >
                {EMPLOYEE_ROLES.map((employeeRole) => (
                  <option key={employeeRole} value={employeeRole}>
                    {ROLE_LABELS[employeeRole]}
                  </option>
                ))}
              </select>
              <input
                aria-label="Зарплата за квартал"
                className="rounded-lg border border-white/15 bg-zinc-900 p-2"
                min="0"
                onChange={(event) => {
                  setSalary(event.target.value)
                }}
                type="number"
                value={salary}
              />
            </div>
          )}

          {terms.length > 0 && (
            <ul className="mb-3 space-y-2">
              {terms.map((term, index) => (
                <li
                  className="flex items-start justify-between gap-2 rounded-lg bg-white/5 p-2 text-sm"
                  key={`${term.type}-${String(index)}`}
                >
                  <span>
                    {describeTerm(term, {
                      initiatorName: playerName,
                      recipientName: selectedRecipient?.name ?? 'Игрок',
                    })}
                  </span>
                  <button
                    aria-label="Удалить условие"
                    className="shrink-0 text-white/60 hover:text-white"
                    onClick={() => {
                      setTerms((current) => current.filter((_, termIndex) => termIndex !== index))
                    }}
                    type="button"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <label className="mb-3 block text-sm">
            Сообщение к сделке (необязательно)
            <textarea
              className="mt-1 w-full resize-y rounded-lg border border-white/15 bg-zinc-900 p-2"
              maxLength={500}
              onChange={(event) => {
                setMessage(event.target.value)
              }}
              rows={2}
              value={message}
            />
          </label>

          <button
            className="w-full rounded-lg bg-emerald-500 px-3 py-2 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-40"
            disabled={!selectedRecipient || terms.length === 0}
            onClick={handlePropose}
            type="button"
          >
            Отправить сделку
          </button>

          <div className="mt-5 space-y-3">
            <h3 className="text-sm font-bold text-white/80">Мои сделки</h3>
            {relevantDeals.length === 0 && (
              <p className="text-sm text-white/50">Пока нет сделок.</p>
            )}
            {relevantDeals.map((deal) => {
              const isIncoming = deal.recipientConnectionId === connectionId
              return (
                <article className="rounded-xl border border-white/10 bg-white/5 p-3" key={deal.id}>
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm">
                      {isIncoming ? `От ${deal.initiatorName}` : `Для ${deal.recipientName}`}
                    </strong>
                    <span className="text-xs text-white/60">{DEAL_STATUS_LABELS[deal.status]}</span>
                  </div>
                  {deal.message && <p className="mt-2 text-xs text-white/60">{deal.message}</p>}
                  {deal.reservedMoney !== undefined && deal.reservedMoney > 0 && (
                    <p className="mt-2 text-xs text-amber-200">
                      Зарезервировано: ${deal.reservedMoney.toLocaleString()}
                    </p>
                  )}
                  <ul className="mt-2 space-y-1 text-xs text-white/70">
                    {deal.terms.map((term, index) => (
                      <li key={`${deal.id}-${String(index)}`}>{describeTerm(term, deal)}</li>
                    ))}
                  </ul>
                  {deal.failureReason && (
                    <p className="mt-2 text-xs text-rose-300">{deal.failureReason}</p>
                  )}
                  {deal.status === 'pending' && isIncoming && (
                    <div className="mt-3 flex gap-2">
                      <button
                        className="rounded-md bg-emerald-500 px-3 py-1 text-xs font-semibold text-black"
                        onClick={() => {
                          acceptDeal(deal.id)
                        }}
                        type="button"
                      >
                        Принять
                      </button>
                      <button
                        className="rounded-md border border-white/15 px-3 py-1 text-xs"
                        onClick={() => {
                          rejectDeal(deal.id)
                        }}
                        type="button"
                      >
                        Отклонить
                      </button>
                    </div>
                  )}
                  {(deal.status === 'pending' || deal.status === 'active') &&
                    (isIncoming ? deal.status === 'active' : true) && (
                      <button
                        className="mt-3 rounded-md border border-white/15 px-3 py-1 text-xs"
                        onClick={() => {
                          cancelDeal(deal.id)
                        }}
                        type="button"
                      >
                        {deal.status === 'active' ? 'Расторгнуть договор' : 'Отозвать'}
                      </button>
                    )}
                </article>
              )
            })}
          </div>

          <p className="mt-4 text-xs text-amber-200/70">
            Аренда жилья пока отключена: игра ещё не хранит портфель принадлежащих игроку объектов.
          </p>
        </section>
      )}
    </div>
  )
}
