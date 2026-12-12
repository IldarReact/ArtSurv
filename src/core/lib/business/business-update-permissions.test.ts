import { describe, expect, it } from 'vitest'

import { authorizeBusinessUpdate } from './business-update-permissions'

const business = {
  id: 'shared-business',
  partners: [
    { id: 'majority', share: 60 },
    { id: 'equal-owner', share: 50 },
    { id: 'minority', share: 40 },
  ],
}

describe('authorizeBusinessUpdate', () => {
  const connectedPlayerIds = new Set(['host', 'majority', 'equal-owner', 'minority'])

  it('accepts a connected majority owner', () => {
    expect(
      authorizeBusinessUpdate({
        actorId: 'majority',
        business,
        connectedPlayerIds,
        hostPlayerId: 'host',
      }),
    ).toEqual({ allowed: true })
  })

  it('requires an approved proposal for a 50-percent owner', () => {
    const request = {
      actorId: 'equal-owner',
      business,
      connectedPlayerIds,
      hostPlayerId: 'host',
      requestedProposalId: 'proposal-1',
    }

    expect(authorizeBusinessUpdate(request).allowed).toBe(false)
    expect(
      authorizeBusinessUpdate({
        ...request,
        approvedProposal: {
          approverId: 'equal-owner',
          businessId: 'shared-business',
          initiatorId: 'minority',
          isApproved: true,
        },
      }),
    ).toEqual({ allowed: true })
  })

  it('allows an owner to synchronize assessment-only updates', () => {
    expect(
      authorizeBusinessUpdate({
        actorId: 'minority',
        assessmentOnlyUpdate: true,
        business,
        connectedPlayerIds,
        hostPlayerId: 'host',
      }),
    ).toEqual({ allowed: true })
  })

  it('rejects unknown senders, businesses, and minority owners', () => {
    expect(
      authorizeBusinessUpdate({
        actorId: 'outsider',
        business,
        connectedPlayerIds,
        hostPlayerId: 'host',
      }).allowed,
    ).toBe(false)
    expect(
      authorizeBusinessUpdate({
        actorId: 'majority',
        connectedPlayerIds,
        hostPlayerId: 'host',
      }).allowed,
    ).toBe(false)
    expect(
      authorizeBusinessUpdate({
        actorId: 'minority',
        business,
        connectedPlayerIds,
        hostPlayerId: 'host',
      }).allowed,
    ).toBe(false)
  })
})
