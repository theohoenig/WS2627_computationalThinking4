import type { WSContext, WSEvents } from 'hono/ws'
import { type BoardObject, deleteObject, insertObject, type Member, updateObject } from './storage.js'

// A command describes one change to the objects of a board. Clients send them over the
// WebSocket; the backend passes them on to everyone else on the board and saves them.
type Command =
  | { type: 'create'; object: BoardObject }
  | { type: 'update'; id: string; changes: Record<string, unknown> }
  | { type: 'delete'; id: string }

// Presence: where someone's mouse is (in canvas coordinates) and which object they have selected.
// Unlike commands, these are not saved; the server only remembers them for whoever joins later.
type Presence = { type: 'cursor'; x: number; y: number } | { type: 'select'; id: string | null }

// One open connection to a board. Someone with two tabs open is two peers.
type Peer = { id: string; user: Member; cursor?: { x: number; y: number }; selectedId?: string | null }

// Only these fields may be changed. Everything else is dropped,
// otherwise an update with "board_id" would move the object onto another board.
const EDITABLE = ['x', 'y', 'width', 'height', 'text', 'fontSize', 'bold', 'color']

// Changes are saved once nothing changed for SAVE_DELAY, so dragging or typing
// does not write to the database once per pixel or letter.
const SAVE_DELAY = 300

// One room per board: every open connection to that board, and who is behind it.
const rooms = new Map<string, Map<WSContext, Peer>>()
const pendingUpdates = new Map<string, { changes: Record<string, unknown>; timer: ReturnType<typeof setTimeout> }>()

// Saves run one after another, so an update never reaches the database before the create it belongs to.
let saving: Promise<unknown> = Promise.resolve()
function save(task: () => Promise<unknown>) {
  saving = saving.then(task).catch(error => console.error('Saving failed:', error))
}

// Returns undefined for anything that is not a valid command or presence message.
function parse(data: unknown): Command | Presence | undefined {
  const command = JSON.parse(String(data))
  if (command.type === 'cursor' && typeof command.x === 'number' && typeof command.y === 'number') return { type: 'cursor', x: command.x, y: command.y }
  if (command.type === 'select' && (typeof command.id === 'string' || command.id === null)) return { type: 'select', id: command.id }
  if (command.type === 'create' && typeof command.object?.id === 'string') return { type: 'create', object: command.object }
  if (command.type === 'delete' && typeof command.id === 'string') return { type: 'delete', id: command.id }
  if (command.type === 'update' && typeof command.id === 'string') {
    const changes = Object.fromEntries(Object.entries(command.changes ?? {}).filter(([key]) => EDITABLE.includes(key)))
    return { type: 'update', id: command.id, changes }
  }
  return undefined
}

function persist(boardId: string, command: Command) {
  if (command.type === 'create') return save(() => insertObject(boardId, command.object))
  if (command.type === 'delete') {
    clearTimeout(pendingUpdates.get(command.id)?.timer)
    pendingUpdates.delete(command.id)
    return save(() => deleteObject(boardId, command.id))
  }
  // Collects the changes per object and saves them together once nothing changed for SAVE_DELAY.
  const { id } = command
  const pending = pendingUpdates.get(id)
  clearTimeout(pending?.timer)
  const changes = { ...pending?.changes, ...command.changes }
  const timer = setTimeout(() => {
    pendingUpdates.delete(id)
    save(() => updateObject(boardId, id, changes))
  }, SAVE_DELAY)
  pendingUpdates.set(id, { changes, timer })
}

// Sends a message to everyone on the board except one connection, usually the sender.
function sendToOthers(boardId: string, except: WSContext, message: object) {
  for (const other of rooms.get(boardId)?.keys() ?? []) {
    if (other !== except) other.send(JSON.stringify(message))
  }
}

// Who is on a board right now, for the overview.
export function onlineUserIds(boardId: string) {
  return [...new Set([...(rooms.get(boardId)?.values() ?? [])].map(peer => peer.user.id))]
}

// Who may join is already checked by the middleware before the WebSocket is opened.
export function live(boardId: string, user: Member): WSEvents {
  const peer: Peer = { id: crypto.randomUUID(), user }
  return {
    onOpen(_event, ws) {
      if (!rooms.has(boardId)) rooms.set(boardId, new Map())
      const room = rooms.get(boardId)!
      // The newcomer learns who is already here; everyone else learns who came.
      ws.send(JSON.stringify({ type: 'peers', peers: [...room.values()] }))
      room.set(ws, peer)
      sendToOthers(boardId, ws, { type: 'join', peer })
    },
    onMessage(event, ws) {
      const message = parse(event.data)
      if (!message) return
      if (message.type === 'cursor') peer.cursor = { x: message.x, y: message.y }
      if (message.type === 'select') peer.selectedId = message.id
      // The sender already shows the change; only the others need it.
      // Presence says whose it is, so the others know whose cursor or selection moved.
      const isPresence = message.type === 'cursor' || message.type === 'select'
      sendToOthers(boardId, ws, isPresence ? { ...message, peerId: peer.id } : message)
      if (!isPresence) persist(boardId, message)
    },
    onClose(_event, ws) {
      const room = rooms.get(boardId)
      room?.delete(ws)
      if (room?.size === 0) rooms.delete(boardId)
      sendToOthers(boardId, ws, { type: 'leave', peerId: peer.id })
    },
  }
}
