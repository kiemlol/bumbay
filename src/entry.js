import { radio, startup } from './startup.js'

// Do not delay the first paint and the town broadcast behind the game bundle.
import('./main.js').catch((error) => {
  console.error(error)
  radio.stop()
  startup.fail('Không thể tải game. Kiểm tra kết nối và thử lại.')
})
