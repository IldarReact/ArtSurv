// Job-related types
import type { SkillRequirement } from './skill.types'
import type { StatEffect } from './stats.types'

export interface JobRequirements {
  education?: string
  experience?: number
  skills?: { name: string; level: number }[]
}

export interface Job {
  businessId?: string
  category?: string
  company: string
  cost: StatEffect
  dealId?: string
  description?: string
  id: string
  imageUrl: string
  requirements?: JobRequirements
  salary: number // Salary per quarter
  startedTurn?: number
  title: string
}

export interface JobApplication {
  company: string
  cost: StatEffect
  daysPending: number
  id: string
  jobTitle: string
  requirements: SkillRequirement[]
  salary: number // Salary per quarter
}
