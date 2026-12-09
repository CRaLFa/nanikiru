import { canStartRun, isAgari } from './agari.ts'

// 牌番号の対応は agari.ts と同じ。
// 0-3: 東南西北, 4-6: 中發白, 7-15: 萬子 1-9, 16-24: 索子 1-9, 25-33: 筒子 1-9

export type Yaku = { name: string; han: number }

export type Situation = {
  winTile: number // 和了牌
  tsumo: boolean
  roundWind: number // 場風 (0: 東 〜 3: 北)
  seatWind: number // 自風 (0: 東 〜 3: 北)。0 なら親
  riichi?: boolean
  doubleRiichi?: boolean
  ippatsu?: boolean
  lastTile?: boolean // 山の最後の牌での和了 (ツモなら海底摸月、ロンなら河底撈魚)
  firstDraw?: boolean // 鳴きの入らない第一ツモでの和了 (親なら天和、子なら地和)
  rinshan?: boolean // 槓をして引いた嶺上牌での和了
}

// 役満は 13 翻として返す。
// shortcut: ダブル役満 (国士無双十三面・四暗刻単騎・純正九蓮宝燈・大四喜) は区別せず 13 翻、採用するルールが決まったら分ける。
export const YAKUMAN = 13

const WIND_NAMES = ['東', '南', '西', '北']
const DRAGON_NAMES: Record<number, string> = { 4: '中', 5: '發', 6: '白' }
// 緑一色の構成牌 (索子 2・3・4・6・8 と發)
const GREEN = [17, 18, 19, 21, 23, 5]

const isHonor = (t: number) => t < 7
const numOf = (t: number) => (t - 7) % 9 // 数牌の数字 - 1 (0-8)
const suitOf = (t: number) => Math.floor((t - 7) / 9) // 0: 萬子, 1: 索子, 2: 筒子
const isTerminal = (t: number) => !isHonor(t) && numOf(t) % 8 === 0
const isYaochu = (t: number) => isHonor(t) || isTerminal(t)

type Block = { kind: 'pair' | 'pon' | 'chi'; tile: number } // chi の tile は先頭の牌
type Wait = 'tanki' | 'shanpon' | 'kanchan' | 'penchan' | 'ryanmen'

// 残りの牌を面子に分ける方法を全て列挙する
const listMelds = (counts: number[]): Block[][] => {
  const i = counts.findIndex((c) => c > 0)
  if (i < 0) {
    return [[]]
  }
  const result: Block[][] = []
  if (counts[i] >= 3) {
    counts[i] -= 3
    listMelds(counts).forEach((rest) => result.push([{ kind: 'pon', tile: i }, ...rest]))
    counts[i] += 3
  }
  if (canStartRun(i) && counts[i + 1] > 0 && counts[i + 2] > 0) {
    counts[i]--
    counts[i + 1]--
    counts[i + 2]--
    listMelds(counts).forEach((rest) => result.push([{ kind: 'chi', tile: i }, ...rest]))
    counts[i]++
    counts[i + 1]++
    counts[i + 2]++
  }
  return result
}

// 4 面子 1 雀頭の分け方を全て列挙する
const listDecompositions = (counts: number[]): Block[][] => {
  const result: Block[][] = []
  counts.forEach((c, i) => {
    if (c < 2) {
      return
    }
    counts[i] -= 2
    listMelds(counts).forEach((melds) => result.push([{ kind: 'pair', tile: i }, ...melds]))
    counts[i] += 2
  })
  return result
}

// 和了牌がこのブロックを完成させたときの待ちの形
const waitOf = (block: Block, winTile: number): Wait => {
  if (block.kind === 'pair') {
    return 'tanki'
  }
  if (block.kind === 'pon') {
    return 'shanpon'
  }
  const pos = winTile - block.tile
  if (pos === 1) {
    return 'kanchan'
  }
  // 12 で 3 待ち、89 で 7 待ちは辺張
  if ((pos === 2 && numOf(block.tile) === 0) || (pos === 0 && numOf(block.tile) === 6)) {
    return 'penchan'
  }
  return 'ryanmen'
}

const containsTile = (block: Block, t: number) =>
  block.kind === 'chi' ? t >= block.tile && t <= block.tile + 2 : block.tile === t

// 手牌の構成牌だけで決まる役満。
// tiles には暗槓の牌も入れ、counts は手の内の牌だけを数えたものを渡す。
const tileYakuman = (tiles: number[], counts: number[]): Yaku[] => {
  const result: Yaku[] = []
  if (tiles.every(isHonor)) {
    result.push({ name: '字一色', han: YAKUMAN })
  }
  if (tiles.every((t) => GREEN.includes(t))) {
    result.push({ name: '緑一色', han: YAKUMAN })
  }
  if (tiles.every(isTerminal)) {
    result.push({ name: '清老頭', han: YAKUMAN })
  }
  // 九蓮宝燈: 1 種類の数牌で 1112345678999 + 同じ色の 1 枚。
  // 暗槓した牌は counts に入らないので、暗槓があれば成立しない
  if (!tiles.some(isHonor) && new Set(tiles.map(suitOf)).size === 1) {
    const base = 7 + suitOf(tiles[0]) * 9
    if ([3, 1, 1, 1, 1, 1, 1, 1, 3].every((need, n) => counts[base + n] >= need)) {
      result.push({ name: '九蓮宝燈', han: YAKUMAN })
    }
  }
  return result
}

// 手牌の構成牌だけで決まる役 (七対子にも 4 面子 1 雀頭にも付く)
const tileYaku = (tiles: number[]): Yaku[] => {
  const result: Yaku[] = []
  if (!tiles.some(isYaochu)) {
    result.push({ name: '断么九', han: 1 })
  }
  if (tiles.every(isYaochu) && tiles.some(isHonor) && tiles.some(isTerminal)) {
    result.push({ name: '混老頭', han: 2 })
  }
  const suits = new Set(tiles.filter((t) => !isHonor(t)).map(suitOf))
  if (suits.size === 1) {
    result.push(tiles.some(isHonor) ? { name: '混一色', han: 3 } : { name: '清一色', han: 6 })
  }
  return result
}

// 4 面子 1 雀頭の分け方と待ちで決まる役
const blockYaku = (blocks: Block[], wait: Wait, sit: Situation): Yaku[] => {
  const result: Yaku[] = []
  const pair = blocks[0].tile
  const pons = blocks.filter((b) => b.kind === 'pon').map((b) => b.tile)
  const chis = blocks.filter((b) => b.kind === 'chi').map((b) => b.tile)

  // ロンで完成した刻子は明刻として数える
  const concealedPons = pons.length - (wait === 'shanpon' && !sit.tsumo ? 1 : 0)
  if (concealedPons === 4) {
    result.push({ name: '四暗刻', han: YAKUMAN })
  }
  const dragonPons = pons.filter((t) => t >= 4 && t <= 6).length
  if (dragonPons === 3) {
    result.push({ name: '大三元', han: YAKUMAN })
  }
  const windPons = pons.filter((t) => t < 4).length
  if (windPons === 4) {
    result.push({ name: '大四喜', han: YAKUMAN })
  } else if (windPons === 3 && pair < 4) {
    result.push({ name: '小四喜', han: YAKUMAN })
  }

  const valueTiles = [4, 5, 6, sit.roundWind, sit.seatWind]
  if (chis.length === 4 && !valueTiles.includes(pair) && wait === 'ryanmen') {
    result.push({ name: '平和', han: 1 })
  }
  pons.forEach((t) => {
    if (DRAGON_NAMES[t]) {
      result.push({ name: `役牌 ${DRAGON_NAMES[t]}`, han: 1 })
    }
    if (t === sit.roundWind) {
      result.push({ name: `場風 ${WIND_NAMES[t]}`, han: 1 })
    }
    if (t === sit.seatWind) {
      result.push({ name: `自風 ${WIND_NAMES[t]}`, han: 1 })
    }
  })

  // 同じ順子の組の数 (2 組なら二盃口)
  const peiko = [...new Set(chis)].reduce((sum, t) => sum + Math.floor(chis.filter((c) => c === t).length / 2), 0)
  if (peiko === 2) {
    result.push({ name: '二盃口', han: 3 })
  } else if (peiko === 1) {
    result.push({ name: '一盃口', han: 1 })
  }

  const inAllSuits = (list: number[], n: number) => [0, 1, 2].every((s) => list.includes(7 + s * 9 + n))
  if ([...Array(7).keys()].some((n) => inAllSuits(chis, n))) {
    result.push({ name: '三色同順', han: 2 })
  }
  if ([...Array(9).keys()].some((n) => inAllSuits(pons, n))) {
    result.push({ name: '三色同刻', han: 2 })
  }
  if ([0, 1, 2].some((s) => [0, 3, 6].every((n) => chis.includes(7 + s * 9 + n)))) {
    result.push({ name: '一気通貫', han: 2 })
  }

  // 全ての面子と雀頭に么九牌を含み、順子がある (順子がなければ混老頭か清老頭になる)
  const allHaveYaochu = blocks.every((b) => b.kind === 'chi' ? numOf(b.tile) % 6 === 0 : isYaochu(b.tile))
  if (allHaveYaochu && chis.length > 0) {
    const hasHonor = blocks.some((b) => isHonor(b.tile))
    result.push(hasHonor ? { name: '混全帯么九', han: 2 } : { name: '純全帯么九', han: 3 })
  }

  if (pons.length === 4) {
    result.push({ name: '対々和', han: 2 })
  }
  if (concealedPons === 3) {
    result.push({ name: '三暗刻', han: 2 })
  }
  if (dragonPons === 2 && DRAGON_NAMES[pair]) {
    result.push({ name: '小三元', han: 2 })
  }
  return result
}

// 和了の状況で決まる役 (役満を除く)
const situationYaku = (sit: Situation): Yaku[] => {
  const result: Yaku[] = []
  if (sit.doubleRiichi) {
    result.push({ name: 'ダブル立直', han: 2 })
  } else if (sit.riichi) {
    result.push({ name: '立直', han: 1 })
  }
  if (sit.ippatsu && (sit.riichi || sit.doubleRiichi)) {
    result.push({ name: '一発', han: 1 })
  }
  if (sit.tsumo) {
    result.push({ name: '門前清自摸和', han: 1 })
  }
  if (sit.rinshan) {
    result.push({ name: '嶺上開花', han: 1 })
  }
  if (sit.lastTile) {
    result.push({ name: sit.tsumo ? '海底摸月' : '河底撈魚', han: 1 })
  }
  return result
}

const totalHan = (yaku: Yaku[]) => yaku.reduce((sum, y) => sum + y.han, 0)

// 門前の手牌で成立する役を返す。
// tiles は手の内の牌 (暗槓がなければ 14 枚)、kans は暗槓した牌の種類。
// 面子の分け方や待ちの取り方が複数あるときは、翻数が最も高くなる解釈を採る。
// 和了形でないか、和了牌が手牌にないときは空の配列を返す。
export const judgeYaku = (tiles: number[], sit: Situation, kans: number[] = []): Yaku[] => {
  if (!isAgari(tiles) || !tiles.includes(sit.winTile)) {
    return []
  }
  const counts = Array<number>(34).fill(0)
  tiles.forEach((t) => counts[t]++)
  // 構成牌で決まる役は暗槓の牌も含めて見る。暗槓は暗刻として数える
  const all = [...tiles, ...kans.flatMap((t) => [t, t, t, t])]
  const kanBlocks: Block[] = kans.map((t) => ({ kind: 'pon', tile: t }))
  const kanYaku: Yaku[] = kans.length === 4
    ? [{ name: '四槓子', han: YAKUMAN }]
    : kans.length === 3
    ? [{ name: '三槓子', han: 2 }]
    : []

  // 各解釈で付く役 (状況役を除く)
  const candidates: Yaku[][] = []
  if (tiles.every(isYaochu) && new Set(tiles).size === 13) {
    candidates.push([{ name: '国士無双', han: YAKUMAN }])
  }
  if (counts.filter((c) => c === 2).length === 7) {
    candidates.push([{ name: '七対子', han: 2 }, ...tileYaku(tiles)])
  }
  listDecompositions(counts).forEach((blocks) => {
    // 和了牌で完成するのは手の内のブロックだけなので、暗槓は待ちの候補に入れない
    blocks.filter((b) => containsTile(b, sit.winTile)).forEach((b) => {
      candidates.push([
        ...blockYaku([...blocks, ...kanBlocks], waitOf(b, sit.winTile), sit),
        ...kanYaku,
        ...tileYaku(all),
      ])
    })
  })

  const extraYakuman = [...tileYakuman(all, counts)]
  if (sit.firstDraw && sit.tsumo) {
    extraYakuman.push({ name: sit.seatWind === 0 ? '天和' : '地和', han: YAKUMAN })
  }
  const results = candidates.map((yaku) => {
    const yakuman = [...yaku.filter((y) => y.han >= YAKUMAN), ...extraYakuman]
    return yakuman.length > 0 ? yakuman : [...yaku, ...situationYaku(sit)]
  })
  return results.reduce((best, r) => totalHan(r) > totalHan(best) ? r : best, [])
}

// 赤ドラの翻を足す。
// ドラは役ではないので、役がない時と役満の時は足さない。
export const addRedDora = (yaku: Yaku[], count: number): Yaku[] =>
  count > 0 && yaku.length > 0 && yaku.every((y) => y.han < YAKUMAN)
    ? [...yaku, { name: '赤ドラ', han: count }]
    : yaku
