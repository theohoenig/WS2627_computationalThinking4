import type { Command } from '~/types/command'
import type { OwnPresence, PresenceMessage } from '~/types/presence'

// One live connection at a time: the board that is open right now.
let socket: WebSocket | null = null

// Only this composable knows the WebSocket. It sends commands to the backend
// and presence, and hands on what everyone else on the board sends.
// The browser sends the login cookies along when it opens the connection.
export function useLive() {
  const wsBase = useRuntimeConfig().public.apiBase.replace(/^http/, 'ws')

  // Resolves once the connection is open, so commands can be sent right away.
  function connect(boardId: string, onMessage: (message: Command | PresenceMessage) => void) {
    socket?.close()
    const ws = new WebSocket(`${wsBase}/boards/${boardId}/live`)
    ws.onmessage = event => onMessage(JSON.parse(event.data))
    socket = ws
    return new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve()
      ws.onerror = () => reject(new Error('Live connection to the board failed'))
    })
  }

  function send(message: Command | OwnPresence) {
    socket?.send(JSON.stringify(message))
  }

  function disconnect() {
    socket?.close()
    socket = null
  }

  return { connect, send, disconnect }
}
