import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // 화면에서 /api 로 시작하는 주소를 부르면 FastAPI 서버로 넘긴다
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
