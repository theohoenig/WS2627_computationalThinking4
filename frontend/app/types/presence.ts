import type { Member } from '~/types/board'

// One other open connection to the board. Someone with two tabs open is two peers.
// The cursor is in canvas coordinates, so it points at the same spot for everyone, whatever their zoom.
export interface Peer {
  id: string
  user: Member
  cursor?: { x: number; y: number }
  selectedId?: string | null
}

// What this browser tells the others. Unlike commands, presence is not saved.
export type OwnPresence = { type: 'cursor'; x: number; y: number } | { type: 'select'; id: string | null }

// What the server tells about the others: who is already here when joining, who comes and goes,
// and whose cursor or selection changed.
export type PresenceMessage =
  | { type: 'peers'; peers: Peer[] }
  | { type: 'join'; peer: Peer }
  | { type: 'leave'; peerId: string }
  | { type: 'cursor'; peerId: string; x: number; y: number }
  | { type: 'select'; peerId: string; id: string | null }
