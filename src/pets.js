// IDs are persisted in the party and wardrobe. Append new animals here.
// The face supports touch scenery only. Distances are relative to the skull.
const pet = (model, nick, mass, heft, radius, headMass, snout, earX, earY) => ({
  model,
  nick,
  mass,
  heft,
  radius,
  headMass,
  snout,
  earX,
  earY,
})
export const pets = [
  pet('Corgi', 'Bơ', 1.01, 1.02, 0.741, 2.06, 0.815, 0.75, 0.194),
  pet('Mochi', 'Mây', 0.916, 0.884, 0.73, 1.86, 0.636, 0.427, 0.932),
  pet('Panda', 'Mè', 1.124, 1.21, 0.765, 2.18, 0.677, 0.569, 0.589),
  pet('Chirp', 'Bắp', 0.971, 0.944, 0.724, 1.93, 0.854, 0, 0),
  pet('Calico', 'Mướp', 0.964, 0.96, 0.73, 1.92, 0.68, 0.5, 0.69),
  pet('Tiger', 'Vằn', 1.077, 1.11, 0.73, 2.14, 0.68, 0.53, 0.59),
  pet('Firefox', 'Quế', 1.014, 1.04, 0.73, 2.05, 0.68, 0.53, 0.62),
  pet('Koala', 'Khói', 1.03, 1.085, 0.73, 2.1, 0.724, 0.73, 0.52),
  pet('Fawn', 'Hạt Dẻ', 0.98, 0.98, 0.73, 1.96, 0.68, 0.61, 0.79),
  pet('Elephant', 'Đậu', 1.128, 1.19, 0.73, 2.19, 1.031, 0.963, 0.166),
  pet('Croc', 'Cốm', 1.061, 1.076, 0.739, 2.09, 1.147, 0.38, 0.488),
]
