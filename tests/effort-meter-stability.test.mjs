import { test } from 'node:test'
import assert from 'node:assert/strict'

/**
 * 触发按钮折叠判定的纯逻辑模型：照抄 `use-effort-truncation.ts` 的决策顺序，
 * 用穷举验证它的**不变量**。
 *
 * 思考强度统一为紧凑信号格后，折叠只剩两级：
 *   0 = 常态（logo + 名字 + 信号格 + 箭头）
 *   1 = 收箭头（纯装饰先让位）
 *   2 = 整块收模型名（不留 `V.…` 半截残字）
 */

const AVAILABLE_SHARE = 0.45
const ABSOLUTE_CAP = 360
const MIN_CAP = 140
const MIN_LABEL_ROOM = 12

/** 真实信号格占位宽（2/3/4/5 档宽度 + 3px 左右边距）。 */
const REAL_SIGNAL_WIDTHS = [8.5, 12, 15.5, 19]

const parts = (signal, overrides = {}) => ({
  padding: 12, logo: 16, gap: 4, signal, chevron: 14, hasSignal: true, ...overrides,
})

const capOf = (available) =>
  Math.min(ABSOLUTE_CAP, available, Math.max(MIN_CAP, available * AVAILABLE_SHARE))

/**
 * 决定折叠级别。
 * @returns 0=常态 1=收箭头 2=只留 logo（与信号格）
 */
function decide(available, p) {
  const { padding, logo, gap, signal, chevron, hasSignal } = p
  const cap = capOf(available)
  const base = padding + logo
  const signalWidth = hasSignal ? signal : 0

  const neededWithChevron = base + gap * (hasSignal ? 3 : 2) + signalWidth + chevron + MIN_LABEL_ROOM
  const compactChevron = neededWithChevron > cap

  const labelRoom = cap - base - gap * (hasSignal ? 2 : 1) - signalWidth
  const compactLabel = labelRoom < MIN_LABEL_ROOM

  if (compactLabel) return 2
  if (compactChevron) return 1
  return 0
}

test('the button never exceeds the row it sits in', () => {
  for (const available of [60, 120, 174, 248, 374, 674, 1234, 2000]) {
    const cap = capOf(available)
    assert.ok(cap <= available + 0.001, `cap ${cap} must never exceed the row's ${available}`)
  }
})

test('the button takes its share once the row is roomy, the floor once it is not', () => {
  assert.equal(capOf(200), MIN_CAP, 'a cramped row hits the floor, not 90px')
  assert.equal(capOf(248), MIN_CAP, 'the 393px phone hits the floor too')
  assert.ok(Math.abs(capOf(600) - 600 * AVAILABLE_SHARE) < 0.5, 'a roomy row uses the share')
  assert.equal(capOf(2000), ABSOLUTE_CAP, 'very wide screens stop at the absolute cap')
})

test('the floor never makes the button bigger than the row', () => {
  assert.ok(capOf(100) <= 100, 'the floor must yield to the row width')
  assert.ok(capOf(140) <= 140)
})

test('the collapse level only ever increases as the button narrows', () => {
  for (const signal of [...REAL_SIGNAL_WIDTHS, 0]) {
    const p = parts(signal, { hasSignal: signal > 0 })
    let previous = 0
    for (let available = 2000; available >= 30; available -= 1) {
      const level = decide(available, p)
      assert.ok(level >= previous,
        `signal ${signal}: level dropped from ${previous} to ${level} at ${available}px`)
      previous = level
    }
  }
})

test('widening undoes every collapse exactly', () => {
  const p = parts(15.5)
  const down = []
  for (let available = 2000; available >= 30; available -= 2) down.push(decide(available, p))
  const up = [...down].reverse()
  let previous = up[0]
  for (const level of up) {
    assert.ok(level <= previous, 'going wider must never add a collapse')
    previous = level
  }
  assert.equal(up.at(-1), 0, 'the widest state has nothing collapsed')
})

test('chevron always yields before the model name is dropped', () => {
  for (const signal of REAL_SIGNAL_WIDTHS) {
    const p = parts(signal)
    let firstChevron = null
    let firstLabel = null
    for (let available = 2000; available >= 20; available -= 1) {
      const level = decide(available, p)
      if (level >= 1 && firstChevron === null) firstChevron = available
      if (level >= 2 && firstLabel === null) firstLabel = available
    }
    assert.ok(firstChevron !== null && firstLabel !== null)
    assert.ok(firstChevron > firstLabel,
      `chevron (${firstChevron}) must collapse at a wider width than model name (${firstLabel})`)
  }
})

test('the phone stops filling the composer row while keeping name, signal and chevron', () => {
  const available = 248
  const cap = capOf(available)
  assert.ok(cap / available <= 0.57, `the button must not fill the row, got ${(cap / available * 100).toFixed(0)}%`)
  // 信号格足够紧凑，140px 手机下限仍能同时保住模型名、信号格和箭头。
  assert.equal(decide(available, parts(15.5)), 0)
})
