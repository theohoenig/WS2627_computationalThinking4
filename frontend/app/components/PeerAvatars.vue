<script setup lang="ts">
import type { Peer } from '~/types/presence'

// Who else is on the board. A click on an avatar follows that person; another click stops it.
defineProps<{ peers: readonly Peer[]; followingId: string | null }>()
const emit = defineEmits<{ follow: [peerId: string | null] }>()
</script>

<template>
  <div class="fixed right-6 top-6 flex -space-x-2">
    <button
      v-for="peer in peers"
      :key="peer.id"
      :title="followingId === peer.id ? `${peer.user.name} nicht mehr folgen` : `${peer.user.name} folgen`"
      class="size-10 rounded-full bg-white ring-2 transition-transform hover:z-10 hover:scale-110"
      :class="followingId === peer.id ? 'ring-4' : ''"
      :style="{ '--tw-ring-color': peerColor(peer.id) }"
      @click="emit('follow', followingId === peer.id ? null : peer.id)"
    >
      <img v-if="peer.user.avatarUrl" referrerpolicy="no-referrer" :src="peer.user.avatarUrl" :alt="peer.user.name" class="size-full rounded-full">
      <span v-else class="text-sm font-medium">{{ peer.user.name[0] }}</span>
    </button>
  </div>
</template>
