import { icon, btn, esc, date } from './ui.js'
import { pair, locals } from './network.js'
import { pets } from '../pets.js'
import quay from './quay.jpg?inline'
import lake from './lake.jpg?inline'
const art = { lake, quay }
const action = (cmd, i, label, cl = '', title = label) =>
  `<button type="button" class="${cl}" data-bb="${cmd}" aria-label="${esc(title)}" title="${esc(title)}">${i ? icon(i) : ''}${label}</button>`
const symbol = (cmd, i, label) => action(cmd, i, '', 'bbSymbol', label)
const when = (at) => (at ? date(at) : 'Vịnh Bông')
const chatViews = ['chats', 'peopleChat', 'chat']
const accents = ['#1877ff', '#e06978', '#08957f', '#7950ea']
const rowText = (body) => `<p class="bbBody">${esc(body)}</p>`
export function community({ page, client, state, portrait, note, home, pick }) {
  let route,
    trail,
    active,
    busy = false,
    stamp,
    failed = false,
    reading = false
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
    `<span class="bbAvatar" style="--who:${accents[person(id)?.color ?? 0]}"><img src="${portrait(person(id)?.pet ?? 0)}" alt="">${state.online.includes(id) ? '<i></i>' : ''}</span>`
  const profile = (id) =>
    `<button type="button" data-bb="profile:${id}">${initials(id)}<span><b>${name(id)}</b><small>${esc(marker(id))}</small></span></button>`
  const postFor = (id) => data().hub.posts.find((p) => p.id === id)
  const friends = (id) => data().hub.links[pair(data().me, id)]
  const peer = (m) => (m.by === data().me ? m.to : m.by)
  const messages = (id) => data().mail.filter((m) => peer(m) === id)
  const count = (id) =>
    data().mail.filter((m) => m.to === data().me && !m.read && (!id || m.by === id)).length
  const picture = (m) =>
    m.kind === 'video'
      ? `<video data-file="${m.id}" playsinline controls preload="metadata"></video>`
      : `<img data-file="${m.id}" alt="Ảnh chia sẻ" loading="lazy">`
  const heading = (title, extra = '') =>
    `<div class="bbSocialTop">${symbol('back', 'ChevronLeft', 'Quay lại')}<h2>${title}</h2>${extra || btn('home', 'House', 'Về điện thoại')}</div>`
  const badge = (num) => (num ? `<sup>${num}</sup>` : '')
  function start(tab, file) {
    trail = []
    failed = false
    route = { tab, file, body: '' }
  }
  function go(tab, id, opt = {}, reset = false) {
    if (reset) trail = []
    else {
      route.scroll = page.querySelector('.bbScroll')?.scrollTop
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
  function post(p, embed = false) {
    if (!p) return '<p class="bbTip">Bài viết đã được gỡ.</p>'
    const { me } = data(),
      mine = me === p.by,
      liked = p.likes.includes(me)
    return `<article class="${embed ? 'bbEmbed' : 'bbPost'}">
      <div class="bbAuthor"><button data-bb="profile:${p.by}">${initials(p.by)}<span><b>${name(p.by)}</b><small>${npc(p.by) ? 'Tự động · ' : ''}${when(p.at)}${p.edited ? ' · Đã sửa' : ''} ${icon('Globe2')}</small></span></button>
      ${mine && !embed ? symbol('edit:' + p.id, 'Pencil', 'Sửa bài') + symbol('remove:' + p.id, 'Trash2', 'Xóa bài') : ''}</div>
      ${p.body ? rowText(p.body) : ''}
      ${p.media ? picture(p.media) : p.art ? `<img class="bbPhoto" src="${art[p.art]}" alt="Vịnh Bông">` : ''}
      ${p.original ? post(postFor(p.original), true) : ''}
      ${
        embed
          ? ''
          : `<div class="bbCounts"><span>${p.likes.length ? icon('ThumbsUp') + ' ' + p.likes.length : ''}</span><button data-bb="comments:${p.id}">${p.comments.length} bình luận</button></div>
      <nav class="bbReact">${action('like:' + p.id, 'ThumbsUp', 'Thích', liked ? 'sel' : '') + action('comments:' + p.id, 'MessageCircle', 'Bình luận') + action('share:' + p.id, 'Share2', 'Chia sẻ')}</nav>`
      }
    </article>`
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
      <b>Ảnh đại diện</b><div class="bbAnimal">${pets.map((pet, i) => `<button type="button" aria-label="${pet.nick}" aria-pressed="${route.pet === i}" data-bb="pet:${i}"><img src="${portrait(i)}" alt="${pet.nick}"></button>`).join('')}</div>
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
    const last = (id) => messages(id).at(-1)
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
  function chat(id) {
    const { me } = data(),
      all = messages(id)
    return `<section class="bbThread">${initials(id)}<h3>${name(id)}</h3><small>${id === me ? 'Chỉ mình bạn xem được' : npc(id) ? 'Nhân vật tự động · Hỏi về câu cá, xe hoặc chụp ảnh' : esc(marker(id))}</small></section>
    ${all
      .map((m, i) => {
        const mine = m.by === me,
          breakTime = !i || m.at - all[i - 1].at > 300000
        return (
          (breakTime ? `<p class="bbWhen">${when(m.at)}</p>` : '') +
          `<div class="bbLine ${mine ? 'mine' : ''}">
      ${!mine ? initials(id) : ''}<div>${m.media ? picture(m.media) : ''}${m.body ? rowText(m.body) : ''}</div></div>
      ${mine && i === all.length - 1 ? `<small class="bbReceipt">${icon('CheckCheck')} ${m.read ? 'Đã xem' : 'Đã gửi'}</small>` : ''}`
        )
      })
      .join('')}`
  }
  function entry(chat) {
    return `<form class="bbReply" data-form="${chat ? 'send' : 'comment'}">${chat ? preview() : ''}
      <div>${chat ? symbol('pick', 'Image', 'Gửi ảnh, video') : ''}
      <input type="text" autocomplete="off" name="body" placeholder="${chat ? 'Tin nhắn' : 'Viết bình luận…'}" maxlength="${chat ? 1200 : 600}" value="${esc(route.body)}">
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
  let observer
  function fillMedia() {
    observer?.disconnect()
    // Avoid downloading every attachment on a long feed at once.
    function load(el) {
      client
        .media(el.dataset.file)
        .then((url) => {
          if (el.isConnected) el.src = url
        })
        .catch(() => {
          if (el.isConnected) el.replaceWith('Tệp không còn khả dụng')
        })
    }
    const root = page.querySelector('.bbScroll')
    if (window.IntersectionObserver) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const e of entries)
            if (e.isIntersecting && e.target.isConnected) {
              observer.unobserve(e.target)
              load(e.target)
            }
        },
        { root, rootMargin: '320px' }
      )
    }
    for (const el of page.querySelectorAll('[data-file]')) {
      if (observer) observer.observe(el)
      else load(el)
    }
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
  function draw(keep = false) {
    active = true
    if (!data()) {
      page.innerHTML =
        heading('Vịnh Bông') +
        `<div class="bbTip">${failed ? 'Mất kết nối với Vịnh Bông.' : 'Đang kết nối…'}${failed ? action('retry', 'RefreshCw', 'Thử lại', 'bbSecondary') : ''}</div>`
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
    const pin = keep && prev && prev.scrollTop + prev.offsetHeight < prev.scrollHeight - 40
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
        body = chat(id)
        bottom = entry(true)
        break
      case 'remove':
        top = heading('Xóa bài viết')
        body = `<div class="bbEdit">${post(postFor(id), true)}<p>Xóa bài viết này và các bình luận?</p>${action('delete:' + id, 'Trash2', 'Xóa bài', 'bbDanger') + action('back', '', 'Hủy', 'bbSecondary')}</div>`
        break
    }
    page.innerHTML = `<div class="bbCommunity ${isChat ? 'bbChat' : ''}">${top}<div class="bbScroll ${['feed', 'profile'].includes(tab) ? 'bbPaper' : ''}">${body}</div>${bottom}</div>`
    fillMedia()
    search()
    const scroller = page.querySelector('.bbScroll')
    if ((tab === 'chat' && !pin) || (tab === 'comments' && !keep)) {
      const scroll = () => {
        scroller.scrollTop = scroller.scrollHeight
      }
      scroll()
      for (const el of scroller.querySelectorAll('[data-file]'))
        el.addEventListener(el.tagName === 'IMG' ? 'load' : 'loadedmetadata', scroll, { once: true })
    } else scroller.scrollTop = keep && prev ? prev.scrollTop : route.scroll || 0
    if (keep && cursor) {
      const input = page.querySelector('[name="' + cursor + '"]')
      if (input) {
        input.focus({ preventScroll: true })
        if (caret != null) input.setSelectionRange(caret, caret)
      }
    }
    stamp = signature()
    read()
  }
  function signature() {
    const { mail, hub } = data()
    return JSON.stringify([hub, mail.at(-1)?.id, mail.at(-1)?.read, count(), state.online])
  }
  function changed() {
    if (!active || busy || !data()) return
    if (!page.querySelector('.bbCommunity')) {
      draw()
      return
    }
    if (
      ['edit', 'custom', 'compose', 'share', 'remove'].includes(route.tab) ||
      [...page.querySelectorAll('video')].some((v) => !v.paused)
    )
      return
    if (stamp !== signature()) draw(true)
  }
  async function commit(b, file, done) {
    if (busy) return
    const current = route
    busy = true
    page.querySelector('.bbCommunity')?.setAttribute('aria-busy', 'true')
    try {
      await client.sync(b, file)
      if (active && route === current) done ? done() : draw(true)
    } catch (e) {
      if (active) note(e.message)
    } finally {
      busy = false
      page.querySelector('.bbCommunity')?.removeAttribute('aria-busy')
    }
  }
  page.addEventListener('input', (e) => {
    if (!active || !e.target.name) return
    route[e.target.name] = e.target.value
    if (e.target.name === 'search') search()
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
      const chat = type === 'send'
      commit({ type, ...(chat ? { to: id } : { target: id }), body }, file, () => {
        route.body = ''
        route.file = null
        draw(true)
        const scroll = page.querySelector('.bbScroll')
        scroll.scrollTop = scroll.scrollHeight
      })
    } else
      commit({ type: type === 'compose' ? 'post' : type, target: id, body }, file, () => {
        note(
          type === 'edit'
            ? 'Đã sửa bài viết'
            : type === 'share'
              ? 'Đã chia sẻ bài viết'
              : 'Đã đăng lên Bumbook'
        )
        go('feed', null, {}, true)
      })
  })
  page.addEventListener('click', (e) => {
    const cmd = e.target.closest('[data-bb]')?.dataset.bb
    if (!active || !cmd || busy) return
    const [key, id] = cmd.split(':')
    const attach = () => {
      const current = route
      pick((file) => (current.file = file))
    }
    switch (key) {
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
        commit({ type: key, target: id, liked: !postFor(id).likes.includes(data().me) })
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
        draw(true)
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
    draw,
    back,
    changed,
    leave() {
      active = false
      observer?.disconnect()
      client.freeMedia()
    },
  }
}
