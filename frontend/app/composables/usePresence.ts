import type { Peer, PresenceMessage } from '~/types/presence'

// Who else is on the open board, where their mouse is and what they have selected.
// useBoard hands on the presence messages from the live connection; this composable keeps the state.
export function usePresence() {
  const live = useLive()
  const peers = useState<Peer[]>('peers', () => [])

  function update(peerId: string, changes: Partial<Peer>) {
    peers.value = peers.value.map(peer => (peer.id === peerId ? { ...peer, ...changes } : peer))
  }

  function receive(message: PresenceMessage) {
    if (message.type === 'peers') peers.value = message.peers
    if (message.type === 'join') peers.value = [...peers.value, message.peer]
    if (message.type === 'leave') peers.value = peers.value.filter(peer => peer.id !== message.peerId)
    if (message.type === 'cursor') update(message.peerId, { cursor: { x: message.x, y: message.y } })
    if (message.type === 'select') update(message.peerId, { selectedId: message.id })
  }

  function moveCursor(x: number, y: number) {
    live.send({ type: 'cursor', x, y })
  }

  function select(id: string | null) {
    live.send({ type: 'select', id })
  }

  // An object someone else has selected is theirs until they select something else:
  // only one person changes an object at a time.
  function lockedBy(objectId: string) {
    return peers.value.find(peer => peer.selectedId === objectId)
  }

  return { peers: readonly(peers), receive, moveCursor, select, lockedBy }
}
