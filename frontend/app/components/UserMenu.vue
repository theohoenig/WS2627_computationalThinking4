<script setup lang="ts">
import { LogIn as LogInIcon, LogOut as LogOutIcon } from '@lucide/vue'

// Shows who is logged in (avatar, name, logout) or a button to log in with Google.
// The page loads the user first, because without a login it shows nothing else.
const { user, login, logout } = useAuth()
</script>

<template>
  <div v-if="user" class="flex items-center gap-3">
    <img :src="user.avatarUrl" alt="" class="size-8 rounded-full" referrerpolicy="no-referrer">
    <span class="text-sm font-medium">{{ user.name }}</span>
    <Button variant="ghost" size="sm" @click="logout">
      <LogOutIcon />
      Abmelden
    </Button>
  </div>
  <Button v-else variant="outline" @click="login">
    <LogInIcon />
    Mit Google anmelden
  </Button>
</template>
