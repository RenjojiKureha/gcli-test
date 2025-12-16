<script setup>
import { reactive, ref } from 'vue'

const props = defineProps({
  mode: String
})

const emit = defineEmits(['close', 'submit', 'switchMode'])

const form = reactive({ username: '', password: '' })
const error = ref('')

const handleSubmit = () => {
    if (!form.username || !form.password) {
        error.value = '请输入用户名和密码'
        return
    }
    emit('submit', { ...form })
}

const switchMode = (newMode) => {
    error.value = ''
    emit('switchMode', newMode)
}

// Expose error setting to parent
const setError = (msg) => {
    error.value = msg
}

defineExpose({ setError })
</script>

<template>
  <div class="modal-overlay">
    <div class="modal-content auth-modal">
      <h2>{{ mode === 'login' ? '登录' : '注册' }}</h2>
      <div class="form-group">
        <input type="text" v-model="form.username" placeholder="用户名" />
      </div>
      <div class="form-group">
        <input type="password" v-model="form.password" placeholder="密码" />
      </div>
      <div v-if="error" class="error-msg">{{ error }}</div>
      
      <button @click="handleSubmit">{{ mode === 'login' ? '登录' : '注册' }}</button>
      
      <div class="auth-switch">
        <span v-if="mode === 'login'">还没账号? <a @click="switchMode('register')">去注册</a></span>
        <span v-else>已有账号? <a @click="switchMode('login')">去登录</a></span>
        <br/><a class="close-link" @click="$emit('close')">关闭</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.8); display: flex; justify-content: center; align-items: center; z-index: 9999 !important; backdrop-filter: blur(5px); }
.modal-content { background: white; color: #333; padding: 30px; border-radius: 16px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 4px solid #c0392b; }
.auth-modal input {
    display: block;
    width: 100%;
    padding: 10px;
    margin: 10px 0;
    border-radius: 5px;
    border: 1px solid #ccc;
    font-size: 1rem;
}
.error-msg {
    color: #e74c3c;
    margin-bottom: 10px;
}
.auth-switch {
    margin-top: 15px;
    font-size: 0.9rem;
    color: #555;
}
.auth-switch a {
    color: #3498db;
    cursor: pointer;
    text-decoration: underline;
}
.close-link {
    display: inline-block;
    margin-top: 10px;
    color: #999 !important;
    cursor: pointer;
}
button { background: #c0392b; color: white; border: none; padding: 10px 20px; font-size: 1.1rem; border-radius: 8px; cursor: pointer; transition: background 0.2s; }
button:hover { background: #e74c3c; }
</style>