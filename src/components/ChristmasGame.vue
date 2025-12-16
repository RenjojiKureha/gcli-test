<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useGameLogic } from '../composables/useGameLogic'
import { api } from '../services/api'

// Sub-components
import Leaderboard from './Leaderboard.vue'
import GameBoard from './GameBoard.vue'
import GameHeader from './GameHeader.vue'
import UserBar from './UserBar.vue'
import AuthModal from './AuthModal.vue'

// --- Game Logic ---
const game = useGameLogic()

// --- User State ---
const currentUser = ref(null)
const showAuth = ref(false)
const authMode = ref('login')
const authModalRef = ref(null)
const leaderboard = ref([])

// --- API Interactions ---
const fetchLeaderboard = async () => {
    try {
        leaderboard.value = await api.getLeaderboard()
    } catch (e) {
        console.error("Failed to fetch leaderboard", e)
    }
}

const handleAuthSubmit = async (formData) => {
    try {
        const action = authMode.value === 'login' ? api.login : api.register
        const data = await action(formData.username, formData.password)
        
        if (data.success) {
            currentUser.value = data.username
            showAuth.value = false
            // If registered, maybe auto-login or just stay logged in
        } else {
            authModalRef.value?.setError(data.error || '操作失败')
        }
    } catch (e) {
        authModalRef.value?.setError('网络错误')
    }
}

// Watch game over to submit score
watch(() => game.isGameOver.value, (isOver) => {
    if (isOver && currentUser.value) {
        api.submitScore(currentUser.value, game.score.value)
           .then(fetchLeaderboard)
    }
})

// --- Interaction Logic ---
const onPointerDown = (index, e) => {
  if (game.isGameOver.value || game.isProcessing.value || game.isPaused.value) return
  game.dragState.index = index
  game.dragState.startX = e.clientX
  game.dragState.startY = e.clientY
  game.dragState.dx = 0
  game.dragState.dy = 0
  game.dragState.active = true
  e.target.setPointerCapture(e.pointerId)
}

const onPointerMove = (e) => {
  if (!game.dragState.active) return
  game.dragState.dx = e.clientX - game.dragState.startX
  game.dragState.dy = e.clientY - game.dragState.startY
}

const onPointerUp = (e) => {
  if (!game.dragState.active) return
  const { index, dx, dy } = game.dragState
  const moveThreshold = 30
  
  game.dragState.active = false
  game.dragState.dx = 0
  game.dragState.dy = 0
  try {
      e.target.releasePointerCapture(e.pointerId)
  } catch(e){} // prevent error if lost capture

  if (Math.abs(dx) > moveThreshold || Math.abs(dy) > moveThreshold) {
    let targetIndex = -1
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) targetIndex = index + 1
      else targetIndex = index - 1
    } else {
      if (dy > 0) targetIndex = index + game.COLS
      else targetIndex = index - game.COLS
    }
    
    if (game.isValidNeighbor(index, targetIndex)) {
      game.handleSwapAttempt(index, targetIndex)
    }
    game.selectedIndex.value = null
  } else {
    // Handle Click Selection
    if (game.selectedIndex.value === null) {
      game.selectedIndex.value = index
    } else if (game.selectedIndex.value === index) {
      game.selectedIndex.value = null
    } else if (game.isValidNeighbor(game.selectedIndex.value, index)) {
      game.handleSwapAttempt(game.selectedIndex.value, index)
      game.selectedIndex.value = null
    } else {
      game.selectedIndex.value = index
    }
  }
  game.dragState.index = null
}

const onGlobalPointerUp = (e) => {
   if (game.dragState.active) {
     onPointerUp(e)
   }
}

// --- Snow Effect (Local UI logic) ---
const snowflakes = ref([])
const initSnow = () => {
  snowflakes.value = Array.from({ length: 80 }).map((_, i) => ({
    id: i,
    style: {
      left: Math.random() * 100 + 'vw',
      width: (Math.random() * 6 + 4) + 'px',
      height: (Math.random() * 6 + 4) + 'px',
      opacity: Math.random() * 0.5 + 0.3,
      filter: `blur(${Math.random() * 2}px)`,
      animationDuration: (Math.random() * 5 + 5) + 's', 
      animationDelay: (Math.random() * 5) + 's' 
    }
  }))
}

onMounted(() => {
    initSnow()
    fetchLeaderboard()
    window.addEventListener('pointerup', onGlobalPointerUp)
    window.addEventListener('touchend', onGlobalPointerUp)
})

onUnmounted(() => {
    window.removeEventListener('pointerup', onGlobalPointerUp)
    window.removeEventListener('touchend', onGlobalPointerUp)
})
</script>

<template>
  <div class="game-container">
    <div class="snow-container">
        <div v-for="flake in snowflakes" :key="flake.id" class="snowflake" :style="flake.style"></div>
    </div>

    <div class="effects-layer">
        <div 
            v-for="star in game.flyingItems.value" 
            :key="star.id" 
            class="flying-star"
            :style="star.style || {}" 
        >
            {{ star.icon }}
        </div>
    </div>

    <UserBar 
      :currentUser="currentUser" 
      @logout="currentUser = null" 
      @openAuth="(mode) => { authMode = mode; showAuth = true; }" 
    />

    <div class="layout-wrapper">
        <div class="game-area">
            <GameHeader 
              :score="game.score.value" 
              :timeLeft="game.timeLeft.value"
              :isPaused="game.isPaused.value"
              @togglePause="game.togglePause"
              @restart="game.initGame"
            />

            <GameBoard 
              :grid="game.grid.value"
              :selectedIndex="game.selectedIndex.value"
              :dragState="game.dragState"
              :rows="game.ROWS"
              :cols="game.COLS"
              @pointerDown="onPointerDown"
              @pointerMove="onPointerMove"
              @pointerUp="onPointerUp"
            />
        </div>

        <Leaderboard :leaderboard="leaderboard" />
    </div>

    <!-- Start Screen Modal -->
    <div v-if="!game.hasStarted.value" class="modal-overlay">
      <div class="modal-content welcome-modal">
        <h1>🎄 圣诞消消乐 🎄</h1>
        <p>消除节日图标，创造连击，冲击圣诞老人榜单！</p>
        <div v-if="!currentUser" class="login-hint">(登录后可保存分数上榜哦)</div>
        <button class="start-btn" @click="game.startGame">开始游戏 🎁</button>
      </div>
    </div>

    <!-- Pause Modal -->
    <div v-if="game.isPaused.value && !game.isGameOver.value && game.hasStarted.value" class="modal-overlay">
      <div class="modal-content pause-modal">
        <h2>已暂停</h2>
        <button @click="game.togglePause">继续游戏</button>
      </div>
    </div>

    <!-- Game Over Modal -->
    <div v-if="game.isGameOver.value" class="modal-overlay">
      <div class="modal-content">
        <h2>🎄 圣诞快乐! 🎄</h2>
        <p>时间到!</p>
        <div class="final-score">最终得分: {{ game.score.value }}</div>
        <div v-if="!currentUser" class="login-hint">未登录，分数无法保存</div>
        <div v-else class="login-hint">分数已提交!</div>
        <button @click="game.initGame">再来一局 🔄</button>
      </div>
    </div>

    <AuthModal 
      v-if="showAuth" 
      ref="authModalRef"
      :mode="authMode"
      @close="showAuth = false"
      @submit="handleAuthSubmit"
      @switchMode="(m) => authMode = m"
    />
  </div>
</template>

<style scoped>
.game-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  background: linear-gradient(to bottom, #0f2027, #203a43, #2c5364);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: white;
  touch-action: none;
}

.layout-wrapper {
    display: flex;
    gap: 2rem;
    align-items: center;
    justify-content: center;
    width: 100%;
    max-width: 1200px;
    height: 100%;
    padding: 20px;
    flex-direction: row-reverse;
}

.game-area {
    display: flex;
    flex-direction: column;
    align-items: center;
}

.modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.8); display: flex; justify-content: center; align-items: center; z-index: 9999 !important; backdrop-filter: blur(5px); }
.modal-content { background: white; color: #333; padding: 30px; border-radius: 16px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 4px solid #c0392b; }
.pause-modal { border-color: #2c3e50; }
.modal-content h2 { color: #c0392b; margin-top: 0; }
.pause-modal h2 { color: #2c3e50; }
.final-score { font-size: 2rem; margin: 20px 0; font-weight: bold; color: #27ae60; }
.login-hint { margin: 10px 0; color: #e67e22; font-size: 0.9rem; }
.welcome-modal h1 { color: #c0392b; font-size: 2.5rem; margin-bottom: 10px; text-shadow: 2px 2px 0px rgba(0,0,0,0.1); }
.welcome-modal p { font-size: 1.2rem; color: #555; margin-bottom: 30px; }
.start-btn { font-size: 1.5rem; padding: 15px 40px; background: linear-gradient(to bottom, #2ecc71, #27ae60); border: none; border-bottom: 4px solid #219150; box-shadow: 0 4px 15px rgba(46, 204, 113, 0.4); transition: all 0.2s; }
.start-btn:hover { background: linear-gradient(to bottom, #27ae60, #219150); transform: translateY(2px); border-bottom-width: 2px; box-shadow: 0 2px 10px rgba(46, 204, 113, 0.3); }
button { background: #c0392b; color: white; border: none; padding: 10px 20px; font-size: 1.1rem; border-radius: 8px; cursor: pointer; transition: background 0.2s; }
button:hover { background: #e74c3c; }
.snowflake { position: absolute; top: -10px; width: 10px; height: 10px; background: white; border-radius: 50%; opacity: 0.8; animation: fall linear infinite; pointer-events: none; }
@keyframes fall { to { transform: translateY(105vh); } }

.effects-layer {
    position: fixed;
    top: 0; left: 0; width: 100%; height: 100%;
    pointer-events: none;
    z-index: 999;
}
.flying-star {
    position: absolute;
    font-size: 1.5rem;
    transition: all 0.8s cubic-bezier(0.19, 1, 0.22, 1);
    filter: drop-shadow(0 0 5px gold);
    pointer-events: none;
}

@media (max-width: 900px) {
    .layout-wrapper {
        flex-direction: column;
        overflow-y: auto;
    }
    .game-container {
        overflow-y: auto;
        height: auto;
        min-height: 100vh;
    }
}
</style>