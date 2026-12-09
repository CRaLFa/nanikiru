import { useMemo, useState } from 'react'
import { isAgari, isTenpai } from './agari.ts'
import './App.scss'
import { discardHints } from './shanten.ts'
import { addRedDora, judgeYaku, YAKUMAN } from './yaku.ts'

// 赤五は普通の五に 0.5 を足した数で表す (赤五萬 11.5、赤五索 20.5、赤五筒 29.5)。
// 並べ替えると普通の五の隣に来る。判定には toKind で普通の五に直してから渡す。
const toKind = (tile: number) => Math.floor(tile)
const isRed = (tile: number) => tile % 1 !== 0
const isFive = (kind: number) => kind >= 7 && (kind - 7) % 9 === 4

const initTiles = () => {
  // 五萬・五索・五筒は 4 枚のうち 1 枚ずつを赤五にする
  const tiles = [...Array(136).keys()].map((n) => n < 34 && isFive(n) ? n + 0.5 : n % 34)
  // shuffle tiles
  for (let i = tiles.length - 1; i >= 0; i--) {
    const r = Math.floor(Math.random() * (i + 1))
    ;[tiles[i], tiles[r]] = [tiles[r], tiles[i]]
  }
  return tiles
}

const sort = (tiles: number[]) => {
  return tiles
    .map((n) => n < 7 ? n + 34 : n)
    .sort((a, b) => a - b)
    .map((n) => n > 33 ? n - 34 : n)
}

const RED_IMAGE_NAMES = ['Man5-Dora', 'Sou5-Dora', 'Pin5-Dora']

const getImageUrl = (hand: number) => {
  // Unicode に赤五の符号はないので、赤五の画像は出典のファイル名で置いている
  const fileName = isRed(hand)
    ? RED_IMAGE_NAMES[Math.floor((hand - 7) / 9)]
    : `U+${(0x1F000 + hand).toString(16).toUpperCase()}`
  return `${import.meta.env.BASE_URL}images/${fileName}.png`
}

// 牌の裏の画像 (暗槓の両端に使う)
const BACK_URL = `${import.meta.env.BASE_URL}images/back.png`

// 配牌のたびに画像の取得を待って表示が遅れないよう、34 種類と赤五と裏の画像を最初に全部読み込んでおく。
for (let tile = 0; tile < 34; tile++) new Image().src = getImageUrl(tile)
for (const tile of [11.5, 20.5, 29.5]) new Image().src = getImageUrl(tile)
new Image().src = BACK_URL

const HONOR_NAMES = ['東', '南', '西', '北', '中', '發', '白']
const NUMBER_NAMES = ['一', '二', '三', '四', '五', '六', '七', '八', '九']
const SUIT_NAMES = ['萬', '索', '筒']

// 牌の名前 (画像の代替テキストに使う)
const getTileName = (tile: number): string =>
  isRed(tile)
    ? '赤' + getTileName(toKind(tile))
    : tile < 7
    ? HONOR_NAMES[tile]
    : NUMBER_NAMES[(tile - 7) % 9] + SUIT_NAMES[Math.floor((tile - 7) / 9)]

let deck: number[]

function App() {
  const [hands, setHands] = useState<number[]>([])
  const [selected, setSelected] = useState(-1)
  const [drawn, setDrawn] = useState(false)
  const [river, setRiver] = useState<number[]>([])
  // 立直を宣言した直後の河の枚数 (宣言していなければ null)
  const [riichiAt, setRiichiAt] = useState<number | null>(null)
  const [showHints, setShowHints] = useState(false)
  // 暗槓した牌の種類。暗槓 1 組につき手牌は 3 枚減る
  const [kans, setKans] = useState<number[]>([])
  // 最後に引いた牌が嶺上牌か
  const [rinshan, setRinshan] = useState(false)

  // 画面には場風や自風の状態がないので、東場の東家 (親) のツモ和了として役を判定する。
  // 配牌のままの和了は第一ツモ (天和)、山の最後の牌での和了は海底摸月として扱う。
  // 最初の打牌での立直はダブル立直、立直した直後のツモでの和了は一発として扱う。
  // 暗槓が入ると第一巡ではなくなるのでダブル立直にしない。嶺上牌は山の最後の牌に数えない。
  // 判定に渡す手牌 (赤五を普通の五に直したもの)
  const kinds = useMemo(() => hands.map(toKind), [hands])
  // 五の暗槓は 4 枚全部を使うので、赤五を必ず 1 枚含む
  const redCount = hands.filter(isRed).length + kans.filter(isFive).length
  const agari = isAgari(kinds)
  const yaku = agari
    ? addRedDora(
      judgeYaku(kinds, {
        winTile: kinds[kinds.length - 1],
        tsumo: true,
        roundWind: 0,
        seatWind: 0,
        firstDraw: !drawn,
        riichi: riichiAt !== null,
        doubleRiichi: riichiAt === 1 && kans.length === 0,
        ippatsu: riichiAt === river.length,
        lastTile: drawn && deck.length === 0 && !rinshan,
        rinshan,
      }, kans),
      redCount,
    )
    : []
  const totalHan = yaku.reduce((sum, y) => sum + y.han, 0)
  const yakumanCount = Math.floor(totalHan / YAKUMAN)
  const totalText = yakumanCount > 1 ? `${yakumanCount} 倍役満` : yakumanCount === 1 ? '役満' : `${totalHan} 翻`

  // 切る牌を選べる間だけ、牌ごとの向聴数と受け入れを求める
  const choosing = hands.length > 0 && !agari && riichiAt === null
  // 暗槓の 4 枚は河と同じく見えている牌として、受け入れ枚数から引く
  const hints = useMemo(
    () =>
      showHints && choosing ? discardHints(kinds, [...river.map(toKind), ...kans.flatMap((t) => [t, t, t, t])]) : null,
    [showHints, choosing, kinds, river, kans],
  )
  // 切った後の向聴数が最も小さく、その中で受け入れ枚数が最も多い牌を目立たせる
  const bestHint = hints
    && [...hints.values()].reduce((a, b) =>
      b.shanten < a.shanten || (b.shanten === a.shanten && b.count > a.count) ? b : a
    )
  const selectedHint = hints?.get(kinds[selected])
  const getShantenText = (shanten: number) => shanten === 0 ? '聴牌' : `${shanten}向聴`

  const getHandClass = (idx: number) => {
    const classes = ['hand']
    if (idx === selected) {
      classes.push('selected')
    }
    if (drawn && idx === hands.length - 1) {
      classes.push('drawn')
    }
    return classes.join(' ')
  }

  // 選んでいる牌を切ると聴牌になる時だけ立直できる
  const canRiichi = riichiAt === null && selected >= 0 && isTenpai(kinds.filter((_, i) => i !== selected))

  // 選んでいる牌が手牌に 4 枚あり、嶺上牌を引ける時だけ暗槓できる。
  // shortcut: 立直した後は暗槓できない、待ちが変わらない暗槓を許すなら待ちの比較を足す。
  const canKan = riichiAt === null && selected >= 0 && deck.length > 0
    && kinds.filter((t) => t === kinds[selected]).length === 4

  const kan = () => {
    // 暗槓した牌は種類で持つ (赤五を含むかは種類から分かる)
    const tile = kinds[selected]
    setSelected(-1)
    const arr = sort(hands.filter((t) => toKind(t) !== tile))
    // shortcut: 王牌を分けていないので嶺上牌は山の末尾から引く、王牌を山から除くようになったら王牌から引く。
    arr.push(deck.pop()!)
    setHands(arr)
    setKans([...kans, tile])
    setDrawn(true)
    setRinshan(true)
  }

  const discard = (idx: number, declareRiichi = false) => {
    if (deck.length < 1) {
      window.alert('山に牌がありません')
      resetHands()
      return
    }
    setSelected(-1)
    // 山から引く処理は副作用なので、StrictMode で 2 回呼ばれる更新関数の中では行わない
    const arr = sort(hands.filter((_, i) => i !== idx))
    arr.push(deck.shift()!)
    setHands(arr)
    setRiver([...river, hands[idx]])
    setDrawn(true)
    setRinshan(false)
    if (declareRiichi) {
      setRiichiAt(river.length + 1)
    }
  }

  const handClicked = (idx: number) => {
    if (idx === selected) {
      discard(idx)
    } else {
      setSelected(idx)
    }
  }

  const resetHands = () => {
    setDrawn(false)
    setSelected(-1)
    setRiver([])
    setRiichiAt(null)
    setKans([])
    setRinshan(false)
    deck = initTiles()
    setHands(sort(deck.splice(0, 14)))
  }

  return (
    <>
      <h1>何切る?</h1>
      {hands.length > 0 && (
        <p className='info'>山の残り {deck.length} 枚 / {river.length + 1} 巡目{riichiAt !== null && ' / 立直中'}</p>
      )}
      {/* 実際の卓と同じく、河は手牌の向こう側 (画面の上) に置く */}
      {hands.length > 0 && (
        <div id='river' aria-label='河'>
          {river.map((tile, i) => (
            // 立直を宣言した牌は横向きに置く
            <img
              key={i}
              className={i + 1 === riichiAt ? 'riichi' : undefined}
              src={getImageUrl(tile)}
              alt={getTileName(tile) + (i + 1 === riichiAt ? ' (立直)' : '')}
            />
          ))}
        </div>
      )}
      <div id='hands'>
        {hands.length === 0 && <p className='lead'>配牌から 1 枚ずつ切って、和了を目指そう。</p>}
        {hands.map((hand, i) => (
          // 和了した後は配牌し直すまで牌を切れない。立直した後は引いた牌しか切れない
          <button
            key={i}
            className={getHandClass(i)}
            aria-pressed={i === selected}
            disabled={agari || (riichiAt !== null && i !== hands.length - 1)}
            onClick={() => handClicked(i)}
          >
            <img src={getImageUrl(hand)} alt={getTileName(hand)} />
            {hints?.has(kinds[i]) && (
              <span
                className={hints.get(kinds[i])!.shanten === bestHint!.shanten
                    && hints.get(kinds[i])!.count === bestHint!.count
                  ? 'tip best'
                  : 'tip'}
              >
                {getShantenText(hints.get(kinds[i])!.shanten)}
                <br />
                {hints.get(kinds[i])!.count}枚
              </span>
            )}
          </button>
        ))}
        {kans.map((tile) => (
          <div key={tile} className='kan' role='group' aria-label={`暗槓 ${getTileName(tile)}`}>
            {/* 暗槓は両端の 2 枚を裏返して置く。五の暗槓は表の 1 枚を赤五にする */}
            {[0, 1, 2, 3].map((i) => (
              <img
                key={i}
                src={i % 3 === 0 ? BACK_URL : getImageUrl(i === 1 && isFive(tile) ? tile + 0.5 : tile)}
                alt=''
              />
            ))}
          </div>
        ))}
      </div>
      {hands.length > 0 && !agari && (
        <>
          <p className='hint'>
            {riichiAt === null
              ? '牌を 1 回押すと選び、もう 1 回押すと切る。聴牌になる牌を選ぶと立直、4 枚ある牌を選ぶと暗槓できる。'
              : '立直中は引いた牌しか切れない。'}
          </p>
          {selectedHint && (
            <p className='ukeire'>
              受け入れ:
              {selectedHint.ukeire.map((tile) => <img key={tile} src={getImageUrl(tile)} alt={getTileName(tile)} />)}
              {selectedHint.ukeire.length} 種 {selectedHint.count} 枚
            </p>
          )}
          {riichiAt === null && (
            <div className='buttons'>
              <button disabled={!canRiichi} onClick={() => discard(selected, true)}>
                選んだ牌で立直
              </button>
              <button disabled={!canKan} onClick={kan}>
                選んだ牌を暗槓
              </button>
              <button aria-pressed={showHints} onClick={() => setShowHints(!showHints)}>
                {showHints ? 'ヒントを隠す' : 'ヒントを表示'}
              </button>
            </div>
          )}
        </>
      )}
      {agari && (
        <div className='result' role='status'>
          <h2>ツモ和了!</h2>
          {yaku.length > 0
            ? (
              <>
                <ul>
                  {yaku.map((y) => (
                    <li key={y.name}>
                      <span>{y.name}</span>
                      <span>{y.han >= YAKUMAN ? '役満' : `${y.han} 翻`}</span>
                    </li>
                  ))}
                </ul>
                <p className='total'>{totalText}</p>
              </>
            )
            : <p className='total'>役なし</p>}
        </div>
      )}
      <div className='buttons'>
        <button className='reset' onClick={resetHands}>
          配牌 (リセット)
        </button>
      </div>
    </>
  )
}

export default App
