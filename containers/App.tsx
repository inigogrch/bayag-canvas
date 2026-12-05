'use client'

import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { FlowStage } from '@/components/flow/FlowStage'
import { restoreFlow, toFlowView, useFlowStore } from '@/lib/flow/store'
import { MuseumCanvas } from './MuseumCanvas'

const noSubscription = () => () => {}

// The whole flow on one page. The server and the first paint render the empty flow; this tab's
// saved picks, names and card come back right after, so the two never disagree.
export function App() {
  const state = useFlowStore((s) => s)
  // The link to a card needs this site's address, which only the browser knows.
  const origin = useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => '',
  )
  const view = useMemo(() => toFlowView(state, origin), [state, origin])

  useEffect(() => {
    void restoreFlow()
  }, [])

  return <FlowStage view={view} museum={<MuseumCanvas interactive={view.step === 'museum'} />} />
}
