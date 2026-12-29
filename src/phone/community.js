import { icon, btn, esc, date } from './ui.js'
import { pair, locals } from './network.js'
import { pets } from '../pets.js'
import { previews } from './previews.js'
const action = (cmd, i, label, cl = '', title = label) =>
  `<button type="button" class="${cl}" data-bb="${cmd}" aria-label="${esc(title)}" title="${esc(title)}">${i ? icon(i) : ''}${label}</button>`
const symbol = (cmd, i, label) => action(cmd, i, '', 'bbSymbol', label)
const when = (at) => (at ? date(at) : 'Vịnh Bông')
const chatViews = ['chats', 'peopleChat', 'chat']
const accents = ['#1877ff', '#e06978', '#08957f', '#7950ea']
const rowText = (body) => `<p class="bbBody">${esc(body)}</p>`
export function community({ page, client, state, portrait, viewer, note, home, pick }) {
  let route,
    trail,
    draft,
    active,
    shown,
    stamp,
    failed = false,
    reading = false
  const tiles = previews(page, client, viewer, portrait)
  const { picture } = tiles
  const likes = new Map()
  const data = () => client.data
  const person = (id) => data().hub.users[id]
  const name = (id) => esc(person(id)?.name ?? 'Cư dân')
  const npc = (id) => locals.includes(id)
  const marker = (id) =>
    npc(id)
      ? 'Nhân vật tự động'
      : state.online.includes(id)
        ? 'Đang ở Vịnh Bông'
        : person(id)?.bio || 'Cư dân Vịnh Bông'
  const initials = (id) =>
    `<span class="bbAvatar" style="--who:${accents[person(id)?.color ?? 0]}"><img data-face="${person(id)?.pet ?? 0}" alt="">${state.online.includes(id) ? '<i></i>' : ''}</span>`
  const profile = (id) =>
    `<button type="button" data-bb="profile:${id}">${initials(id)}<span><b>${name(id)}</b><small>${esc(marker(id))}</small></span></button>`
  const postFor = (id) => data().hub.posts.find((p) => p.id === id)
  const friends = (id) => data().hub.links[pair(data().me, id)]
  const peer = (m) => (m.by === data().me ? m.to : m.by)
  const messages = (id) => data().mail.filter((m) => peer(m) === id)
  const count = (id) =>
    data().mail.filter((m) => m.to === data().me && m.by !== data().me && !m.read && (!id || m.by === id))
      .length
  const heading = (title, extra = '') =>
    `<div class="bbSocialTop">${symbol('back', 'ChevronLeft', 'Quay lại')}<h2>${title}</h2>${extra || btn('home', 'House', 'Về điện thoại')}</div>`
  const badge = (num) => (num ? `<sup>${num}</sup>` : '')
  function suspendPicker() {
    draft = { app: chatViews.includes(route.tab) ? 'chats' : 'feed', owner: data().me, route, trail }
  }
  function start(tab, file) {
    if (draft?.app === tab && draft.owner === data()?.me && !file) {
      route = draft.route
      trail = draft.trail
      draft = null
      return
    }
    trail = []
    failed = false
    route = { tab, file, body: '' }
  }
  function go(tab, id, opt = {}, reset = false) {
    if (reset) trail = []
    else {
      remember()
      trail.push(route)
    }
    route = { tab, id, body: '', ...opt }
    draw()
  }
  function back() {
    if (!trail.length) return home()
    route = trail.pop()
    draw()
  }
  function drawFeedTop(tab) {
    const { hub, me } = data()
    const requests = Object.keys(hub.users).filter((id) => friends(id) === id).length
    return `<div class="bbSocialTop"><button data-bb="feed" class="bbBrand">bumbook</button>
      ${symbol('people', 'Search', 'Tìm cư dân')}<div>${symbol('chats', 'MessageCircle', 'BumChat')}${badge(count())}</div>${btn('home', 'X', 'Về điện thoại')}</div>
      <nav class="bbTabs">${[
        ['feed', 'House', 'Bảng tin'],
        ['people', 'UsersRound', 'Bạn bè'],
        ['alerts', 'Bell', 'Thông báo'],
        ['profile:' + me, 'CircleUserRound', 'Cá nhân'],
      ]
        .map(
          ([key, i, title]) =>
            `<button data-bb="${key}" class="${key.split(':')[0] === tab ? 'sel' : ''}">${icon(i)}${title}${key === 'people' ? badge(requests) : ''}</button>`
        )
        .join('')}</nav>`
  }
  function retryActions(id, label) {
    return action('resend:' + id, 'RefreshCw', label) + action('discard:' + id, 'X', 'Bỏ')
  }
  function post(p, embed = false) {
    if (!p) return '<p class="bbTip">Bài viết đã được gỡ.</p>'
    const { me } = data(),
      mine = me === p.by,
      { liked, total } = reaction(p)
    return `<article class="${embed ? 'bbEmbed' : 'bbPost'}" ${embed ? '' : 'data-row="' + p.id + '"'}>
      <div class="bbAuthor"><button data-bb="profile:${p.by}">${initials(p.by)}<span><b>${name(p.by)}</b><small>${npc(p.by) ? 'Tự động · ' : ''}${when(p.at)}${p.edited ? ' · Đã sửa' : ''} ${icon('Globe2')}</small></span></button>
      ${mine && !embed && !p.failed ? symbol('edit:' + p.id, 'Pencil', 'Sửa bài') + symbol('remove:' + p.id, 'Trash2', 'Xóa bài') : ''}</div>
      ${p.body ? rowText(p.body) : ''}
      ${p.media || p.art ? picture(p.media || p.art) : ''}
      ${p.original ? post(postFor(p.original), true) : ''}
      ${
        embed
          ? ''
          : p.failed
            ? `<div role="alert" class="bbReceipt failed bbPostError">Chưa đăng được bài. ${retryActions(p.id, 'Đăng lại')}</div>`
            : `<div class="bbCounts"><span>${likeCount(total)}</span><button data-bb="comments:${p.id}">${p.comments.length} bình luận</button></div>
      <nav class="bbReact">${action('like:' + p.id, 'ThumbsUp', 'Thích', liked ? 'sel' : '') + action('comments:' + p.id, 'MessageCircle', 'Bình luận') + action('share:' + p.id, 'Share2', 'Chia sẻ')}</nav>`
      }
    </article>`
  }
  function reaction(post) {
    const prior = post.likes.includes(data().me)
    const liked = likes.get(post.id)?.wanted ?? prior
    return { liked, total: post.likes.length + Number(liked) - Number(prior) }
  }
  const likeCount = (n) => (n ? icon('ThumbsUp') + ' ' + n : '')
  function paintLikes(id, post = postFor(id), button = page.querySelector(`[data-bb="like:${id}"]`)) {
    if (!button || !post) return
    const { liked, total } = reaction(post)
    button.classList.toggle('sel', liked)
    button.setAttribute('aria-pressed', liked)
    const count = button.closest('.bbPost').querySelector('.bbCounts span')
    if (count.textContent.trim() !== String(total || '')) count.innerHTML = likeCount(total)
  }
  async function toggleLike(id) {
    const post = postFor(id)
    if (!post) return
    const pending = likes.get(id)
    const next = pending || { wanted: post.likes.includes(data().me) }
    next.wanted = !next.wanted
    likes.set(id, next)
    paintLikes(id)
    if (pending) return
    try {
      // A rapid second tap changes the desired state, even in flight.
      while (postFor(id) && postFor(id).likes.includes(data().me) !== next.wanted) {
        await client.sync({ type: 'like', target: id, liked: next.wanted })
      }
    } catch {
      if (active) note('Chưa lưu được lượt thích. Hãy thử lại.')
    } finally {
      likes.delete(id)
      paintLikes(id)
    }
  }
  function feed() {
    return `<div class="bbCreate"><button data-bb="profile:${data().me}">${initials(data().me)}</button><button data-bb="compose">Bạn đang nghĩ gì?</button>${symbol('album', 'Image', 'Đăng ảnh hoặc video')}</div>${data()
      .hub.posts.map((p) => post(p))
      .join('')}`
  }
  function bio(id) {
    const { me, hub } = data(),
      u = person(id),
      own = id === me
    const friendsList = Object.keys(hub.users).filter((other) => hub.links[pair(id, other)] === 'friends')
    const link = friends(id)
    const posts = hub.posts.filter((p) => p.by === id)
    return `<section class="bbProfile" style="--who:${accents[u.color]}">
      <div class="bbCover"></div>${initials(id)}<h2>${name(id)}</h2><small>${friendsList.length} bạn bè · ${posts.length} bài viết${npc(id) ? ' · Nhân vật tự động' : ''}</small>
      ${u.bio ? rowText(u.bio) : ''}
      <div>${
        own
          ? action('custom', 'Pencil', 'Sửa hồ sơ', 'bbPrimary') +
            action('compose', 'Plus', 'Đăng bài', 'bbSecondary')
          : action(
              link === id ? 'accept:' + id : link ? 'unlink:' + id : 'invite:' + id,
              link === 'friends' ? 'UserCheck' : 'UserPlus',
              link === 'friends'
                ? 'Hủy kết bạn'
                : link === id
                  ? 'Chấp nhận'
                  : link
                    ? 'Hủy lời mời'
                    : 'Kết bạn',
              'bbSecondary'
            ) + action('chat:' + id, 'Send', 'Nhắn tin', 'bbPrimary')
      }</div>
      ${friendsList.length ? `<div class="bbFriends">${friendsList.map((i) => `<button data-bb="profile:${i}">${initials(i)}</button>`).join('')}</div>` : ''}
    </section>${posts.map((p) => post(p)).join('') || '<p class="bbTip">Chưa có bài viết.</p>'}`
  }
  function custom() {
    const u = person(data().me)
    route.pet ??= u.pet
    route.color ??= u.color
    return `<form data-form="custom" class="bbEdit"><label>Tên hiển thị<input name="name" maxlength="32" required value="${esc(route.name ?? u.name)}"></label>
      <label>Giới thiệu<textarea name="bio" maxlength="135" rows="2">${esc(route.bio ?? u.bio)}</textarea></label>
      <b>Ảnh đại diện</b><div class="bbAnimal">${pets.map((pet, i) => `<button type="button" aria-label="${pet.nick}" aria-pressed="${route.pet === i}" data-bb="pet:${i}"><img data-face="${i}" alt="${pet.nick}"></button>`).join('')}</div>
      <b>Màu ảnh bìa</b><div class="bbColors">${accents.map((color, i) => `<button type="button" aria-label="Màu ${i + 1}" style="background:${color}" data-bb="color:${i}">${i === route.color ? icon('Check') : ''}</button>`).join('')}</div>
      <button class="bbPrimary">Lưu thay đổi</button></form>`
  }
  const preview = () =>
    route.file
      ? `<div class="bbAttached"><img src="${route.file.thumb}" alt="Đính kèm">${route.file.kind === 'video' ? icon('Play') : ''}${symbol('detach', 'X', 'Bỏ tệp')}</div>`
      : ''
  function compose() {
    const { tab, id } = route
    const edit = tab === 'edit',
      share = tab === 'share'
    return `<form class="bbEdit" data-form="${tab}"><div class="bbAuthor">${profile(data().me)}</div>
      <textarea rows="4" maxlength="1200" name="body" placeholder="Bạn đang nghĩ gì?">${esc(route.body)}</textarea>
      ${share ? post(postFor(id), true) : edit ? '' : preview() + action('pick', 'Image', 'Ảnh hoặc video', 'bbSecondary')}
      <small>${icon('Globe2')} Mọi người trong Bump Bay có thể xem bài này.</small>
      <button class="bbPrimary">${share ? 'Chia sẻ ngay' : edit ? 'Lưu bài viết' : 'Đăng bài'}</button>
      </form>`
  }
  function comments(p) {
    if (!p) return post()
    return `${post(p, true)}${
      p.comments
        .map(
          (
            m
          ) => `<div class="bbComment"><button data-bb="profile:${m.by}">${initials(m.by)}</button><div><b>${name(m.by)}</b>${rowText(m.body)}</div>
    ${m.id && [m.by, p.by].includes(data().me) ? symbol('uncomment:' + m.id, 'Trash2', 'Xóa bình luận') : ''}</div>`
        )
        .join('') || '<p class="bbTip">Hãy là người đầu tiên bình luận.</p>'
    }`
  }
  function notices() {
    const { me, hub } = data()
    let rows = []
    for (const p of hub.posts) {
      if (p.by === me) {
        for (const c of p.comments)
          if (c.by !== me) rows.push([c.by, 'đã bình luận · ' + esc(c.body.slice(0, 72)), p.id])
        for (const id of p.likes) if (id !== me) rows.push([id, 'đã thích bài viết của bạn.', p.id])
      }
      if (p.by !== me && postFor(p.original)?.by === me)
        rows.push([p.by, 'đã chia sẻ bài viết của bạn.', p.id])
    }
    for (const id of Object.keys(hub.users))
      if (friends(id) === id) rows.unshift([id, 'đã gửi lời mời kết bạn.'])
    return (
      rows
        .map(
          ([id, text, pid]) =>
            `<button class="bbAlert" data-bb="${pid ? 'comments:' + pid : 'profile:' + id}">${initials(id)}<span><b>${name(id)}</b> ${text}</span></button>`
        )
        .join('') || '<p class="bbTip">Bạn chưa có thông báo mới.</p>'
    )
  }

  function people(tab) {
    const { me, hub } = data()
    const chats = tab !== 'people'
    const ids = Object.keys(hub.users).filter((id) => id !== me || chats)
    const latest = new Map()
    if (tab === 'chats') for (const m of data().mail) latest.set(peer(m), m)
    const last = (id) => latest.get(id)
    ids.sort(
      (a, b) =>
        (tab === 'chats'
          ? (last(b)?.at || 0) - (last(a)?.at || 0)
          : Number(friends(b) === b) - Number(friends(a) === a)) || Number(a === me) - Number(b === me)
    )
    const list = ids
      .map((id) => {
        const m = tab === 'chats' ? last(id) : null
        const link = friends(id)
        const sub = m
          ? (m.by === me ? 'Bạn · ' : '') + (m.body || (m.media?.kind === 'video' ? 'Video' : 'Ảnh'))
          : marker(id)
        const command = chats ? 'chat:' : 'profile:'
        return `<div class="bbContact" data-person="${esc(person(id).name.toLowerCase())}">
        <button data-bb="${command + id}">${initials(id)}<span><b>${id === me ? 'Tin nhắn cho mình' : name(id)}</b><small>${esc(id === me && !m ? 'Lưu riêng ảnh và ghi chú' : sub)}</small></span></button>
        ${
          chats
            ? badge(count(id)) +
              (m
                ? `<small>${new Date(m.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</small>`
                : icon('ChevronRight'))
            : link === id
              ? action('accept:' + id, 'Check', 'Đồng ý', 'bbPrimary')
              : link === 'friends'
                ? symbol('chat:' + id, 'MessageCircle', 'Nhắn tin')
                : link
                  ? symbol('unlink:' + id, 'X', 'Hủy lời mời')
                  : symbol('invite:' + id, 'UserPlus', 'Kết bạn')
        }
        </div>`
      })
      .join('')
    return `<label class="bbSearch">${icon('Search')}<input type="search" placeholder="Tìm kiếm" name="search" value="${esc(route.search)}"></label>
    <div class="bbDirectory">${tab === 'peopleChat' && route.file ? preview() : ''}${list}<p class="bbTip" hidden>Không tìm thấy người phù hợp.</p></div>`
  }
  function threadInfo(id) {
    return `<section class="bbThread">${initials(id)}<h3>${name(id)}</h3><small>${id === data().me ? 'Chỉ mình bạn xem được' : npc(id) ? 'Nhân vật tự động · Hỏi về câu cá, xe hoặc chụp ảnh' : esc(marker(id))}</small></section>`
  }
  function message(m, previous, last, old) {
    const mine = m.by === data().me
    const breakTime = !previous || m.at - previous.at > 300000
    const version = [breakTime, !!m.failed, mine && last, !!m.read, person(m.by)?.pet].join('-')
    // Messages are immutable. Only receipt state and group boundaries change.
    if (old?.dataset.version === version) {
      if (m.media) tiles.register(m.media)
      return old
    }
    let receipt = ''
    if (m.failed) receipt = 'Chưa gửi được. ' + retryActions(m.id, 'Gửi lại')
    else if (mine && last)
      receipt = icon('CheckCheck') + (m.read && m.to !== data().me ? ' Đã xem' : ' Đã gửi')
    return `<div class="bbMessage" data-row="${m.id}" data-version="${version}">
        ${breakTime ? `<p class="bbWhen">${when(m.at)}</p>` : ''}
        <div class="bbLine ${mine ? 'mine' : ''}">${!mine ? initials(m.by) : ''}
          <div>${m.media ? picture(m.media) : ''}${m.body ? rowText(m.body) : ''}</div>
        </div>
        ${receipt ? `<small class="bbReceipt ${m.failed ? 'failed' : ''}">${receipt}</small>` : ''}
      </div>`
  }
  function chat(id) {
    const all = messages(id)
    return threadInfo(id) + all.map((m, i) => message(m, all[i - 1], i === all.length - 1)).join('')
  }
  function send() {
    const { id: to, body, file } = route
    const m = client.submit({ type: 'send', to, body }, file)
    route.file = null
    route.body = ''
    const form = page.querySelector('.bbReply')
    form.querySelector('input').value = ''
    form.querySelector('input').placeholder = 'Tin nhắn'
    form.querySelector('.bbAttached')?.remove()
    form.querySelector('.bbSmile').hidden = true
    // Keep the keyboard and decoded tiles in place, even in a long chat.
    const scroller = page.querySelector('.bbScroll')
    const last = scroller.lastElementChild
    const prior = data().mail.findLast((row) => row.id === last.dataset.row)
    if (prior && !prior.failed) {
      last.querySelector('.bbReceipt')?.remove()
      delete last.dataset.version
    }
    scroller.insertAdjacentHTML('beforeend', message(m, prior, true))
    if (m.media) tiles.load(scroller.lastElementChild.querySelector('[data-file]'))
    scroller.scrollTop = scroller.scrollHeight
    stamp = signature()
  }
  function entry(chat) {
    return `<form class="bbReply" data-form="${chat ? 'send' : 'comment'}">${chat ? preview() : ''}
      <div>${chat ? symbol('pick', 'Image', 'Gửi ảnh, video') : ''}
      <input type="text" autocomplete="off" name="body" placeholder="${chat ? (route.file ? 'Thêm chú thích…' : 'Tin nhắn') : 'Viết bình luận…'}" maxlength="${chat ? 1200 : 600}" value="${esc(route.body)}">
      ${chat ? symbol('smile', 'Smile', 'Cảm xúc') : ''}<button aria-label="Gửi">${icon('Send')}</button></div>
      <div class="bbSmile" hidden>${['👋', '❤️', '😂', '🥰', '😮', '👍', '🎉', '🐟'].map((e) => action('emoji:' + e, '', e)).join('')}</div>
    </form>`
  }
  function search() {
    let matched = false
    for (const item of page.querySelectorAll('[data-person]')) {
      item.hidden = !item.dataset.person.includes(route.search?.trim().toLowerCase() || '')
      matched ||= !item.hidden
    }
    const empty = page.querySelector('.bbDirectory .bbTip')
    if (empty) empty.hidden = matched
  }
  // Remember a visible row, not just the number of pixels from the top.
  // A newer post can arrive while the user is reading an older one.
  function remember() {
    const scroller = page.querySelector('.bbScroll')
    if (!scroller || shown !== route) return
    route.scroll = scroller.scrollTop
    route.bottom = scroller.scrollHeight - scroller.clientHeight - route.scroll < 40
    route.anchor = null
    if (!route.scroll) return
    const top = scroller.getBoundingClientRect().top
    for (const el of scroller.querySelectorAll('[data-row]')) {
      const box = el.getBoundingClientRect()
      if (box.bottom > top) {
        route.anchor = { id: el.dataset.row, offset: box.top - top }
        break
      }
    }
  }
  function restore(scroller, end) {
    if (end) scroller.scrollTop = scroller.scrollHeight
    else {
      const row = route.anchor && scroller.querySelector(`[data-row="${route.anchor.id}"]`)
      scroller.scrollTop = row
        ? scroller.scrollTop +
          row.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top -
          route.anchor.offset
        : route.scroll || 0
    }
  }
  function refreshChat(scroller) {
    const all = messages(route.id)
    const rows = new Map([...scroller.querySelectorAll('.bbMessage')].map((el) => [el.dataset.row, el]))
    let at = scroller.querySelector('.bbThread')
    if (
      at.querySelector('h3').textContent !== person(route.id)?.name ||
      +at.querySelector('img').dataset.face !== person(route.id)?.pet
    ) {
      at.outerHTML = threadInfo(route.id)
      at = scroller.firstElementChild
      page.querySelector('.bbMini').innerHTML = initials(route.id) + '<b>' + name(route.id) + '</b>'
    }
    for (const [i, m] of all.entries()) {
      const row = message(m, all[i - 1], i === all.length - 1, rows.get(m.id))
      if (typeof row === 'string') at.insertAdjacentHTML('afterend', row)
      else {
        rows.delete(m.id)
        if (at.nextElementSibling !== row) at.after(row)
      }
      at = at.nextElementSibling
    }
    for (const old of rows.values()) old.remove()
  }
  function read() {
    const to = route.id
    if (reading || route.tab !== 'chat' || !count(to)) return
    reading = true
    client
      .sync({ type: 'read', to })
      .catch(() => {})
      .finally(() => (reading = false))
  }
  function draw(keep = false, end = false) {
    active = true
    if (!data()) {
      page.innerHTML =
        heading(chatViews.includes(route.tab) ? 'BumChat' : 'Bumbook') +
        (failed
          ? '<div class="bbTip">Mất kết nối với Vịnh Bông.' +
            action('retry', 'RefreshCw', 'Thử lại', 'bbSecondary') +
            '</div>'
          : '<div class="bbTip" role="status"></div>')
      const status = page.querySelector('[role=status]')
      if (status)
        setTimeout(() => {
          if (status.isConnected) status.textContent = 'Đang kết nối…'
        }, 1500)
      if (!failed)
        client.sync().catch(() => {
          if (active && !data()) {
            failed = true
            draw()
          }
        })
      return
    }
    const { me } = data(),
      { tab, id } = route
    const prev = page.querySelector('.bbScroll')
    if (keep) remember()
    tiles.reset()
    const patch = keep && prev && shown === route && tab === 'chat'
    const cursor = document.activeElement?.name
    const caret = document.activeElement?.selectionStart
    const isChat = chatViews.includes(tab)
    let top = '',
      body = '',
      bottom = ''
    if (['feed', 'people', 'alerts'].includes(tab) || (tab === 'profile' && id === me)) top = drawFeedTop(tab)
    switch (tab) {
      case 'feed':
        body = feed()
        break
      case 'profile':
        top ||= heading('Trang cá nhân')
        body = bio(id)
        break
      case 'people':
        body = people(tab)
        break
      case 'alerts':
        body = notices()
        break
      case 'custom':
        top = heading('Sửa hồ sơ')
        body = custom()
        break
      case 'compose':
      case 'edit':
      case 'share':
        top = heading(tab === 'compose' ? 'Tạo bài viết' : tab === 'share' ? 'Chia sẻ bài viết' : 'Chỉnh sửa')
        body = compose()
        break
      case 'comments':
        top = heading('Bình luận')
        body = comments(postFor(id))
        bottom = entry(false)
        break
      case 'chats':
        top = `<div class="bbSocialTop"><h2 class="bbChatBrand">BumChat</h2>${symbol('peopleChat', 'Pencil', 'Tin nhắn mới')}${btn('home', 'X', 'Về điện thoại')}</div>`
        body = people(tab)
        break
      case 'peopleChat':
        top = heading('Gửi đến')
        body = people(tab)
        break
      case 'chat':
        top = `<div class="bbSocialTop">${symbol('back', 'ChevronLeft', 'Trở lại')}<button class="bbMini" data-bb="profile:${id}">${initials(id)}<b>${name(id)}</b></button>${btn('home', 'House', 'Về điện thoại')}</div>`
        if (!patch) body = chat(id)
        bottom = entry(true)
        break
      case 'remove':
        top = heading('Xóa bài viết')
        body = `<div class="bbEdit">${post(postFor(id), true)}<p>Xóa bài viết này và các bình luận?</p>${action('delete:' + id, 'Trash2', 'Xóa bài', 'bbDanger') + action('back', '', 'Hủy', 'bbSecondary')}</div>`
        break
    }
    if (patch) refreshChat(prev)
    else {
      page.innerHTML = `<div class="bbCommunity ${isChat ? 'bbChat' : ''}">${top}<div class="bbScroll ${['feed', 'profile'].includes(tab) ? 'bbPaper' : ''}">${body}</div>${bottom}</div>`
      if (keep && cursor) {
        const input = page.querySelector('[name="' + cursor + '"]')
        if (input) {
          input.focus({ preventScroll: true })
          if (caret != null) input.setSelectionRange(caret, caret)
        }
      }
    }
    shown = route
    search()
    const scroller = page.querySelector('.bbScroll')
    restore(scroller, end || (tab === 'chat' && route.bottom !== false) || (tab === 'comments' && !keep))
    tiles.fill(scroller)
    stamp = signature()
    read()
  }
  function signature() {
    const { hub, mail } = data()
    if (route.tab === 'chat') {
      const thread = messages(route.id)
      return JSON.stringify([
        person(route.id),
        thread.length,
        thread.at(-1)?.id,
        thread.at(-1)?.read,
        thread.map((m) => [m.id, !!m.failed]),
      ])
    }
    if (['feed', 'profile'].includes(route.tab)) {
      return JSON.stringify([hub.users, hub.links, hub.posts.map(({ likes, ...post }) => post), count()])
    }
    return JSON.stringify([hub, mail.at(-1)?.id, mail.at(-1)?.read, count(), state.online])
  }
  function changed() {
    if (!active || !data()) return
    if (!page.querySelector('.bbCommunity')) return draw()
    if (['edit', 'custom', 'compose', 'share', 'remove'].includes(route.tab)) return
    if (stamp !== signature()) draw(true)
    else {
      if (['feed', 'profile'].includes(route.tab)) {
        const posts = new Map(data().hub.posts.map((p) => [p.id, p]))
        for (const button of page.querySelectorAll('[data-bb^="like:"]')) {
          const id = button.dataset.bb.slice(5)
          paintLikes(id, posts.get(id), button)
        }
      }
      read()
    }
  }
  async function commit(b, file, done) {
    const current = route
    if (current.busy) return
    current.busy = true
    const form = page.querySelector('.bbCommunity')
    form?.setAttribute('aria-busy', 'true')
    try {
      await client.sync(b, file)
      if (active && route === current && done) done()
    } catch (e) {
      if (active) note(e.message)
    } finally {
      current.busy = false
      form?.removeAttribute('aria-busy')
    }
  }
  page.addEventListener('input', (e) => {
    if (!active || !e.target.name) return
    route[e.target.name] = e.target.value
    if (e.target.name === 'search') search()
  })
  page.addEventListener('pointerdown', (e) => {
    if (
      e.target.closest('.bbReply [aria-label="Gửi"]') &&
      document.activeElement === page.querySelector('.bbReply input')
    )
      e.preventDefault()
  })
  page.addEventListener('submit', (e) => {
    if (!active || !e.target.dataset.form) return
    e.preventDefault()
    const type = e.target.dataset.form,
      { id, body, file } = route
    if (type === 'custom') {
      const u = person(data().me)
      commit(
        {
          type: 'profile',
          pet: route.pet,
          color: route.color,
          name: route.name ?? u.name,
          bio: route.bio ?? u.bio,
        },
        null,
        back
      )
    } else if (type === 'comment' || type === 'send') {
      if (!body.trim() && !file) return
      if (type === 'send') {
        try {
          send()
        } catch (e) {
          note(e.message)
        }
        return
      }
      commit({ type, target: id, body }, null, () => {
        if (route.body === body) route.body = ''
        draw(true, true)
      })
    } else if (type === 'compose' || type === 'share') {
      try {
        client.submit({ type: type === 'compose' ? 'post' : 'share', target: id, body }, file)
      } catch (e) {
        note(e.message)
        return
      }
      go('feed', null, {}, true)
      note(type === 'share' ? 'Đã chia sẻ bài viết' : 'Đã đăng lên Bumbook')
    } else if (type === 'edit') {
      commit({ type, target: id, body }, null, () => {
        note('Đã sửa bài viết')
        go('feed', null, {}, true)
      })
    }
  })
  page.addEventListener('click', (e) => {
    const cmd = e.target.closest('[data-bb]')?.dataset.bb
    if (!active || !cmd) return
    const [key, id] = cmd.split(':')
    const attach = () => {
      const current = route
      pick((file) => (current.file = file))
    }
    switch (key) {
      case 'view':
        tiles.open(id, route.tab === 'chat' ? person(route.id).name : 'Bumbook')
        break
      case 'resend':
        client.retry(id)
        break
      case 'discard':
        client.discard(id)
        break
      case 'retry':
        failed = false
        draw()
        break
      case 'back':
        back()
        break
      case 'feed':
      case 'chats':
      case 'people':
      case 'alerts':
        go(key, id, {}, true)
        break
      case 'profile':
        go(key, id, {}, id === data().me && route.tab !== 'chat')
        break
      case 'chat':
        go(key, id, { file: route.file })
        break
      case 'custom':
      case 'compose':
      case 'remove':
      case 'share':
      case 'peopleChat':
        go(key, id)
        break
      case 'comments':
        if (route.tab !== 'comments') go(key, id)
        break
      case 'edit':
        go(key, id, { body: postFor(id).body })
        break
      case 'delete':
        commit({ type: key, target: id }, null, back)
        break
      case 'invite':
      case 'accept':
      case 'unlink':
        commit({ type: key, to: id }, null, () => {
          draw(true)
          note(
            key === 'unlink' ? 'Đã hủy kết nối' : friends(id) === 'friends' ? 'Đã kết bạn' : 'Đã gửi lời mời'
          )
        })
        break
      case 'like':
        toggleLike(id)
        break
      case 'uncomment':
        commit({ type: key, target: route.id, comment: id })
        break
      case 'album':
        go('compose')
        attach()
        break
      case 'pick':
        attach()
        break
      case 'detach':
        route.file = null
        if (route.tab === 'chat') {
          page.querySelector('.bbAttached')?.remove()
          page.querySelector('.bbReply input').placeholder = 'Tin nhắn'
        } else draw(true)
        break
      case 'pet':
      case 'color':
        route[key] = +id
        draw(true)
        break
      case 'smile': {
        const row = page.querySelector('.bbSmile')
        row.hidden = !row.hidden
        break
      }
      case 'emoji': {
        const input = page.querySelector('.bbReply input')
        input.value = route.body = (route.body + id).slice(0, 1200)
        input.focus()
        break
      }
    }
  })
  return {
    start,
    suspendPicker,
    draw,
    back,
    changed,
    leave() {
      if (active) remember()
      active = false
      tiles.reset()
    },
  }
}
