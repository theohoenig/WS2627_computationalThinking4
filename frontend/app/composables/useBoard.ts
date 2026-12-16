import type { BoardObject, ObjectTemplate, Rect, StyleChanges, TextObject } from '~/types/canvas-object'
import type { Command, ObjectChanges } from '~/types/command'
import type { PresenceMessage } from '~/types/presence'

const TEXT_DEFAULTS = { text: '', fontSize: FONT_SIZES.M, bold: false }

// Starting attributes of a new object, per variant. Only variants with text get text attributes.
const DEFAULTS: Record<BoardObject['type'], Rect & Partial<TextObject>> = {
  'sticky-note': { x: 0, y: 0, width: GRID_SIZE * 8, height: GRID_SIZE * 8, ...TEXT_DEFAULTS },
  'text': { x: 0, y: 0, width: GRID_SIZE * 10, height: GRID_SIZE * 3, ...TEXT_DEFAULTS },
  'circle': { x: 0, y: 0, width: GRID_SIZE * 6, height: GRID_SIZE * 6 },
}

const COMMAND_TYPES: string[] = ['create', 'update', 'delete']

function isCommand(message: Command | PresenceMessage): message is Command {
  return COMMAND_TYPES.includes(message.type)
}

// The board state is the single source of truth for which objects exist and what they look like.
// Components only read it; every change is a command (see types/command.ts).
// Own commands are applied right away and sent to everyone else; commands from others are only applied.
export function useBoard() {
  const api = $fetch.create({ baseURL: useRuntimeConfig().public.apiBase, credentials: 'include' })
  const live = useLive()
  const presence = usePresence()
  const objects = useState<BoardObject[]>('objects', () => [])

  // Opens a board: loads its objects once, then keeps them current over the live connection.
  // The same connection also says who else is there; that goes to usePresence.
  // credentials: the backend only lets members of the board in, so it needs the login cookies.
  async function load(id: string) {
    objects.value = await api<BoardObject[]>(`/boards/${id}/objects`)
    await live.connect(id, message => (isCommand(message) ? apply(message) : presence.receive(message)))
  }

  function leave() {
    live.disconnect()
  }

  function apply(command: Command) {
    if (command.type === 'create') objects.value = [...objects.value, command.object]
    if (command.type === 'update') {
      objects.value = objects.value.map(object => (object.id === command.id ? ({ ...object, ...command.changes } as BoardObject) : object))
    }
    if (command.type === 'delete') objects.value = objects.value.filter(object => object.id !== command.id)
  }

  function run(command: Command) {
    apply(command)
    live.send(command)
  }

  function insert(object: BoardObject) {
    run({ type: 'create', object })
  }

  function addObject(template: ObjectTemplate, centerX: number, centerY: number) {
    const defaults = DEFAULTS[template.type]
    const id = crypto.randomUUID()
    const x = snapToGrid(centerX - defaults.width / 2)
    const y = snapToGrid(centerY - defaults.height / 2)
    insert({ ...defaults, ...template, id, x, y } as BoardObject)
    return id
  }

  // Works for every variant: the copy keeps all attributes except the id.
  function addCopy(source: BoardObject) {
    const id = crypto.randomUUID()
    insert({ ...source, id })
    return id
  }

  function removeObject(id: string) {
    run({ type: 'delete', id })
  }

  // Sent on every change; the backend waits for a pause before it saves.
  function updateObject(id: string, changes: ObjectChanges) {
    run({ type: 'update', id, changes })
  }

  function moveObject(id: string, x: number, y: number) {
    updateObject(id, { x, y })
  }

  function resizeObject(id: string, rect: Rect) {
    updateObject(id, rect)
  }

  function updateText(id: string, text: string) {
    updateObject(id, { text })
  }

  function updateStyle(id: string, changes: StyleChanges) {
    updateObject(id, changes)
  }

  return { objects: readonly(objects), load, leave, addObject, addCopy, removeObject, moveObject, resizeObject, updateText, updateStyle }
}
