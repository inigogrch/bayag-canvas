'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { MuseumCanvas } from '@/components/museum/MuseumCanvas'
import { CreateBar } from '@/components/museum/CreateBar'
import { WallFilters } from '@/components/museum/WallFilters'
import type { Camera, CanvasPiece } from '@/components/museum/canvas'
import { copy } from '@/content/copy'
import { availableColors, availableKinds, availableMuseums, defaultWallChoice, isWallChoice, narrowWall, settleChoice, type WallChoice } from '@/lib/art/wall-filter'
import { CAMERA_KEY, FILTER_KEY, PICKS_KEY } from '@/lib/picks'

export const MAX_PICKS = 5

// Session storage keeps the picks, the place on the wall and the museum, type and colour chosen across the trip to the details page and back.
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
  const [initialCamera, setInitialCamera] = useState(() => read(CAMERA_KEY, isCamera))
  const lastCamera = useRef(initialCamera)
  const [choice, setChoice] = useState<WallChoice>(() => settleChoice(pieces, read(FILTER_KEY, isWallChoice) ?? defaultWallChoice))
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => write(PICKS_KEY, pickedIds), [pickedIds])
  useEffect(() => write(FILTER_KEY, choice), [choice])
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
  const saveCamera = useCallback((camera: Camera) => {
    lastCamera.current = camera
    write(CAMERA_KEY, camera)
  }, [])

  // The wall shows only the chosen museum, type and colour; the picks and the create bar keep the full list,
  // so a pick stays when its museum, type or colour is hidden. A new choice starts the canvas afresh (its tiles
  // and caption belong to the old list) where the visitor was standing. The filters come before the
  // canvas so the keyboard reaches them before the wall's tiles, which never run out.
  const shown = useMemo(() => narrowWall(pieces, choice), [pieces, choice])
  const museums = useMemo(() => availableMuseums(pieces), [pieces])
  const kinds = useMemo(() => availableKinds(pieces, choice.museum), [pieces, choice.museum])
  const colors = useMemo(() => availableColors(pieces, choice.museum, choice.kind), [pieces, choice.museum, choice.kind])
  function choose(next: WallChoice) {
    setInitialCamera(lastCamera.current)
    setChoice(settleChoice(pieces, next))
  }

  function create() {
    if (pickedIds.length === 0) return
    router.push(`/create?pieces=${pickedIds.map(encodeURIComponent).join(',')}`)
  }

  const picks = pickedIds.flatMap((id) => byId.get(id) ?? [])

  return (
    <>
      <WallFilters
        choice={choice}
        museums={museums}
        kinds={kinds}
        colors={colors}
        onMuseumChange={(museum) => choose({ ...choice, museum })}
        onKindChange={(kind) => choose({ ...choice, kind })}
        onColorChange={(color) => choose({ ...choice, color })}
      />
      <MuseumCanvas
        key={`${choice.museum}:${choice.kind}:${choice.color}`}
        pieces={shown}
        pickedIds={pickedIds}
        maxPicks={MAX_PICKS}
        initialCamera={initialCamera}
        onToggle={toggle}
        onCameraSettle={saveCamera}
      />
      <CreateBar picks={picks} max={MAX_PICKS} notice={notice} onRemove={remove} onCreate={create} />
    </>
  )
}
