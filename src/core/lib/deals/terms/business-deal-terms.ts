import type { Business, BusinessPartner, Job, Player } from '@/core/types'
import type {
  BusinessShareDealTerm,
  DealSide,
  DealTerm,
  EmploymentDealTerm,
  PlayerDeal,
} from '@/core/types/deal.types'

import { updateBusinessMetrics } from '../../business/business-metrics'
import { createEmployeeObject } from '../../business/employee-generator'
import { canMakeDirectChanges } from '../../business/partnership-permissions'

const DEFAULT_EMPLOYEE_STARS = 3
const DEAL_JOB_IMAGE = ''

function getPlayerId(deal: PlayerDeal, side: DealSide, player: Player): string | undefined {
  if (side === 'initiator') return deal.initiatorPlayerId
  return deal.recipientPlayerId ?? player.id
}

function getSideName(deal: PlayerDeal, side: DealSide): string {
  return side === 'initiator' ? deal.initiatorName : deal.recipientName
}

function getShareForPlayer(business: Business, playerId: string): number {
  const partner = business.partners.find((item) => item.id === playerId)
  if (partner) return partner.share
  if (business.playerShare !== undefined) return business.playerShare
  return business.partners.length === 0 ? 100 : 0
}

function updateShareTransfer(
  business: Business,
  sellerId: string,
  sellerName: string,
  buyerId: string,
  buyerName: string,
  sharePercent: number,
  localPlayerId: string,
): Business | null {
  if (sellerId === buyerId) return null

  const sellerShare = getShareForPlayer(business, sellerId)
  if (sellerShare < sharePercent) return null

  const partners: BusinessPartner[] = business.partners.length
    ? business.partners.map((partner) => ({ ...partner }))
    : [
        {
          id: sellerId,
          investedAmount: 0,
          name: sellerName,
          relation: 100,
          share: 100,
          type: 'player',
        },
      ]

  const seller = partners.find((partner) => partner.id === sellerId)
  if (!seller) {
    partners.push({
      id: sellerId,
      investedAmount: 0,
      name: sellerName,
      relation: 100,
      share: sellerShare,
      type: 'player',
    })
  } else {
    seller.share = sellerShare - sharePercent
  }

  const buyer = partners.find((partner) => partner.id === buyerId)
  if (buyer) {
    buyer.share += sharePercent
  } else {
    partners.push({
      id: buyerId,
      investedAmount: 0,
      name: buyerName,
      relation: 50,
      share: sharePercent,
      type: 'player',
    })
  }

  if (partners.reduce((total, partner) => total + partner.share, 0) > 100) return null

  const localPartner = partners.find((partner) => partner.id === localPlayerId)
  return {
    ...business,
    partners,
    playerShare: localPartner?.share ?? 0,
  }
}

export function prepareBusinessDealTerm(
  term: DealTerm,
  deal: PlayerDeal,
  side: DealSide,
  player: Player,
  businesses: Business[],
  jobs: Job[],
): string | null {
  if (term.type === 'money' || term.type === 'housing_rental') {
    return 'Условие не поддерживается бизнес-обработчиком.'
  }

  if (term.type === 'business_share') {
    return prepareBusinessShareTerm(term, deal, side, player, businesses)
  }

  return prepareEmploymentTerm(term, deal, side, player, businesses, jobs)
}

function prepareBusinessShareTerm(
  term: BusinessShareDealTerm,
  deal: PlayerDeal,
  side: DealSide,
  player: Player,
  businesses: Business[],
): string | null {
  const updatedBusiness = businesses.find((business) => business.id === term.businessId)
  if (side === 'initiator' && !updatedBusiness) return 'Бизнес-продавец не найден.'

  const recipientId = getPlayerId(deal, 'recipient', player)
  if (!recipientId) return 'Не удалось определить участника сделки.'

  const result = updateShareTransfer(
    updatedBusiness ?? term.businessSnapshot,
    deal.initiatorPlayerId,
    deal.initiatorName,
    recipientId,
    deal.recipientName,
    term.sharePercent,
    player.id,
  )
  if (!result) return 'Невозможно передать указанную долю бизнеса.'

  if (updatedBusiness) {
    const index = businesses.findIndex((business) => business.id === term.businessId)
    businesses[index] = result
  } else {
    businesses.push(result)
  }
  return null
}

function prepareEmploymentTerm(
  term: EmploymentDealTerm,
  deal: PlayerDeal,
  side: DealSide,
  player: Player,
  businesses: Business[],
  jobs: Job[],
): string | null {
  const employerId = getPlayerId(deal, term.employerSide, player)
  const employeeSide: DealSide = 'recipient'
  const employeeId = getPlayerId(deal, employeeSide, player)
  if (!employerId || !employeeId) return 'Не удалось определить стороны трудового договора.'

  if (side === term.employerSide) {
    const business = businesses.find((item) => item.id === term.businessId)
    if (!business) return 'Бизнес работодателя не найден.'
    if (business.partners.length > 0 && !canMakeDirectChanges(business, employerId)) {
      return 'Для найма в партнёрском бизнесе сначала требуется согласие совладельцев.'
    }
    if (business.employees.some((employee) => employee.id === `player_${employeeId}`)) {
      return 'Этот игрок уже работает в бизнесе.'
    }
    if (business.employees.length >= business.maxEmployees) {
      return 'В бизнесе достигнут лимит сотрудников.'
    }

    const employee = createEmployeeObject({
      experience: 0,
      id: `player_${employeeId}`,
      name: getSideName(deal, employeeSide),
      productivity: 100,
      role: term.role,
      salary: term.salaryPerQuarter,
      stars: DEFAULT_EMPLOYEE_STARS,
    })
    const index = businesses.findIndex((item) => item.id === term.businessId)
    businesses[index] = updateBusinessMetrics(
      { ...business, employees: [...business.employees, employee] },
      player.personal.skills,
    )
    return null
  }

  const jobId = `deal_${deal.id}`
  if (jobs.some((job) => job.dealId === deal.id || job.id === jobId)) {
    return 'Трудовой договор уже добавлен этому игроку.'
  }
  jobs.push({
    businessId: term.businessId,
    company: term.businessName,
    cost: {},
    dealId: deal.id,
    description: `Трудовой договор с ${deal.initiatorName}`,
    id: jobId,
    imageUrl: DEAL_JOB_IMAGE,
    salary: term.salaryPerQuarter,
    title: term.role,
  })
  return null
}

export function prepareBusinessDealTermination(
  deal: PlayerDeal,
  side: DealSide,
  player: Player,
  businesses: Business[],
  jobs: Job[],
): void {
  for (const term of deal.terms) {
    if (term.type !== 'employment') continue

    if (side === term.employerSide) {
      const employeeId = getPlayerId(deal, 'recipient', player)
      if (!employeeId) continue

      const businessIndex = businesses.findIndex((item) => item.id === term.businessId)
      if (businessIndex < 0) continue

      const business = businesses[businessIndex]
      businesses[businessIndex] = updateBusinessMetrics(
        {
          ...business,
          employees: business.employees.filter(
            (employee) => employee.id !== `player_${employeeId}`,
          ),
        },
        player.personal.skills,
      )
    } else {
      const remainingJobs = jobs.filter((job) => job.dealId !== deal.id)
      jobs.splice(0, jobs.length, ...remainingJobs)
    }
  }
}
