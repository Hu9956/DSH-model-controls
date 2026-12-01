import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/**
 * 触发按钮的样式与降级契约：**按实测溢出量折叠，CSS 里没有任何宽度阈值**；
 * 思考强度统一为紧凑信号格（低调灰白明暗对比，关闭态带斜杠断口）。
 */
const css = readFileSync(new URL('../src/client/picker.css.ts', import.meta.url), 'utf8')

function rule(selector) {
  const block = new RegExp(`^\\.${selector} \\{([\\s\\S]*?)\\n\\}`, 'm').exec(css)?.[1]
  assert.ok(block !== undefined, `.${selector} must exist`)
  return block
}
function declarations(block) {
  const out = new Map()
  for (const line of block.split('\n')) {
    const match = /^\s*([a-z-]+):\s*(.+?)!important;/.exec(line)
    if (match !== null) out.set(match[1], match[2].trim())
  }
  return out
}

test('no width threshold decides anything any more', () => {
  assert.ok(!/@container/.test(css),
    'a container query cannot know whether the content fits; the collapse must be measured')
})

test('the button width comes from measurement, with a sane fallback', () => {
  const widths = [...rule('dsh003-picker-btn').matchAll(/max-width:\s*(.+?)!important;/g)]
  const last = widths.at(-1)[1]
  assert.match(last, /var\(--dsh003-max/, 'the measured share must drive the button')
  assert.match(last, /360px/, 'the official absolute cap stays')
  assert.ok(!/140px/.test(last), 'a hardcoded trailing-group width goes stale as soon as the layout changes')
  assert.ok(!/calc\(100cqw/.test(last), 'a negative cqw subtraction invalidates the whole declaration')
})

test('the model name is the only thing that shrinks, and it shrinks continuously', () => {
  const label = declarations(rule('dsh003-picker-btn-label'))
  assert.match(label.get('flex'), /^1 1 auto/, 'the name must be the one that gives width')
  assert.equal(label.get('min-width'), '0', 'otherwise it refuses to shrink below its content')
  assert.match(label.get('text-overflow'), /ellipsis/, 'a continuous, character-by-character shrink')
  assert.equal(label.get('max-width'), '${LABEL_MAX}px', 'the name has its own fixed cap shared with the collapse logic')
})

test('the chevron collapses on a data attribute, not on a width query', () => {
  const chev = /data-compact-chev="true"\] \.dsh003-picker-chev \{([\s\S]*?)\n\}/.exec(css)?.[1]
  assert.ok(chev !== undefined, 'the chevron collapse must be driven by data-compact-chev')
  assert.match(chev, /width: 0/, 'a collapsed icon takes no space')
  assert.match(chev, /margin-left: -4px/,
    'a zero-width flex item still keeps its gaps; the negative margin cancels them')
  assert.match(chev, /opacity: 0/)
})

test('every probe measures a real thing and never collapses', () => {
  const probe = rule('dsh003-picker-probe')
  assert.match(probe, /position: absolute/, 'out of flow so it cannot shift the button')
  assert.match(probe, /visibility: hidden/, 'invisible but still laid out, so widths are readable')
  assert.ok(!/display: none/.test(probe), 'display:none would make the widths unreadable')
  assert.match(rule('dsh003-picker-logo-probe'), /width: 16px/)
  assert.match(rule('dsh003-picker-signal-probe'), /height: 11px/)
})

test('the probes are clipped so they cannot widen the composer', () => {
  const box = rule('dsh003-picker-probes')
  assert.match(box, /position: absolute/)
  assert.match(box, /width: 0/)
  assert.match(box, /overflow: hidden/)
})

test('the effort signal uses low-key grayscale semantic tokens and never shrinks', () => {
  const signal = declarations(rule('dsh003-picker-effort-signal'))
  assert.match(signal.get('flex'), /^0 0 auto/, 'the signal icon must never shrink')
  assert.equal(signal.get('height'), '11px', 'compact 11px height sits comfortably below the 16px logo')

  const dimBar = rule('dsh003-picker-signal-bar')
  assert.match(dimBar, /--dsw-alias-label-primary/, 'unlit bar derives from primary ink')
  assert.match(dimBar, /transition:\s*fill/, 'bar activation transitions smoothly')

  const litBar = /\.dsh003-picker-signal-bar\[data-active="true"\] \{([\s\S]*?)\n\}/.exec(css)?.[1]
  assert.ok(litBar !== undefined, 'lit bar must have an explicit active rule')
  assert.match(litBar, /--dsw-alias-label-secondary/, 'lit bar uses low-key secondary grayscale ink')
  assert.ok(!/success|green|deepseek-400/i.test(litBar), 'must stay low-key grayscale, not accent or green')

  const slash = rule('dsh003-picker-signal-slash')
  assert.match(slash, /--dsw-alias-label-tertiary/, 'off-state slash uses tertiary grayscale ink')
})

test('the retry button is a real, focusable control', () => {
  const retry = rule('dsh003-picker-retry')
  assert.match(retry, /cursor: pointer/)
  assert.match(retry, /text-decoration: underline/, 'a text button needs an affordance')
  assert.match(css, /dsh003-picker-retry:focus-visible[\s\S]{0,120}box-shadow/,
    'keyboard users must see where focus is')
  assert.match(retry, /margin-left: auto/, 'the reason keeps the space; the action sits at the end')
  assert.match(rule('dsh003-picker-notice'), /display: flex/)
})

test('a model name too narrow to read is dropped whole, not truncated to one letter', () => {
  const drop = /data-compact-label="true"\] \.dsh003-picker-btn-label \{([\s\S]*?)\n\}/.exec(css)?.[1]
  assert.ok(drop !== undefined, 'the label must have a whole-drop state')
  assert.match(drop, /opacity: 0/)
  assert.match(drop, /position: absolute/, 'out of flow, so it stops widening the button')
  assert.ok(!/display: none/.test(drop), 'display:none cannot be transitioned')
})

test('the button does not reuse the panel class name', () => {
  assert.ok(!/\.dsh003-picker-btn-noeffort\s*\{/.test(css),
    'the button must not introduce a second class for the same slot')
})

test('触屏点按不出系统蓝色高亮：按钮与面板内元素都关掉 tap highlight', () => {
  const block = /\.dsh003-picker-btn,\n\.dsh003-picker-panel,\n\.dsh003-picker-panel \* \{([\s\S]*?)\n\}/.exec(css)?.[1]
  assert.ok(block !== undefined, 'tap highlight reset rule must cover button, panel and descendants')
  assert.match(block, /-webkit-tap-highlight-color:\s*transparent\s*!important;/)
})
