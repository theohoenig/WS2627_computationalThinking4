<script setup lang="ts">
import type { Peer } from '~/types/presence'

// Everyone else's mouse, with their name. The positions are in canvas coordinates;
// they are drawn in screen space, so a cursor keeps its size at every zoom.
defineProps<{ peers: readonly Peer[]; scale: number; offset: { x: number; y: number } }>()
</script>

<template>
  <template v-for="peer in peers" :key="peer.id">
    <div
      v-if="peer.cursor"
      class="pointer-events-none fixed left-0 top-0"
      :style="{ transform: `translate(${offset.x + peer.cursor.x * scale}px, ${offset.y + peer.cursor.y * scale}px)` }"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" :fill="peerColor(peer.id)" stroke="white">
        <path d="M1 1 L17 7 L10 10 L7 17 Z" />
      </svg>
      <span class="ml-4 whitespace-nowrap rounded px-1.5 py-0.5 text-xs text-white" :style="{ background: peerColor(peer.id) }">
        {{ peer.user.name }}
      </span>
    </div>
  </template>
</template>
