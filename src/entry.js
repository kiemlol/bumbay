import { radio, startup } from './startup.js'

// Start evaluating the game while the radio buffers. Only the first WebGL
// work needs to leave a little headroom for starting audio on mobile.
import('./main.js').catch((error) => {
  console.error(error)
  radio.stop()
  startup.fail('Không thể tải game. Kiểm tra kết nối và thử lại.')
})
