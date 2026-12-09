import { describe, expect, it } from 'vitest'
import { addRedDora, judgeYaku, type Situation, YAKUMAN } from './yaku.ts'

describe('addRedDora', () => {
  it('役がある時は赤ドラの枚数だけ翻を足す', () => {
    expect(addRedDora([{ name: '立直', han: 1 }], 2)).toEqual([{ name: '立直', han: 1 }, { name: '赤ドラ', han: 2 }])
  })

  it('赤ドラがない時、役がない時、役満の時は足さない', () => {
    expect(addRedDora([{ name: '立直', han: 1 }], 0)).toEqual([{ name: '立直', han: 1 }])
    expect(addRedDora([], 1)).toEqual([])
    expect(addRedDora([{ name: '国士無双', han: YAKUMAN }], 1)).toEqual([{ name: '国士無双', han: YAKUMAN }])
  })
})

// 'm123 z55' のような表記を牌番号の配列にする。
// m: 萬子, s: 索子, p: 筒子, z: 字牌 (1-7 が 東南西北中發白)
const OFFSET: Record<string, number> = { z: -1, m: 6, s: 15, p: 24 }
const hand = (text: string) =>
  text.split(' ').flatMap((part) => [...part.slice(1)].map((n) => OFFSET[part[0]] + Number(n)))
const tile = (text: string) => hand(text)[0]

// 既定の状況: 東場の南家がロン和了
const judge = (text: string, winTile: string, sit: Partial<Situation> = {}) =>
  judgeYaku(hand(text), { winTile: tile(winTile), tsumo: false, roundWind: 0, seatWind: 1, ...sit })
const names = (...args: Parameters<typeof judge>) => judge(...args).map((y) => y.name).sort()
const sorted = (...list: string[]) => list.sort()

describe('judgeYaku', () => {
  describe('1 翻役', () => {
    const pinfu = 'm123 m456 s789 p234 p99'

    it('両面待ちの平和形を平和とする', () => {
      expect(names(pinfu, 'm6')).toEqual(['平和'])
    })

    it('辺張待ち・嵌張待ちは平和としない', () => {
      expect(names(pinfu, 'm3')).toEqual([])
      expect(names(pinfu, 'm5')).toEqual([])
    })

    it('雀頭が役牌なら平和としない', () => {
      expect(names('m123 m456 s789 p234 z11', 'm6')).toEqual([])
    })

    it('断么九', () => {
      expect(names('m234 m666 s345 p456 p88', 'p8')).toEqual(['断么九'])
    })

    it('一盃口', () => {
      expect(names('m112233 s456 p789 z22', 's4')).toEqual(['一盃口'])
    })

    it('三元牌の刻子を役牌とする', () => {
      expect(names('m123 s456 p789 z555 m99', 'm3')).toEqual(['役牌 中'])
    })

    it('場風と自風が重なる刻子は両方を数える', () => {
      expect(names('m123 s456 p789 z111 m99', 'm3', { seatWind: 0 })).toEqual(sorted('場風 東', '自風 東'))
    })

    it('場風でも自風でもない風牌の刻子は役としない', () => {
      expect(names('m123 s456 p789 z333 m99', 'm3')).toEqual([])
    })
  })

  describe('2 翻以上の役', () => {
    it('三色同順', () => {
      expect(names('m123 m567 s123 p123 p55', 'p5')).toEqual(['三色同順'])
    })

    it('一気通貫', () => {
      expect(names('m123456789 s345 p55', 'p5')).toEqual(['一気通貫'])
    })

    it('混全帯么九', () => {
      expect(names('m123 m789 s123 z333 p99', 'p9')).toEqual(['混全帯么九'])
    })

    it('純全帯么九', () => {
      expect(names('m123 m789 s123 p999 p11', 'p1')).toEqual(['純全帯么九'])
    })

    it('ロンで完成した刻子は暗刻に数えず、対々和 + 三暗刻とする', () => {
      expect(names('m222 m444 s333 p666 p88', 'm2')).toEqual(sorted('対々和', '三暗刻', '断么九'))
    })

    it('三暗刻', () => {
      expect(names('m222 m456 s333 p666 p88', 'm5')).toEqual(sorted('三暗刻', '断么九'))
    })

    it('三色同刻', () => {
      expect(names('m333 m567 s333 p333 p99', 'm6')).toEqual(sorted('三色同刻', '三暗刻'))
    })

    it('小三元は三元牌の役牌 2 つと合わせて数える', () => {
      expect(names('z555 z666 z77 m123 s456', 'm3')).toEqual(sorted('小三元', '役牌 中', '役牌 發'))
    })

    it('混老頭', () => {
      expect(names('m111 m999 s111 z333 p99', 'm1')).toEqual(sorted('対々和', '三暗刻', '混老頭'))
    })

    it('七対子', () => {
      expect(names('m1133 s2255 p4477 z11', 'z1')).toEqual(['七対子'])
    })

    it('七対子と混老頭は両立する', () => {
      expect(names('m1199 s11 p99 z112233', 'z1')).toEqual(sorted('七対子', '混老頭'))
    })

    it('二盃口は七対子より翻数が高いので二盃口を採る', () => {
      expect(names('m112233 s445566 p55', 'p5')).toEqual(['二盃口'])
    })

    it('混一色', () => {
      expect(judge('m123 m345 m678 z333 m99', 'm9')).toEqual([{ name: '混一色', han: 3 }])
    })

    it('清一色', () => {
      expect(judge('m123 m345 m678 m222 m99', 'm9')).toContainEqual({ name: '清一色', han: 6 })
    })
  })

  describe('役満', () => {
    it('国士無双', () => {
      expect(judge('m19 s19 p19 z12345671', 'z1')).toEqual([{ name: '国士無双', han: YAKUMAN }])
    })

    it('ツモなら四暗刻とし、通常の役は数えない', () => {
      expect(names('m222 m444 s333 p666 p88', 'm2', { tsumo: true })).toEqual(['四暗刻'])
    })

    it('大三元は立直を付けても役満だけを返す', () => {
      expect(names('z555 z666 z777 m123 p99', 'm3', { riichi: true })).toEqual(['大三元'])
    })

    it('字一色', () => {
      expect(names('z111 z222 z333 z555 z66', 'z1')).toEqual(['字一色'])
    })

    it('緑一色', () => {
      expect(names('s223344 s666 s888 z66', 's2')).toEqual(['緑一色'])
    })

    it('清老頭', () => {
      expect(names('m111 m999 s111 s999 p11', 'm1')).toEqual(['清老頭'])
    })

    it('小四喜', () => {
      expect(names('z111 z222 z333 z44 m123', 'm3')).toEqual(['小四喜'])
    })

    it('大四喜', () => {
      expect(names('z111 z222 z333 z444 m11', 'z1')).toEqual(['大四喜'])
    })

    it('九蓮宝燈', () => {
      expect(names('m11123455678999', 'm5')).toEqual(['九蓮宝燈'])
    })

    it('第一ツモの和了を親なら天和、子なら地和とする', () => {
      const pinfu = 'm123 m456 s789 p234 p99'
      expect(names(pinfu, 'm6', { tsumo: true, firstDraw: true, seatWind: 0 })).toEqual(['天和'])
      expect(names(pinfu, 'm6', { tsumo: true, firstDraw: true })).toEqual(['地和'])
    })
  })

  describe('和了の状況で決まる役', () => {
    const pinfu = 'm123 m456 s789 p234 p99'

    it('門前清自摸和', () => {
      expect(names(pinfu, 'm6', { tsumo: true })).toEqual(sorted('平和', '門前清自摸和'))
    })

    it('立直と一発', () => {
      expect(names(pinfu, 'm6', { riichi: true, ippatsu: true })).toEqual(sorted('平和', '立直', '一発'))
    })

    it('ダブル立直は立直と重ねて数えない', () => {
      expect(names(pinfu, 'm6', { riichi: true, doubleRiichi: true })).toEqual(sorted('平和', 'ダブル立直'))
    })

    it('最後の牌での和了をツモなら海底摸月、ロンなら河底撈魚とする', () => {
      expect(names(pinfu, 'm6', { lastTile: true })).toEqual(sorted('平和', '河底撈魚'))
      expect(names(pinfu, 'm6', { lastTile: true, tsumo: true })).toEqual(sorted('平和', '海底摸月', '門前清自摸和'))
    })

    it('形の役がなくても立直だけで役が付く', () => {
      expect(names(pinfu, 'm3', { riichi: true })).toEqual(['立直'])
    })
  })

  describe('暗槓', () => {
    // 既定の状況は他の describe と同じ (東場の南家がロン和了)
    const judgeKan = (text: string, winTile: string, kans: string, sit: Partial<Situation> = {}) =>
      judgeYaku(hand(text), { winTile: tile(winTile), tsumo: false, roundWind: 0, seatWind: 1, ...sit }, hand(kans))
    const kanNames = (...args: Parameters<typeof judgeKan>) => judgeKan(...args).map((y) => y.name).sort()

    it('嶺上牌でのツモ和了に嶺上開花を付け、暗槓した役牌も数える', () => {
      expect(kanNames('m123 m456 s789 p99', 'm6', 'z1', { tsumo: true, rinshan: true }))
        .toEqual(sorted('場風 東', '嶺上開花', '門前清自摸和'))
    })

    it('暗槓は暗刻として数え、3 組なら三槓子とする', () => {
      expect(kanNames('m123 p99', 'm3', 's2 s4 p6')).toEqual(sorted('三暗刻', '三槓子'))
    })

    it('暗槓が 4 組なら四槓子と四暗刻の 2 倍役満とする', () => {
      const yaku = judgeKan('p99', 'p9', 'm2 s2 s4 p6')
      expect(yaku.map((y) => y.name).sort()).toEqual(sorted('四暗刻', '四槓子'))
      expect(yaku.reduce((sum, y) => sum + y.han, 0)).toBe(YAKUMAN * 2)
    })

    it('暗槓の牌も手牌の構成牌に数える', () => {
      // 東の暗槓があるので断么九は付かない
      expect(kanNames('m234 m567 s234 p55', 'm7', 'z1')).toEqual(['場風 東'])
      expect(kanNames('m234 m567 m999 m88', 'm8', 'm1')).toEqual(['清一色'])
    })
  })

  describe('解釈の選び方', () => {
    it('萬111222333 は一盃口より翻数の高い三暗刻として数える', () => {
      expect(names('m111222333 s456 p55', 'p5', { tsumo: true })).toEqual(sorted('三暗刻', '門前清自摸和'))
    })

    it('和了牌が雀頭にも順子にも取れるときは平和が付く方を採る', () => {
      expect(names('m123 m456 s789 p234 p55', 'p5')).toEqual([])
      expect(names('m123 m456 s789 p345 p55', 'p5')).toEqual(['平和'])
    })
  })

  describe('役が付かない入力', () => {
    it('和了形でなければ空の配列を返す', () => {
      expect(names('m123 m456 s789 p234 p19', 'm6', { riichi: true })).toEqual([])
    })

    it('和了牌が手牌になければ空の配列を返す', () => {
      expect(names('m123 m456 s789 p234 p99', 'z1', { riichi: true })).toEqual([])
    })
  })
})
