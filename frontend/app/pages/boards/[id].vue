<script setup lang="ts">
import type { Component } from 'vue'
import type { BoardObject, GestureMode, ObjectTemplate, Rect } from '~/types/canvas-object'
import { House as HouseIcon } from '@lucide/vue'
import { CircleShape, PlainText, StickyNote } from '#components'

// Which component renders which variant of canvas object.
const VARIANTS: Record<BoardObject['type'], Component> = {
  'sticky-note': StickyNote,
  'text': PlainText,
  'circle': CircleShape,
}

const { objects, load, leave, addObject, resizeObject, updateText, updateStyle } = useBoard()
const { peers, moveCursor, select, lockedBy } = usePresence()
// Leave before the next page loads, so the overview no longer counts this user as on the board.
onBeforeRouteLeave(leave)
const board = await useBoards().getBoard(useRoute().params.id as string)
if (board) await load(board.id)

// Local UI state of this user; it is not part of the shared board state.
const scale = ref(1)
const offset = ref({ x: 0, y: 0 })
const selectedId = ref<string | null>(null)
const editingId = ref<string | null>(null)
const followingId = ref<string | null>(null)

const gesture = useObjectGesture(scale)
useShortcuts(selectedId, editingId)

const selectedObject = computed(() => objects.value.find(object => object.id === selectedId.value))

// The context bar lives in screen space, centered above the selected object.
const contextBarPosition = computed(() => {
  const object = selectedObject.value
  if (!object) return {}
  const left = offset.value.x + (object.x + object.width / 2) * scale.value
  const top = offset.value.y + object.y * scale.value - 12
  return { left: `${left}px`, top: `${top}px` }
})

// The others see what this user selected, and cannot touch it meanwhile.
watch(selectedId, id => select(id))

// Sent in canvas coordinates, so the cursor lands on the same spot for everyone, whatever their zoom.
function onPointerMove(event: PointerEvent) {
  moveCursor((event.clientX - offset.value.x) / scale.value, (event.clientY - offset.value.y) / scale.value)
}

// Following keeps the followed person's cursor in the middle of the screen.
// Scrolling or panning yourself ends it.
const followed = computed(() => peers.value.find(peer => peer.id === followingId.value))
watch(() => followed.value?.cursor, (cursor) => {
  if (cursor) offset.value = { x: window.innerWidth / 2 - cursor.x * scale.value, y: window.innerHeight / 2 - cursor.y * scale.value }
})

function onCanvasPointerDown() {
  selectedId.value = null
  followingId.value = null
}

// Objects someone else has selected get that person's color as a frame.
function lockStyle(object: BoardObject) {
  const peer = lockedBy(object.id)
  return peer ? { outline: `2px solid ${peerColor(peer.id)}`, outlineOffset: '2px', cursor: 'not-allowed' } : {}
}

function onGrab(object: BoardObject, event: PointerEvent, mode: GestureMode) {
  if (lockedBy(object.id)) return
  selectedId.value = object.id
  if (editingId.value !== object.id) gesture.start(event, object, mode)
}

// New objects appear in the middle of the visible area and open straight into editing if they have text.
function onAdd(template: ObjectTemplate) {
  const centerX = (window.innerWidth / 2 - offset.value.x) / scale.value
  const centerY = (window.innerHeight / 2 - offset.value.y) / scale.value
  const id = addObject(template, centerX, centerY)
  onEdit(objects.value.find(object => object.id === id)!)
}

function onEdit(object: BoardObject) {
  if (lockedBy(object.id)) return
  selectedId.value = object.id
  if ('text' in object) editingId.value = object.id
}
</script>

<template>
  <div v-if="!board" class="flex h-screen flex-col items-center justify-center gap-4">
    <p>Dieses Board gibt es nicht, oder du bist kein Mitglied.</p>
    <Button as-child variant="outline">
      <NuxtLink to="/">Zur Übersicht</NuxtLink>
    </Button>
  </div>
  <div v-else>
    <InfiniteCanvas
      v-model:scale="scale"
      v-model:offset="offset"
      @pointerdown="onCanvasPointerDown"
      @pointermove="onPointerMove"
      @wheel="followingId = null"
    >
      <component
        :is="VARIANTS[object.type]"
        v-for="object in objects"
        :key="object.id"
        :object="object"
        :selected="object.id === selectedId"
        :editing="object.id === editingId"
        :style="lockStyle(object)"
        @grab="(event: PointerEvent, mode: GestureMode) => onGrab(object, event, mode)"
        @edit="onEdit(object)"
        @edit-end="editingId = null"
        @text="(text: string) => updateText(object.id, text)"
        @resize="(rect: Rect) => resizeObject(object.id, rect)"
      />
    </InfiniteCanvas>
    <ObjectContextBar
      v-if="selectedObject"
      :object="selectedObject"
      :style="contextBarPosition"
      @change="changes => updateStyle(selectedObject!.id, changes)"
    />
    <PeerCursors :peers="peers" :scale="scale" :offset="offset" />
    <PeerAvatars :peers="peers" :following-id="followingId" @follow="peerId => followingId = peerId" />
    <ObjectToolbar @add="onAdd" />
    <NuxtLink
      to="/"
      aria-label="Back to all boards"
      class="fixed left-6 top-6 flex size-10 items-center justify-center rounded-xl border bg-white shadow-lg hover:bg-muted"
    >
      <HouseIcon class="size-5" />
    </NuxtLink>
  </div>
</template>
