# nanikiru

A mahjong "Nani kiru? (何切る?)" simulator.
Discard tiles one by one from a starting hand and aim for a winning hand (tsumo agari).

<https://nanikiru.cralfa.workers.dev/>

![nanikiru](public/nanikiru.png)

## How to play

1. Press **配牌 (リセット)** to deal a new hand.
2. Tap a tile once to select it, and tap it again to discard it.
3. When the selected tile leaves you in tenpai, **選んだ牌で立直** declares riichi with it. After riichi you can only discard the tile you just drew.
4. When you hold all four copies of the selected tile, **選んだ牌を暗槓** declares a concealed kan and draws a replacement tile. You cannot declare a kan after riichi.
5. **ヒントを表示** shows, for each tile, the shanten count and the number of accepted tiles after discarding it. The best choice is highlighted, and the selected tile's accepted tiles are listed below the hand.
6. When you complete a hand, the yaku and the total han are shown. One of the four copies of each five (萬・索・筒) is a red five, and each red five in a winning hand adds one han.

## Development

```sh
npm i
npm run dev      # start the dev server
npm test         # run unit tests (Vitest)
npm run lint     # run ESLint
npm run fmt      # format the code (dprint)
npm run build    # type-check and build into dist/
npm run deploy   # build and deploy to Cloudflare Workers
```

| File             | Role                            |
| ---------------- | ------------------------------- |
| `src/App.tsx`    | UI and game flow                |
| `src/shanten.ts` | Shanten count and discard hints |
| `src/agari.ts`   | Winning hand detection          |
| `src/yaku.ts`    | Yaku and han calculation        |

## Attribution

The tile images are based on assets from [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles).
