// Wire IDs are append-only within each equipment slot. New entries need an
// explicit grant, even if their renderer has already shipped in a client.
export const slots = ['hat', 'shirt', 'scarf', 'glasses']
export const catalog = [
  {
    name: 'Mũ',
    icon: 'crown',
    items: ['Để trống', 'Lưỡi trai', 'Mũ rơm', 'Vương miện', 'Mũ len', 'Jet Jet'],
  },
  {
    name: 'Áo',
    icon: 'shirt',
    items: ['Để trống', 'Đồng phục', 'Áo lễ hội', 'Thủy thủ', 'Áo len', 'Jet Jet'],
  },
  { name: 'Khăn', icon: 'ribbon', items: ['Để trống', 'Hoa anh đào', 'Khăn sọc', 'Nơ bướm', 'Khăn chuông'] },
  { name: 'Kính', icon: 'glasses', items: ['Để trống', 'Gọng tròn', 'Kính mát', 'Mắt mèo', 'Phi công'] },
]
export const swatches = [
  '#ed3847',
  '#166ddd',
  '#049b83',
  '#ff75a2',
  '#7950cc',
  '#fbaf13',
  '#223147',
  '#ffedcf',
]
export const emptySet = () => ({ wear: [0, 0, 0, 0], colors: [1, 0, 2, 6] })

export const itemId = (i, n) => (n === 0 ? null : slots[i] + ':' + n)
export const freeItems = [
  ...[5, 5, 4, 4].flatMap((count, i) => Array.from({ length: count }, (_, n) => itemId(i, n + 1))),
  ...Array.from({ length: 8 }, (_, i) => 'dye:' + i),
]
export function edits(before, after) {
  const changes = []
  after.forEach((set, pet) => {
    const old = before[pet] ?? emptySet()
    slots.forEach((slot, i) => {
      if (set.wear[i] !== old.wear[i] || set.colors[i] !== old.colors[i])
        changes.push({ pet, slot, item: itemId(i, set.wear[i]), color: set.colors[i] })
    })
  })
  return changes
}
