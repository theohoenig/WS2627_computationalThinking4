import type { BoardObject, Rect, StyleChanges } from '~/types/canvas-object'

export type ObjectChanges = Partial<Rect> & StyleChanges & { text?: string }

// One change to the objects of a board. Every change is a command: the own ones
// are sent to the backend, the ones from others arrive from it, and both are applied the same way.
export type Command =
  | { type: 'create'; object: BoardObject }
  | { type: 'update'; id: string; changes: ObjectChanges }
  | { type: 'delete'; id: string }
