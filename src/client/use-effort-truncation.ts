/**
 * 触发按钮的折叠判定。
 *
 * 思考强度在触发按钮上统一以紧凑信号格展示（不再存在「宽屏文字 ↔ 窄屏单竖条」的
 * 两套形态切换），所以折叠逻辑简化为两级、全部基于实测可用宽度：
 *
 *   1. **宽度上限**：`min(360, 行剩余 × 0.45)`，下限 `140px` 托底（且绝不超过行剩余）。
 *   2. **收箭头**：扣掉固定项（logo、信号格、箭头）后名字不足一个汉字宽时收掉纯装饰箭头。
 *   3. **整块收名字**：箭头让位后名字仍不足一个汉字宽时整块收起，只留 logo + 信号格，
 *      避免留下 `V.…` 这种半截残字。
 *
 * ## 为什么不会抖动
 *
 * 测量的是**永不参与折叠的探针**（绝对定位、`visibility:hidden`、从不显隐），
 * 并且量行可用宽度时把按钮自身宽度从所占宽度里减掉，结果与当前折叠态完全无关，
 * 不会发生自激翻转。
 */
import * as React from 'react'

/** 按钮宽度上限 = 这一行剩余空间 × 这个比例，再受 {@link ABSOLUTE_CAP} 封顶、{@link MIN_CAP} 托底。 */
const AVAILABLE_SHARE = 0.45

/** 按钮宽度的下限（仍受行剩余封顶）：窄窗口下尽量给模型名留出可读片段。 */
const MIN_CAP = 140

/** 按钮宽度的绝对上限（官方触发器同款值）。 */
const ABSOLUTE_CAP = 360

/** 模型名至少留出的宽度（约一个汉字）；少于此值整块收起，不留半截残字。 */
const MIN_LABEL_ROOM = 12

/** 模型名自身的宽度上限（像素），CSS 的 `.dsh003-picker-btn-label` 同用此值。 */
export const LABEL_MAX = 150

/** 按钮内部的折叠状态。 */
export interface ButtonCollapse {
  /** 收掉箭头：放不下时第一个让位的纯装饰元素。 */
  compactChevron: boolean
  /** 连模型名一起收掉，只留 logo（与信号格，若有），不留 `V.…` 半截残字。 */
  compactLabel: boolean
}

/** 恒定存在的量宽探针；都绝对定位、从不显隐。 */
export interface CollapseProbes {
  /** 与真实 logo 同尺寸。 */
  logo: React.RefObject<HTMLElement | null>
  /** 信号格总占位宽度（含左右 margin）；无信号格时可不挂载。 */
  signal: React.RefObject<HTMLElement | null>
  /** 箭头图标宽度。真实箭头折叠后宽度为 0，必须单独量一份。 */
  chevron: React.RefObject<HTMLElement | null>
}

const widthOf = (element: HTMLElement | null): number | null =>
  element === null ? null : element.getBoundingClientRect().width

/**
 * 找到 composer 那一行：从按钮往上，第一个 `container-type: inline-size` 的祖先。
 * 这正是宿主用来判定换行、也是 `cqw` 所指向的元素。
 */
function findRow(button: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = button.parentElement
  while (node !== null) {
    if (window.getComputedStyle(node).containerType === 'inline-size') return node
    node = node.parentElement
  }
  return null
}

/**
 * 这一行留给按钮的宽度：行可用宽度 − 除按钮以外的实际占位 − 间距。
 *
 * 把「包含按钮的那个子项」的宽度减去按钮自身宽度，因此结果与按钮此刻多宽无关
 * ——这是判定不抖动的前提。
 */
function measureAvailableWidth(row: HTMLElement, button: HTMLElement): number | null {
  const style = window.getComputedStyle(row)
  const padding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
  const gap = Number.parseFloat(style.columnGap) || 0
  const total = row.clientWidth - padding
  if (total <= 0) return null
  const buttonWidth = button.getBoundingClientRect().width
  let used = 0
  let count = 0
  for (const child of Array.from(row.children)) {
    let width = child.getBoundingClientRect().width
    if (child.contains(button)) width = Math.max(0, width - buttonWidth)
    if (width > 0) {
      used += width
      count += 1
    }
  }
  used += Math.max(0, count - 1) * gap
  return Math.max(0, Math.min(total - used - 1, total))
}

/**
 * 实测按钮内部是否放得下，并按顺序折叠（先收箭头，再整块收模型名）。
 *
 * @param buttonRef - 按钮本身，用于找所属行、读内边距与列间距。
 * @param probes - 量宽探针。
 * @param hasSignal - 当前模型是否显示思考强度信号格。
 * @param deps - 触发重新测量的值：模型名 / 信号格档位数变化时重算。
 */
export function useButtonCollapse(
  buttonRef: React.RefObject<HTMLElement | null>,
  probes: CollapseProbes,
  hasSignal: boolean,
  deps: readonly unknown[],
): ButtonCollapse {
  const [collapse, setCollapse] = React.useState<ButtonCollapse>({
    compactChevron: false,
    compactLabel: false,
  })

  React.useLayoutEffect(() => {
    let row: HTMLElement | null = null
    let lastMax = ''

    const measure = (): void => {
      const button = buttonRef.current
      if (button === null) return
      if (row === null || !row.isConnected) row = findRow(button)
      if (row === null) return

      const available = measureAvailableWidth(row, button)
      if (available === null) return

      const cap = Math.min(ABSOLUTE_CAP, available, Math.max(MIN_CAP, available * AVAILABLE_SHARE))
      const nextMax = `${cap}px`
      if (lastMax !== nextMax) {
        lastMax = nextMax
        button.style.setProperty('--dsh003-max', nextMax)
      }

      const style = window.getComputedStyle(button)
      const padding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
      const gap = Number.parseFloat(style.columnGap) || 0
      const logo = widthOf(probes.logo.current)
      const chevron = widthOf(probes.chevron.current)
      const signal = hasSignal ? widthOf(probes.signal.current) : 0
      if (logo === null || chevron === null || (hasSignal && signal === null)) return

      const base = padding + logo
      const signalWidth = signal ?? 0

      // 有信号格时四项（logo | 名字 | 信号格 | 箭头 → 3 个间距），无信号格时三项（2 个间距）。
      const neededWithChevron = base + gap * (hasSignal ? 3 : 2) + signalWidth + chevron + MIN_LABEL_ROOM
      const compactChevron = neededWithChevron > cap

      // 箭头收掉后：名字能分到的剩余空间。
      const labelRoom = cap - base - gap * (hasSignal ? 2 : 1) - signalWidth
      const compactLabel = labelRoom < MIN_LABEL_ROOM

      setCollapse(previous =>
        previous.compactChevron === compactChevron && previous.compactLabel === compactLabel
          ? previous
          : { compactChevron, compactLabel })
    }

    measure()
    const observer = new ResizeObserver(measure)
    const button = buttonRef.current
    if (button !== null) {
      observer.observe(button)
      const owner: HTMLElement | null = row ?? findRow(button)
      if (owner !== null) observer.observe(owner)
    }
    const fonts = document.fonts
    if (fonts !== undefined) {
      fonts.ready.then(measure).catch(() => { /* 字体接口不可用时忽略 */ })
    }
    return () => { observer.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return collapse
}
