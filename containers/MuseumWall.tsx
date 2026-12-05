'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { MuseumCanvas } from '@/components/museum/MuseumCanvas'
import { CreateBar } from '@/components/museum/CreateBar'
import { useVignetteDials } from '@/components/museum/useVignetteDials'
import { DialRoot } from 'dialkit'
import 'dialkit/styles.css'
import type { Camera, CanvasPiece } from '@/components/museum/canvas'
import { copy } from '@/content/copy'

export const MAX_PICKS = 5
const PICKS_KEY = 'museum-card:picks'
const CAMERA_KEY = 'museum-card:camera'

// Session storage keeps the picks and the place on the wall across the trip to the details page and back.
function read<T>(key: string, check: (value: unknown) => value is T): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    return check(value) ? value : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be switched off; the wall still works, it just forgets.
  }
}

const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === 'string')
const isCamera = (v: unknown): v is Camera =>
  typeof v === 'object' && v !== null && ['x', 'y', 'scale'].every((k) => Number.isFinite((v as Record<string, unknown>)[k]))

const noop = () => () => {}

// The wall needs the window to measure itself, so it renders on the client only.
export function MuseumWall({ pieces }: { pieces: CanvasPiece[] }) {
  const onClient = useSyncExternalStore(noop, () => true, () => false)
  if (!onClient) return null
  return <Wall pieces={pieces} />
}

function Wall({ pieces }: { pieces: CanvasPiece[] }) {
  const router = useRouter()
  const byId = useMemo(() => new Map(pieces.map((p) => [p.id, p])), [pieces])
  const [pickedIds, setPickedIds] = useState<string[]>(() => (read(PICKS_KEY, isIdList) ?? []).filter((id) => byId.has(id)).slice(0, MAX_PICKS))
  const [initialCamera] = useState(() => read(CAMERA_KEY, isCamera))
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => write(PICKS_KEY, pickedIds), [pickedIds])
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
  }, [])

  const pickedRef = useRef(pickedIds)
  useEffect(() => {
    pickedRef.current = pickedIds
  }, [pickedIds])

  const toggle = useCallback((id: string) => {
    const current = pickedRef.current
    if (current.includes(id)) {
      setPickedIds(current.filter((p) => p !== id))
    } else if (current.length >= MAX_PICKS) {
      setNotice(copy.picks.limitReached)
      if (noticeTimer.current) clearTimeout(noticeTimer.current)
      noticeTimer.current = setTimeout(() => setNotice(null), 2600)
    } else {
      setPickedIds([...current, id])
    }
  }, [])

  const remove = useCallback((id: string) => setPickedIds((current) => current.filter((p) => p !== id)), [])
  const saveCamera = useCallback((camera: Camera) => write(CAMERA_KEY, camera), [])

  function create() {
    if (pickedIds.length === 0) return
    router.push(`/create?pieces=${pickedIds.map(encodeURIComponent).join(',')}`)
  }

  const picks = pickedIds.flatMap((id) => byId.get(id) ?? [])
  const vignette = useVignetteDials()

  return (
    <>
      <MuseumCanvas
        pieces={pieces}
        pickedIds={pickedIds}
        maxPicks={MAX_PICKS}
        initialCamera={initialCamera}
        onToggle={toggle}
        onCameraSettle={saveCamera}
        vignette={vignette}
      />
      <CreateBar picks={picks} max={MAX_PICKS} notice={notice} onRemove={remove} onCreate={create} />
      {/* Tuning panel: renders in development only. */}
      <DialRoot position="bottom-right" theme="dark" />
    </>
  )
}
