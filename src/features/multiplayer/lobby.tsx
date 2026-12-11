'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

import { getCharactersForCountry } from '@/core/lib/data-loaders/characters-loader'
import {
  getOnlinePlayers,
  setSelectedArchetype,
  startGame,
  subscribeToGameStart,
  isHost,
  initMultiplayer,
  setPlayerReady,
  setFinalScore,
  setSelectedCountry as setRoomCountry,
} from '@/core/lib/multiplayer'
import { isRoomCreator } from '@/core/lib/multiplayer/room-identity'
import { resetRoomTurnSync } from '@/core/model/multiplayer-sync'
import { useGameStore } from '@/core/model/store'
import type { CountryEconomy } from '@/core/types'
import { CharacterSelectUI } from '@/src/features/setup/components/character-select'
import { WorldSelectUI } from '@/src/features/setup/components/world-select'

import { LobbyFooterActions } from './components/lobby/lobby-footer-actions'
import { LobbyHeader } from './components/lobby/lobby-header'
import { LobbyInfoBlock } from './components/lobby/lobby-info-block'
import { LobbySettings } from './components/lobby/lobby-settings'
import { PlayerList } from './components/lobby/player-list'
import type { Player } from './multiplayer-hub'

export function MultiplayerLobby() {
  const router = useRouter()
  const { countries, initializeGame } = useGameStore()
  const countryList: CountryEconomy[] = Object.values(countries)

  const [players, setPlayers] = useState<Player[]>([])
  const [selectedArchetype, setSelectedArchetypeLocal] = useState<string | null>(null)
  const [selectedCountry, setSelectedCountry] = useState<string>('us')
  const [isReady, setIsReady] = useState(false)
  const observedHostCountry = useRef('us')

  const roomId = React.useMemo(() => {
    if (typeof window === 'undefined') return ''
    const urlParams = new URLSearchParams(window.location.search)
    return urlParams.get('room') ?? ''
  }, [])

  const characters = getCharactersForCountry(selectedCountry)

  const [isCountryModalOpen, setIsCountryModalOpen] = useState(false)
  const [isArchetypeModalOpen, setIsArchetypeModalOpen] = useState(false)

  useEffect(() => {
    if (!roomId) {
      router.push('/')
      return
    }

    initMultiplayer(roomId, isRoomCreator(roomId))

    const updatePlayerHost = () => {
      const currentPlayers = getOnlinePlayers()
      setPlayers(currentPlayers)

      const hostCountryId = currentPlayers.find((player) => player.isHost)?.selectedCountryId
      if (!isHost() && hostCountryId) {
        if (observedHostCountry.current !== hostCountryId) {
          setSelectedArchetypeLocal(null)
          setSelectedArchetype(null)
          setIsReady(false)
          setPlayerReady(false)
        }
        observedHostCountry.current = hostCountryId
        setSelectedCountry(hostCountryId)
      }
    }

    const interval = setInterval(updatePlayerHost, 6000)
    updatePlayerHost()

    const unsubscribeGameStart = subscribeToGameStart(() => {
      if (isHost()) return

      const myPlayer = getOnlinePlayers().find((p) => p.isLocal)
      const hostCountryId = getOnlinePlayers().find((p) => p.isHost)?.selectedCountryId
      if (myPlayer?.selectedArchetype) {
        setFinalScore(null)
        initializeGame(hostCountryId ?? selectedCountry, myPlayer.selectedArchetype)
        router.push(`/?room=${encodeURIComponent(roomId)}`)
      }
    })

    return () => {
      clearInterval(interval)
      unsubscribeGameStart()
    }
  }, [initializeGame, router, selectedCountry, roomId])

  const handleArchetypeSelect = (archetype: string) => {
    setSelectedArchetypeLocal(archetype)
    setSelectedArchetype(archetype)
    setIsArchetypeModalOpen(false)
  }

  const handleCountrySelect = (countryId: string) => {
    setSelectedCountry(countryId)
    if (isHost()) {
      setRoomCountry(countryId)
      if (
        !getCharactersForCountry(countryId).some(
          (character) => character.archetype === selectedArchetype,
        )
      ) {
        setSelectedArchetypeLocal(null)
        setSelectedArchetype(null)
        setIsReady(false)
        setPlayerReady(false)
      }
    }
    setIsCountryModalOpen(false)
  }

  const handleToggleReady = () => {
    const newReadyState = !isReady
    setIsReady(newReadyState)
    setPlayerReady(newReadyState)
  }

  const handleStartGame = () => {
    const availableArchetypes = new Set(characters.map((character) => character.archetype))
    const allReady =
      players.length > 0 &&
      players.every(
        (player) =>
          player.isReady &&
          player.selectedArchetype !== null &&
          availableArchetypes.has(player.selectedArchetype),
      )
    if (!allReady) {
      if (typeof window !== 'undefined') {
        window.alert("Не все готовы! Все игроки должны выбрать персонажа и нажать 'Готов'.")
      }
      return
    }

    resetRoomTurnSync()
    startGame(selectedCountry)

    const myPlayer = players.find((p) => p.isLocal)
    if (myPlayer?.selectedArchetype) {
      setFinalScore(null)
      initializeGame(selectedCountry, myPlayer.selectedArchetype)
      router.push(`/?room=${encodeURIComponent(roomId)}`)
    }
  }

  const copyLink = () => {
    if (typeof window !== 'undefined') {
      void window.navigator.clipboard.writeText(window.location.href)
      window.alert('Ссылка скопирована!')
    }
  }

  const availableArchetypes = new Set(characters.map((character) => character.archetype))
  const canStart =
    isHost() &&
    players.length > 0 &&
    players.every(
      (player) =>
        player.isReady &&
        player.selectedArchetype !== null &&
        availableArchetypes.has(player.selectedArchetype),
    )
  const canReady = selectedArchetype !== null

  const selectedCountryName =
    countryList.find((c) => c.id === selectedCountry)?.name ?? 'Не выбрано'
  const selectedArchetypeName =
    characters.find((c) => c.archetype === selectedArchetype)?.name ?? 'Не выбрано'

  if (isCountryModalOpen) {
    return (
      <WorldSelectUI
        countries={countryList}
        onBack={() => {
          setIsCountryModalOpen(false)
        }}
        onSelect={handleCountrySelect}
      />
    )
  }

  if (isArchetypeModalOpen) {
    return (
      <CharacterSelectUI
        onBack={() => {
          setIsArchetypeModalOpen(false)
        }}
        onSelect={handleArchetypeSelect}
        setupCountryId={selectedCountry}
      />
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-slate-200 font-sans">
      <div className="max-w-7xl mx-auto">
        <LobbyHeader onCopyLink={copyLink} roomId={roomId} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <PlayerList players={players} />
            <LobbyFooterActions
              canReady={canReady}
              canStart={canStart}
              isReady={isReady}
              onStartGame={handleStartGame}
              onToggleReady={handleToggleReady}
            />
          </div>

          <div className="lg:col-span-2 space-y-6">
            <LobbySettings
              canChangeCountry={isHost()}
              onOpenArchetypeModal={() => {
                setIsArchetypeModalOpen(true)
              }}
              onOpenCountryModal={() => {
                setIsCountryModalOpen(true)
              }}
              selectedArchetype={selectedArchetype}
              selectedArchetypeName={selectedArchetypeName}
              selectedCountryName={selectedCountryName}
            />
            <LobbyInfoBlock />
          </div>
        </div>
      </div>
    </div>
  )
}
