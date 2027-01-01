import { frames, titles } from '../nameplates.js'
import { pets } from '../pets.js'

// A post can be liked, opened or shared locally before its upload returns.
// The server derives the same public key from the authenticated author.
export const postKey = (author, tag) => author + '-' + tag
export const locals = ['mai', 'bun']
export const person = (name, pet, bio = '', color = 0) => ({ name, pet, bio, color })
export const pair = (a, b) => [a, b].sort().join(':')
export const blank = () => ({
  users: {
    mai: person('Mai Hải Đăng', 3, 'Hướng dẫn viên ở Vịnh Bông', 1),
    bun: person('Bún Hồ Thông', 10, 'Mê câu cá và ngắm bình minh', 2),
  },
  posts: [
    {
      id: 'welcome',
      by: 'mai',
      at: 0,
      body: 'Từ ghế ven sông nhìn sang bên kia bờ, hai cây cầu lên đèn đẹp lắm. Ai có ảnh buổi tối ở đây cho Mai xem với nhé!',
      art: 'quay',
      likes: [],
      comments: [{ by: 'bun', body: 'Hẹn ở cây cầu phía đông nha 🌅', at: 0 }],
    },
    {
      id: 'pier',
      by: 'bun',
      at: 0,
      body: 'Sáng nay ở Trại Hồ Thông 🎣 Nhớ cầm cần trong Túi đồ trước khi ra bến nhé!',
      art: 'lake',
      likes: ['mai'],
      comments: [],
    },
  ],
  links: {},
})
const words = (s, max) => (typeof s === 'string' ? s.trim().slice(0, max) : '')
export const textLimit = 1200
const validPet = (i) => Number.isInteger(i) && pets[i]
const check = (yes, message = 'Thao tác không hợp lệ') => {
  if (!yes) throw Error(message)
}
// Both local play and the hosted worker apply the same authorisation and
// relationship rules. No action accepts an author supplied by the client.
export function change(hub, me, input, now, id, media, canWearAdmin = false) {
  const { users, posts, links } = hub
  const { type, to, target } = input
  const body = words(input.body, textLimit)
  const contact = typeof to === 'string' && Object.hasOwn(users, to) && to !== me
  const post = posts.find((p) => p.id === target)
  const key = pair(me, to)
  const author = users[me]
  if (type === 'register') {
    if (!author) {
      const pet = validPet(input.pet) ? input.pet : 0
      users[me] = person(pets[pet].nick + ' ' + me.slice(-4).toUpperCase(), pet, '', pet % 4)
    }
    return
  }
  check(author, 'Hãy mở lại điện thoại')
  switch (type) {
    case 'nameplate':
      check(frames.includes(input.frame) && titles.includes(input.title))
      check(input.title !== 'admin' || canWearAdmin)
      author.plate = { frame: input.frame, title: input.title }
      break
    case 'profile':
      check(
        words(input.name, 32) && validPet(input.pet) && [0, 1, 2, 3].includes(input.color),
        'Hãy nhập tên hồ sơ'
      )
      users[me] = {
        ...author,
        ...person(words(input.name, 32), input.pet, words(input.bio, 135), input.color),
      }
      break
    case 'post':
    case 'share': {
      const source = type === 'share' ? post?.original || post?.id : undefined
      if (type === 'share') check(source && posts.some((p) => p.id === source), 'Bài gốc đã được xóa')
      check(body || media || source, 'Hãy viết vài dòng hoặc chọn ảnh, video')
      posts.unshift({ id, by: me, body, original: source, media, at: now, likes: [], comments: [] })
      break
    }
    case 'like':
      check(post)
      if (input.liked && !post.likes.includes(me)) post.likes.push(me)
      if (!input.liked) post.likes = post.likes.filter((x) => x !== me)
      break
    case 'comment':
      check(post && body)
      post.comments.push({ by: me, at: now, body: body.slice(0, 600), id })
      break
    case 'uncomment':
      check(post?.comments.some((c) => c.id === input.comment && (c.by === me || post.by === me)))
      post.comments = post.comments.filter((c) => c.id !== input.comment)
      break
    case 'edit':
      check(post?.by === me && (body || post.media || post.original))
      post.body = body
      post.edited = now
      break
    case 'delete':
      check(post?.by === me)
      posts.splice(posts.indexOf(post), 1)
      break
    case 'invite':
      check(contact && !links[key])
      links[key] = locals.includes(to) ? 'friends' : me
      break
    case 'accept':
      check(contact && links[key] === to)
      links[key] = 'friends'
      break
    case 'unlink':
      check(contact)
      delete links[key]
      break
    default:
      throw Error('Lệnh lạ')
  }
}

function guide(to, body, media) {
  const m = body.toLowerCase()
  if (media) return 'Cảm ơn đã chia sẻ! Thử chụp thêm một tấm lúc hoàng hôn nhé 📷'
  if (/câu|cá|hồ/.test(m)) return 'Vào Túi đồ, chọn Cầm cần rồi đi sát bờ nhé. Khi phao chìm thì giật cần 🎣'
  if (/xe|lái/.test(m)) return 'Ra quảng trường, bấm Xe và chọn mẫu trong gara nhé 🛵'
  if (/chụp|máy|ảnh|selfie/.test(m))
    return 'Chọn Camera, bấm nút đảo ống kính để selfie. Bấm biểu tượng con mắt để xem tư thế cầm máy.'
  if (/chào|hi\b|hello/.test(m)) return 'Chào bạn 👋 Bạn muốn hỏi về câu cá, lái xe hay chụp ảnh?'
  return to === 'mai'
    ? 'Mình thích ngắm biển ở hải đăng. Bạn thử hỏi mình về chụp ảnh hay lái xe nhé!'
    : 'Đầm sen có nhiều loài cá đẹp lắm! Muốn biết cách câu cá không?'
}
export function letters(hub, me, input, now, id, media) {
  const { to } = input
  const body = words(input.body, textLimit)
  check(
    typeof to === 'string' && Object.hasOwn(hub.users, to) && hub.users[me] && (body || media),
    'Chưa chọn người nhận hoặc tin nhắn trống'
  )
  const auto = locals.includes(to)
  const rows = [{ id, by: me, to, body, media, at: now, read: auto || to === me }]
  if (auto)
    rows.push({ id: id + 'r', by: to, to: me, body: guide(to, body, media), at: now + 1, read: false })
  return rows
}
