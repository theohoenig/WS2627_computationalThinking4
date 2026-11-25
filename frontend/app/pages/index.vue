<script setup lang="ts">
import type { Board } from '~/types/board'
import { Pencil as PencilIcon, Plus as PlusIcon, Trash2 as TrashIcon, UserPlus as UserPlusIcon } from '@lucide/vue'

// Overview of my boards: open, create, rename and delete them and add members.
// Without a login there are no boards to show, only the login button.
const { user, load: loadUser } = useAuth()
const { boards, load, addBoard, renameBoard, removeBoard, addMember } = useBoards()
await loadUser()
if (user.value) await load()

// No window.prompt/confirm here: they are not supported in every browser (e.g. the editor preview).
// A new board gets a default name and can be renamed inline afterwards.
async function onAdd() {
  await navigateTo(`/boards/${await addBoard('Neues Board')}`)
}

const editingId = ref<string>()
const vFocus = { mounted: (el: HTMLInputElement) => el.select() }

// Enter and the blur that follows both land here, so only the first one counts.
function onRename(board: Board, name: string) {
  if (editingId.value !== board.id) return
  editingId.value = undefined
  name = name.trim()
  if (name && name !== board.name) renameBoard(board.id, name)
}

// A member is added by email. That only works for someone who has logged in once.
const memberFormId = ref<string>()
const memberNotFound = ref(false)

function openMemberForm(board: Board) {
  memberFormId.value = board.id
  memberNotFound.value = false
}

async function onAddMember(board: Board, email: string) {
  if (await addMember(board.id, email)) memberFormId.value = undefined
  else memberNotFound.value = true
}

// Deleting a board also deletes every object on it, so the first click only arms the button.
const armedId = ref<string>()

function onRemove(board: Board) {
  if (armedId.value === board.id) removeBoard(board.id)
  else armedId.value = board.id
}
</script>

<template>
  <main v-if="!user" class="flex min-h-screen items-center justify-center">
    <UserMenu />
  </main>

  <main v-else class="mx-auto max-w-5xl p-8">
    <div class="mb-6 flex justify-end">
      <UserMenu />
    </div>

    <div class="mb-8 flex items-center justify-between">
      <h1 class="text-2xl font-semibold">
        Boards
      </h1>
      <Button @click="onAdd">
        <PlusIcon />
        Neues Board
      </Button>
    </div>

    <p v-if="!boards.length" class="text-muted-foreground">
      Noch keine Boards – leg das erste an.
    </p>

    <ul class="flex flex-col gap-3">
      <li
        v-for="board in boards"
        :key="board.id"
        class="group relative rounded-xl border bg-white shadow-sm transition-shadow hover:shadow-md"
      >
        <input
          v-if="editingId === board.id"
          :value="board.name"
          class="w-full rounded-xl bg-transparent py-4 pl-5 pr-32 font-medium outline-none"
          v-focus
          @keydown.enter="onRename(board, ($event.target as HTMLInputElement).value)"
          @keydown.esc="editingId = undefined"
          @blur="onRename(board, ($event.target as HTMLInputElement).value)"
        >
        <div v-else-if="memberFormId === board.id" class="py-4 pl-5 pr-32">
          <input
            type="email"
            placeholder="E-Mail des neuen Mitglieds"
            class="w-full bg-transparent outline-none"
            v-focus
            @input="memberNotFound = false"
            @keydown.enter="onAddMember(board, ($event.target as HTMLInputElement).value)"
            @keydown.esc="memberFormId = undefined"
            @blur="memberFormId = undefined"
          >
          <p v-if="memberNotFound" class="mt-1 text-sm text-destructive">
            Mit dieser E-Mail hat sich noch niemand angemeldet.
          </p>
        </div>
        <NuxtLink v-else :to="`/boards/${board.id}`" class="flex items-center gap-4 py-4 pl-5 pr-32">
          <span class="truncate font-medium">{{ board.name }}</span>
          <span class="shrink-0 text-sm text-muted-foreground">{{ new Date(board.createdAt).toLocaleDateString('de-DE') }}</span>
          <span class="ml-auto flex shrink-0 -space-x-2">
            <img
              v-for="(member, index) in board.members"
              :key="index"
              :src="member.avatarUrl ?? undefined"
              :alt="member.name"
              :title="member.name"
              class="size-7 rounded-full bg-muted ring-2 ring-white"
              referrerpolicy="no-referrer"
            >
          </span>
        </NuxtLink>
        <div
          class="absolute right-3 top-1/2 flex -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
          @mouseleave="armedId = undefined"
        >
          <Button variant="ghost" size="icon-sm" aria-label="Add member" @click="openMemberForm(board)">
            <UserPlusIcon />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Rename board" @click="editingId = board.id">
            <PencilIcon />
          </Button>
          <Button
            :variant="armedId === board.id ? 'destructive' : 'ghost'"
            :size="armedId === board.id ? 'sm' : 'icon-sm'"
            aria-label="Delete board"
            @click="onRemove(board)"
          >
            <TrashIcon />
            <span v-if="armedId === board.id">Löschen?</span>
          </Button>
        </div>
      </li>
    </ul>
  </main>
</template>
