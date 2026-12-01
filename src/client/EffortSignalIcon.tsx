/**
 * 触发按钮的思考强度信号格图标。
 *
 * - 格数按模型实际有效思考档位数动态绘制（圆角胶囊柱，由左至右递增）。
 * - 配色走低调灰白明暗对比（色值由 picker.css.ts 中的 DSH 语义令牌控制）。
 * - 关闭思考态（off=true）：全灰空信号 + 约 45° 收紧斜杠，并用 SVG `<mask>`
 *   在柱子上裁出透明断口，在透明底、悬停底与深浅色主题下均无色差。
 */
import * as React from 'react'

const BAR_WIDTH = 2
const BAR_GAP = 1.5
const ICON_HEIGHT = 11
const SLASH_STROKE_WIDTH = 1.15
const MASK_STROKE_WIDTH = SLASH_STROKE_WIDTH + 1.6

/** 按总柱数给出每根柱子的像素高度（由矮到高，封顶 11px）。 */
export function signalBarHeights(total: number): number[] {
  if (total <= 0) return []
  if (total === 1) return [10]
  if (total === 2) return [6, 11]
  if (total === 3) return [5, 8, 11]
  if (total === 4) return [4.5, 6.7, 8.8, 11]
  const minH = 3.5
  const maxH = ICON_HEIGHT
  return Array.from({ length: total }, (_, index) =>
    Number((minH + ((maxH - minH) * index) / (total - 1)).toFixed(2)),
  )
}

/** 信号格 SVG 的像素宽度；单柱关闭态保留最小宽度以免斜杠溢出挤到相邻元素。 */
export function signalIconWidth(total: number, off: boolean): number {
  if (total <= 0) return 0
  const raw = Number((total * BAR_WIDTH + Math.max(0, total - 1) * BAR_GAP).toFixed(2))
  return off && total === 1 ? Math.max(raw, 8) : raw
}

export interface EffortSignalIconProps {
  /** 有效档位数（柱子根数）。 */
  total: number
  /** 点亮的柱子数（0..total）。 */
  active: number
  /** 当前是否为关闭思考态。 */
  off: boolean
  /** 读屏文本（已按当前语言翻译的档位名）。 */
  label: string
}

export function EffortSignalIcon({ total, active, off, label }: EffortSignalIconProps): React.ReactNode {
  const maskId = React.useId()
  if (total <= 0) return null

  const heights = signalBarHeights(total)
  const rawWidth = Number((total * BAR_WIDTH + Math.max(0, total - 1) * BAR_GAP).toFixed(2))
  const svgWidth = signalIconWidth(total, off)
  const offsetX = Number(((svgWidth - rawWidth) / 2).toFixed(2))

  // 收紧 45° 居中斜杠：不随 2/3/4/5 档被拉扁，也不伸出 11px 高度盒外悬空。
  const spanX = Math.min(Math.max(svgWidth - 0.8, 6.4), 9.2)
  const cx = svgWidth / 2
  const x1 = Number((cx - spanX / 2).toFixed(2))
  const x2 = Number((cx + spanX / 2).toFixed(2))
  const y1 = 2.4
  const y2 = 10.4

  const bars = heights.map((height, index) => {
    const x = Number((offsetX + index * (BAR_WIDTH + BAR_GAP)).toFixed(2))
    const y = Number((ICON_HEIGHT - height).toFixed(2))
    const lit = !off && index < active
    return (
      <rect
        key={index}
        className="dsh003-picker-signal-bar"
        data-active={lit ? 'true' : 'false'}
        x={x}
        y={y}
        width={BAR_WIDTH}
        height={height}
        rx={1}
      />
    )
  })

  return (
    <span
      className="dsh003-picker-effort-signal"
      role="img"
      aria-label={label}
      data-total={total}
      data-active={off ? 0 : active}
      data-off={off ? 'true' : 'false'}
    >
      <svg
        aria-hidden="true"
        width={svgWidth}
        height={ICON_HEIGHT}
        viewBox={`0 0 ${svgWidth} ${ICON_HEIGHT}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        {off && (
          <defs>
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x={-4}
              y={-4}
              width={svgWidth + 8}
              height={ICON_HEIGHT + 8}
            >
              <rect x={-4} y={-4} width={svgWidth + 8} height={ICON_HEIGHT + 8} fill="white" />
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="black"
                strokeWidth={MASK_STROKE_WIDTH}
                strokeLinecap="round"
              />
            </mask>
          </defs>
        )}
        <g mask={off ? `url(#${maskId})` : undefined}>{bars}</g>
        {off && (
          <line
            className="dsh003-picker-signal-slash"
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            strokeWidth={SLASH_STROKE_WIDTH}
            strokeLinecap="round"
          />
        )}
      </svg>
    </span>
  )
}
