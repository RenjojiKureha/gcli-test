<script setup>
defineProps({
  leaderboard: Array
})
</script>

<template>
  <div class="leaderboard-panel">
    <h3 class="lb-title">🎅 圣诞榜单 📜</h3>
    <div class="lb-list-container">
      <div v-if="leaderboard.length === 0" class="no-scores">
        暂无记录。快来玩一局吧！ 🎄
      </div>
      <ul v-else class="lb-list">
        <li v-for="(entry, idx) in leaderboard" :key="entry.id" class="lb-item">
          <div class="lb-rank">#{{ idx + 1 }}</div>
          <div class="lb-info">
            <div class="lb-user">{{ entry.username }}</div>
            <span class="lb-score">{{ entry.score }} 分</span>
            <span class="lb-date">{{ entry.date }}</span>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.leaderboard-panel {
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(10px);
    border: 2px solid rgba(212, 175, 55, 0.5); /* Gold border */
    border-radius: 16px;
    padding: 20px;
    width: 300px;
    height: min(600px, 80vh);
    display: flex;
    flex-direction: column;
    box-shadow: 0 8px 32px rgba(0,0,0,0.3);
}

.lb-title {
    text-align: center;
    color: #ffd700;
    margin: 0 0 15px 0;
    font-size: 1.5rem;
    text-shadow: 0 2px 4px rgba(0,0,0,0.5);
    border-bottom: 2px dashed rgba(255,255,255,0.2);
    padding-bottom: 10px;
}

.lb-list-container {
    flex: 1;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255,255,255,0.3) transparent;
}

.lb-list-container::-webkit-scrollbar { width: 6px; }
.lb-list-container::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.3); border-radius: 3px; }

.lb-list {
    list-style: none;
    padding: 0;
    margin: 0;
}

.lb-item {
    display: flex;
    align-items: center;
    background: rgba(0,0,0,0.2);
    margin-bottom: 8px;
    padding: 10px;
    border-radius: 8px;
    border: 1px solid rgba(255,255,255,0.05);
    transition: transform 0.2s;
}

.lb-item:hover {
    background: rgba(255,255,255,0.1);
    transform: translateX(5px);
}

.lb-rank {
    font-size: 1.2rem;
    font-weight: bold;
    color: #e74c3c;
    width: 40px;
    text-align: center;
    margin-right: 10px;
}

.lb-item:nth-child(1) .lb-rank { color: #ffd700; font-size: 1.5rem; }
.lb-item:nth-child(2) .lb-rank { color: #c0c0c0; font-size: 1.4rem; }
.lb-item:nth-child(3) .lb-rank { color: #cd7f32; font-size: 1.3rem; }

.lb-info {
    display: flex;
    flex-direction: column;
    flex: 1;
}

.lb-user {
    font-weight: bold;
    color: #3498db;
    font-size: 1.1rem;
}

.lb-score {
    font-weight: bold;
    color: #2ecc71;
    font-size: 1.1rem;
}

.lb-date {
    font-size: 0.8rem;
    color: rgba(255,255,255,0.6);
}

.no-scores {
    text-align: center;
    color: rgba(255,255,255,0.5);
    margin-top: 50px;
    font-style: italic;
}

@media (max-width: 900px) {
    .leaderboard-panel {
        width: 90%;
        max-width: 600px;
        height: auto;
        min-height: 200px;
        margin-top: 20px;
    }
}
</style>