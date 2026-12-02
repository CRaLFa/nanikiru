// 牌番号の対応は agari.ts と同じ。
// 0-6: 字牌 (東南西北中發白), 7-15: 萬子 1-9, 16-24: 索子 1-9, 25-33: 筒子 1-9

const isYaochu = (t: number) => t < 7 || (t - 7) % 9 % 8 === 0

const countTiles = (tiles: number[]) => {
  const counts = Array<number>(34).fill(0)
  tiles.forEach((t) => counts[t]++)
  return counts
}

// 4 面子 1 雀頭の向聴数。
// 面子・塔子・雀頭の取り方を全て試し、8 - 面子 × 2 - 塔子 - 雀頭 の最小値を採る。
// kans は暗槓の数で、完成した面子として最初から数える。
const standardShanten = (counts: number[], kans = 0): number => {
  let best = 8
  const search = (from: number, mentsu: number, taatsu: number, pair: number) => {
    let i = from
    while (i < 34 && counts[i] === 0) {
      i++
    }
    if (i === 34) {
      // 面子と塔子は合わせて 4 組までしか数えない
      best = Math.min(best, 8 - mentsu * 2 - Math.min(taatsu, 4 - mentsu) - pair)
      return
    }
    const take = (used: number[], m: number, t: number, p: number) => {
      used.forEach((j) => counts[j]--)
      search(i, mentsu + m, taatsu + t, pair + p)
      used.forEach((j) => counts[j]++)
    }
    if (counts[i] >= 3) {
      take([i, i, i], 1, 0, 0)
    }
    if (counts[i] >= 2) {
      if (pair === 0) {
        take([i, i], 0, 0, 1)
      }
      take([i, i], 0, 1, 0)
    }
    if (i >= 7) {
      const n = (i - 7) % 9
      if (n <= 6 && counts[i + 1] > 0 && counts[i + 2] > 0) {
        take([i, i + 1, i + 2], 1, 0, 0)
      }
      if (n <= 7 && counts[i + 1] > 0) {
        take([i, i + 1], 0, 1, 0)
      }
      if (n <= 6 && counts[i + 2] > 0) {
        take([i, i + 2], 0, 1, 0)
      }
    }
    // 残りのこの牌を孤立牌として使わずに進む
    const c = counts[i]
    counts[i] = 0
    search(i + 1, mentsu, taatsu, pair)
    counts[i] = c
  }
  search(0, kans, 0, 0)
  return best
}

// 七対子の向聴数。牌の種類が 7 に足りない分は、対子を作る前に引く必要がある
const chiitoiShanten = (counts: number[]): number => {
  const pairs = counts.filter((c) => c >= 2).length
  const kinds = counts.filter((c) => c >= 1).length
  return 6 - pairs + Math.max(0, 7 - kinds)
}

const kokushiShanten = (counts: number[]): number => {
  const yaochu = counts.filter((_, t) => isYaochu(t))
  return 13 - yaochu.filter((c) => c >= 1).length - (yaochu.some((c) => c >= 2) ? 1 : 0)
}

// 13 枚か 14 枚の門前の手牌の向聴数を返す (0 が聴牌、-1 が和了)。
// 4 面子 1 雀頭・七対子・国士無双のうち最も小さいものを採る。
// 暗槓 1 組につき手牌は 3 枚減るので、枚数から暗槓の数を求める。
// 暗槓があれば七対子と国士無双にはならないので、4 面子 1 雀頭だけを数える。
export const calcShanten = (tiles: number[]): number => {
  const counts = countTiles(tiles)
  const kans = Math.floor((14 - tiles.length) / 3)
  return kans > 0
    ? standardShanten(counts, kans)
    : Math.min(standardShanten(counts), chiitoiShanten(counts), kokushiShanten(counts))
}

export type DiscardHint = {
  shanten: number // この牌を切った後の向聴数
  ukeire: number[] // 引くと向聴数が下がる牌の種類
  count: number // その牌の残り枚数の合計
}

// 14 枚の手牌の牌ごとに、その牌を切った後の向聴数と受け入れを求める。
// 残り枚数は、手牌と visible (河など見えている牌) を 4 枚から引いて数える。
// shortcut: 清一色に近い手では 1 回に 0.2 秒ほどかかる、操作が重く感じたら色ごとの面子・塔子の数を表にして引く。
export const discardHints = (hand: number[], visible: number[] = []): Map<number, DiscardHint> => {
  const hints = new Map<number, DiscardHint>()
  const seen = countTiles(visible)
  new Set(hand).forEach((discard) => {
    const rest = [...hand]
    rest.splice(rest.indexOf(discard), 1)
    const shanten = calcShanten(rest)
    const restCounts = countTiles(rest)
    // 切った牌そのものも河に出て見えるので、残り枚数から引く
    const left = (t: number) => 4 - restCounts[t] - seen[t] - (t === discard ? 1 : 0)
    const ukeire = [...Array(34).keys()].filter((t) => left(t) > 0 && calcShanten([...rest, t]) < shanten)
    hints.set(discard, { shanten, ukeire, count: ukeire.reduce((sum, t) => sum + left(t), 0) })
  })
  return hints
}
