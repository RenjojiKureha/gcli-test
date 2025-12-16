<script setup>
defineProps({
  currentUser: String
})

defineEmits(['logout', 'openAuth'])
</script>

<template>
  <div class="user-bar">
    <div v-if="currentUser">
      <span>欢迎, {{ currentUser }} 🎅</span>
      <button class="small-btn" @click="$emit('logout')">退出</button>
    </div>
    <div v-else>
      <button class="small-btn" @click="$emit('openAuth', 'login')">登录</button>
      <button class="small-btn" @click="$emit('openAuth', 'register')">注册</button>
    </div>
  </div>
</template>

<style scoped>
.user-bar {
    position: absolute;
    top: 20px;
    right: 20px;
    z-index: 1000;
    background: rgba(0,0,0,0.4);
    padding: 10px 20px;
    border-radius: 20px;
    display: flex;
    gap: 10px;
    align-items: center;
}
.small-btn {
    padding: 5px 15px;
    font-size: 0.9rem;
    background: #e67e22;
    margin-left: 10px;
    border: none;
    color: white;
    cursor: pointer;
    border-radius: 4px;
}
.small-btn:hover {
    background: #d35400;
}
</style>