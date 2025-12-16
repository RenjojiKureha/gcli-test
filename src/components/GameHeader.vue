<script setup>
defineProps({
  score: Number,
  timeLeft: Number,
  isPaused: Boolean
})

defineEmits(['togglePause', 'restart'])
</script>

<template>
  <div class="header">
    <div class="score-box">
      <span class="label">得分</span>
      <span class="value">{{ score }}</span>
    </div>
    
    <div class="controls">
      <button class="icon-btn" @click="$emit('togglePause')">{{ isPaused ? '▶️' : '⏸️' }}</button>
      <button class="icon-btn" @click="$emit('restart')" title="重新开始">🔄</button>
    </div>

    <div class="timer-box" :class="{ urgent: timeLeft < 30 }">⏳ {{ timeLeft }}s</div>
  </div>
</template>

<style scoped>
.header { display: flex; gap: 20px; margin-bottom: 20px; z-index: 5; align-items: center; }
.controls { display: flex; gap: 10px; }
.icon-btn { background: rgba(255,255,255,0.2); border: 1px solid rgba(255,255,255,0.4); color: white; padding: 8px 12px; border-radius: 8px; cursor: pointer; font-size: 1.5rem; transition: background 0.2s; }
.icon-btn:hover { background: rgba(255,255,255,0.4); }
.score-box { background: linear-gradient(135deg, #d4af37, #f7e98e, #d4af37); padding: 8px 16px; border-radius: 8px; border: 2px solid #b8860b; box-shadow: 0 4px 10px rgba(0,0,0,0.3); color: #5c4004; font-weight: bold; display: flex; flex-direction: column; align-items: center; min-width: 80px; position: relative; }
.timer-box { background: rgba(0,0,0,0.5); padding: 8px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.3); display: flex; align-items: center; font-size: 1.2rem; font-weight: bold; }
.timer-box.urgent { color: #ff4444; border-color: #ff4444; animation: pulse 1s infinite; }
@keyframes pulse { 0% { transform: scale(1); } 50% { transform: scale(1.05); } 100% { transform: scale(1); } }
</style>