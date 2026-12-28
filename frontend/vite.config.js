import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // 팀원의 서버(backend/)로 넘길 주소. 배포한 곳에서는 vercel.json이 같은 일을 한다
    proxy: Object.fromEntries(
      ['^/documents/read$', '^/guide$', '^/chat$', '^/sessions', '^/users/'].map((path) => [
        path,
        'http://127.0.0.1:8000',
      ]),
    ),
  },
})
