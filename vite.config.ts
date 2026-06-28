import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/osrs': {
        target: 'https://prices.runescape.wiki',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/osrs/, '/api/v1/osrs'),
        headers: {
          'User-Agent': 'GEMoneyMakerOSRS - paolo3001alberda@gmail.com',
        },
      },
    },
  },
})
