// 牌番号の対応 (Unicode 麻雀牌の並び):
// 0-6: 字牌 (東南西北中發白), 7-15: 萬子 1-9, 16-24: 索子 1-9, 25-33: 筒子 1-9

// 么九牌 (国士無双の構成牌)
const YAOCHU = [0, 1, 2, 3, 4, 5, 6, 7, 15, 16, 24, 25, 33]

// 順子の先頭になれる牌か (数牌の 1-7)
export const canStartRun = (tile: number) => tile >= 7 && (tile - 7) % 9 <= 6

// 残りの牌すべてを面子 (刻子・順子) に分解できるか
const canFormMelds = (counts: number[]): boolean => {
  const i = counts.findIndex((c) => c > 0)
  if (i < 0) {
    return true
  }
  if (counts[i] >= 3) {
    counts[i] -= 3
    const ok = canFormMelds(counts)
    counts[i] += 3
    if (ok) {
      return true
    }
  }
  if (canStartRun(i) && counts[i + 1] > 0 && counts[i + 2] > 0) {
    counts[i]--
    counts[i + 1]--
    counts[i + 2]--
    const ok = canFormMelds(counts)
    counts[i]++
    counts[i + 1]++
    counts[i + 2]++
    if (ok) {
      return true
    }
  }
  return false
}

// 手牌が和了形 (4面子1雀頭・七対子・国士無双) かどうかを判定する。
// 暗槓 1 組につき手牌は 3 枚減るので、14 枚から 3 枚ずつ少ない手牌も受け付ける。
// 七対子と国士無双は 14 枚ないと条件を満たさないので、暗槓のある手牌では成立しない。
export const isAgari = (tiles: number[]): boolean => {
  if (tiles.length % 3 !== 2) {
    return false
  }
  const counts = Array<number>(34).fill(0)
  tiles.forEach((t) => counts[t]++)
  // 国士無双: 么九牌 13 種がすべてあり、いずれか 1 種が対子
  if (YAOCHU.every((t) => counts[t] > 0) && YAOCHU.some((t) => counts[t] === 2)) {
    return true
  }
  // 七対子: 対子が 7 組 (同一牌 4 枚は 2 対子と認めない)
  if (counts.filter((c) => c === 2).length === 7) {
    return true
  }
  // 通常形: 雀頭を選び、残り 12 枚が 4 面子に分解できるか
  for (let i = 0; i < counts.length; i++) {
    if (counts[i] < 2) {
      continue
    }
    counts[i] -= 2
    const ok = canFormMelds(counts)
    counts[i] += 2
    if (ok) {
      return true
    }
  }
  return false
}

// 牌を切った後の手牌 (13 枚、暗槓 1 組につき 3 枚減る) が聴牌 (あと 1 枚で和了) かどうかを判定する。
// 手牌で 4 枚使い切っている牌は待ちに数えない。
export const isTenpai = (tiles: number[]): boolean =>
  tiles.length % 3 === 1
  && [...Array(34).keys()].some((t) => tiles.filter((x) => x === t).length < 4 && isAgari([...tiles, t]))
