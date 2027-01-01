import { defineConfig } from 'vite';
import { resolve } from 'path';
import kaiFont from './vite-plugin-kai.js';

export default defineConfig({
  plugins: [kaiFont()], // chữ Hán toàn web dùng Khải thể
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false
      },
      '/ws': {
        target: 'ws://localhost:5000',
        ws: true
      }
    }
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        detail: resolve(__dirname, 'detail-list.html'),
        history: resolve(__dirname, 'chat-history.html'),
        quiz: resolve(__dirname, 'quiz-game.html'),
        lesson: resolve(__dirname, 'lesson-online.html'),
        rules: resolve(__dirname, 'han-viet-rules.html'),
        grammar: resolve(__dirname, 'hsk-grammar.html'),
        phonetics: resolve(__dirname, 'chinese-phonetics.html'),
        radicals: resolve(__dirname, 'chinese-radicals.html'),
        hanzi: resolve(__dirname, 'hanzi-writer.html'),
        texts: resolve(__dirname, 'lesson-texts.html'),
        vocabPractice: resolve(__dirname, 'vocab-practice.html'),
        reading: resolve(__dirname, 'reading-practice.html'),
        rank: resolve(__dirname, 'rank.html'),
        dictation: resolve(__dirname, 'video-dictation.html'),
        writing: resolve(__dirname, 'writing-practice.html'),
        speaking: resolve(__dirname, 'speaking-practice.html'),
        documents: resolve(__dirname, 'documents.html'),
        sentenceReorder: resolve(__dirname, 'sentence-reorder.html'),
        aiDialogue: resolve(__dirname, 'ai-dialogue.html'),
        translation: resolve(__dirname, 'translation-practice.html'),
        bobaGame: resolve(__dirname, 'boba-game.html'),
        groceryGame: resolve(__dirname, 'grocery-game.html'),
        games: resolve(__dirname, 'games.html'),
        shopGames: resolve(__dirname, 'shop-games.html'),
        farmGame: resolve(__dirname, 'farm-game.html'),
        clothesGame: resolve(__dirname, 'clothes-game.html'),
        banhmiGame: resolve(__dirname, 'banhmi-game.html'),
        cavienGame: resolve(__dirname, 'cavien-game.html'),
        myphamGame: resolve(__dirname, 'mypham-game.html'),
        stationeryGame: resolve(__dirname, 'stationery-game.html'),
        restaurantGame: resolve(__dirname, 'restaurant-game.html')
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('pinyin-pro')) return 'vendor-pinyin';
            return 'vendor';
          }
          if (id.includes('grammar_hsk')) {
            return 'hsk-grammar-data';
          }
          if (id.includes('notebook_games_hub') || id.includes('notebook_cannon_game') || id.includes('notebook_snake_game') || id.includes('notebook_mahjong_game')) {
            return 'games-data';
          }
        }
      }
    },
    chunkSizeWarningLimit: 1200
  }
});
