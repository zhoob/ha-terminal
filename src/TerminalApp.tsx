// The Terminal on its own (user 2026-11-28: "Terminal only" for the version to ship). The shipped edition's entry
// renders this instead of App: connect to Home Assistant, show the Connect screen until there is a connection,
// then the Terminal. No launcher and no other dashboards. scripts/export-terminal.mjs builds the edition from here.
import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { ConnectionNotice } from '@/components/ConnectionNotice'
import { connectToHa } from '@/ha/connection'
import { useHa } from '@/ha/store'
import { TerminalView } from '@/terminal/TerminalView'

const toastStyle: React.CSSProperties = { background: 'var(--t-popup)', color: 'var(--t-text)', border: '1px solid var(--t-border-strong)', borderRadius: '8px', fontFamily: 'var(--t-font)', fontSize: '12px' }

export default function TerminalApp() {
  const status = useHa((s) => s.status)
  const loaded = useHa((s) => Object.keys(s.entities).length > 0)

  useEffect(() => {
    void connectToHa()
  }, [])

  const blocked = status === 'no-token' || status === 'error'
  return (
    <>
      {blocked ? (
        <div className="mx-auto max-w-[1760px] px-4 py-6 sm:px-8 sm:py-8">
          <ConnectionNotice />
        </div>
      ) : loaded ? (
        <TerminalView />
      ) : (
        <div className="fixed inset-0 bg-[#0d0e12]" />
      )}
      <Toaster theme="dark" position="bottom-right" toastOptions={{ style: toastStyle }} />
    </>
  )
}
