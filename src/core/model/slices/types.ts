import type { StateCreator } from 'zustand'

import type { GameState } from '@/core/types'

import type { PartnershipBusinessSlice } from './activities/work/business/partnership-business-slice.types'

// Re-export all slice types
export * from './types/game.types'
export * from './types/player.types'
export * from './types/education.types'
export * from './types/job.types'
export * from './types/freelance.types'
export * from './types/family.types'
export * from './types/business.types'
export * from './types/notification.types'
export * from './types/market.types'
export * from './types/idea.types'
export * from './types/shop.types'
export * from './types/bank.types'
export * from './types/offers.types'
export * from './types/misc.types'
export * from './types/investment.types'
export * from './types/relocation.types'
export * from './types/deals.types'

import type { BankSlice } from './types/bank.types'
import type { BusinessSlice, PricingProductionSlice } from './types/business.types'
import type { DealSlice } from './types/deals.types'
import type { EducationSlice } from './types/education.types'
import type { FamilySlice } from './types/family.types'
import type { FreelanceSlice } from './types/freelance.types'
import type { GameSlice } from './types/game.types'
import type { IdeaSlice } from './types/idea.types'
import type { InvestmentSlice } from './types/investment.types'
import type { JobSlice } from './types/job.types'
import type { MarketSlice } from './types/market.types'
import type { NotificationSlice } from './types/notification.types'
import type { GameOffersSlice } from './types/offers.types'
import type { PlayerSlice } from './types/player.types'
import type { RelocationSlice } from './types/relocation.types'
import type { ShopSlice } from './types/shop.types'

// Slice types for better organization
// Общий тип middleware для стора (devtools + persist)
export type GameStoreMiddlewares = [['zustand/devtools', never], ['zustand/persist', unknown]]

// Combined store type
export type GameStore = GameSlice &
  PlayerSlice &
  EducationSlice &
  JobSlice &
  FreelanceSlice &
  FamilySlice &
  BusinessSlice &
  PricingProductionSlice &
  NotificationSlice &
  MarketSlice &
  IdeaSlice &
  ShopSlice &
  BankSlice &
  InvestmentSlice &
  RelocationSlice &
  GameOffersSlice &
  DealSlice &
  PartnershipBusinessSlice & {
    countries: GameState['countries']
    globalEvents: GameState['globalEvents']
    history: GameState['history']
    lifeEvents: GameState['lifeEvents']
  }

// Удобный алиас для StateCreator со всеми middleware стора
export type GameStateCreator<TSlice> = StateCreator<GameStore, GameStoreMiddlewares, [], TSlice>
