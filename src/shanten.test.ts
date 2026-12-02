import { describe, expect, it } from 'vitest'
import { calcShanten, discardHints } from './shanten.ts'

// 'm123 z55' のような表記を牌番号の配列にする。
// m: 萬子, s: 索子, p: 筒子, z: 字牌 (1-7 が 東南西北中發白)
const OFFSET: Record<string, number> = { z: -1, m: 6, s: 15, p: 24 }
const hand = (text: string) =>
  text.split(' ').flatMap((part) => [...part.slice(1)].map((n) => OFFSET[part[0]] + Number(n)))

describe('calcShanten', () => {
  it('和了形は -1', () => {
    expect(calcShanten(hand('m123 m456 s789 p234 p99'))).toBe(-1)
  })

  it('聴牌は 0', () => {
    expect(calcShanten(hand('m123 m456 s789 p23 p99'))).toBe(0)
  })

  it('3 面子 + 塔子で雀頭がなければ 1 向聴', () => {
    expect(calcShanten(hand('m123 m456 s789 p23 z12'))).toBe(1)
  })

  it('3 面子 + 雀頭で塔子がなければ 1 向聴', () => {
    expect(calcShanten(hand('m123 m456 s789 p2 p99 z1'))).toBe(1)
  })

  it('3 面子だけなら 2 向聴', () => {
    expect(calcShanten(hand('m123 m456 s789 p2 p5 z12'))).toBe(2)
  })

  it('塔子は面子と合わせて 4 組までしか数えない', () => {
    expect(calcShanten(hand('m12 m45 m78 s12 s45 z123'))).toBe(4)
  })

  it('七対子の聴牌は 0', () => {
    expect(calcShanten(hand('m1133 s2255 p4477 z1'))).toBe(0)
  })

  it('国士無双の十三面待ちは 0', () => {
    expect(calcShanten(hand('m19 s19 p19 z1234567'))).toBe(0)
  })

  it('バラバラの手牌は七対子と国士無双の 6 向聴が最小になる', () => {
    expect(calcShanten(hand('m147 s147 p147 z1234'))).toBe(6)
  })

  it('14 枚の手牌も数えられる', () => {
    expect(calcShanten(hand('m123 m456 s789 p23 p99 z1'))).toBe(0)
  })

  it('暗槓 1 組につき 3 枚少ない手牌は、暗槓を完成した面子として数える', () => {
    expect(calcShanten(hand('m123 m456 s789 p99'))).toBe(-1)
    expect(calcShanten(hand('m123 m456 s78 p99'))).toBe(0)
    expect(calcShanten(hand('m123 m456 p2 p99 z1'))).toBe(1)
  })

  it('暗槓があれば七対子と国士無双を候補にしない', () => {
    expect(calcShanten(hand('m19 s19 p19 z1234'))).toBe(6)
  })
})

describe('discardHints', () => {
  const tiles = hand('m123 m456 s789 p23 p99 z1')
  const [east, p1, p4] = [hand('z1')[0], hand('p1')[0], hand('p4')[0]]

  it('切った後の向聴数と、受け入れる牌の種類と枚数を返す', () => {
    expect(discardHints(tiles).get(east)).toEqual({ shanten: 0, ukeire: [p1, p4], count: 8 })
  })

  it('河に見えている牌は残り枚数から引く', () => {
    expect(discardHints(tiles, [p1, p1]).get(east)?.count).toBe(6)
  })

  it('面子を崩す牌を切ると向聴数が上がる', () => {
    expect(discardHints(tiles).get(hand('m1')[0])?.shanten).toBe(1)
  })

  it('手牌の牌の種類ごとに 1 件ずつ返す', () => {
    expect(discardHints(tiles).size).toBe(new Set(tiles).size)
  })
})
