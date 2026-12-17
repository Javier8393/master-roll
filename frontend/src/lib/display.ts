/** Display helpers shared by several components. */

export function hpBarTone(current: number, max: number) {
  const ratio = max ? current / max : 0
  return ratio > 0.5 ? 'bg-moss-500' : ratio > 0.2 ? 'bg-gold-500' : 'bg-ember-500'
}

export const DIFFICULTY: Record<string, { label: string; tone: 'moss' | 'gold' | 'ember' | 'arcane' }> = {
  easy: { label: 'Fácil', tone: 'moss' },
  normal: { label: 'Normal', tone: 'arcane' },
  hard: { label: 'Difícil', tone: 'gold' },
  deadly: { label: 'Mortal', tone: 'ember' },
}
