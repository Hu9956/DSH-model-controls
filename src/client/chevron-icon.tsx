/**
 * 下拉箭头：统一收口至 @kewen/dsh-ui ChevronDownIcon（24×24 视框、14px → strokeWidth=1.7、1.00px 光学线宽、圆端帽）。
 * 保持导出名 IconChevronDownOutlineRegular 以兼容现有调用方与测试。
 */
import * as React from 'react'
import { ChevronDownIcon } from '@kewen/dsh-ui'

/** 与官方 IconChevronDownOutlineRegular 同 props：size 缺省 14、className 透传。 */
export function IconChevronDownOutlineRegular({ size = 14, className }: { size?: number; className?: string }): React.JSX.Element {
  return <ChevronDownIcon size={size} className={className} inline={false} />
}
