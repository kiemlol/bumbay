import { audioReady, radio, startup } from './startup.js'

// Do not delay the first paint and the town broadcast behind the game bundle.
Promise.resolve(audioReady)
  .then(() => import('./main.js'))
  .catch((error) => {
    console.error(error)
    radio.stop()
    startup.fail('Không thể tải game. Kiểm tra kết nối và thử lại.')
  })
