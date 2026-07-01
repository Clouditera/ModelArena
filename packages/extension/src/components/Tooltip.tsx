import React, { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom'

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right'

interface TooltipProps {
  label: ReactNode
  placement?: TooltipPlacement
  disabled?: boolean
  children: ReactNode
  /** 应用到包裹 span 上的样式，默认 inline-flex，可覆盖以适应 flex 布局中的 flex:1 等场景 */
  style?: CSSProperties
  /** 相对触发元素的额外偏移，正值远离触发元素 */
  offset?: number
  /** 气泡最大宽度，超出后允许换行 */
  maxWidth?: number
}

const BUBBLE_BG = 'rgba(15,22,38,.92)'
const GAP = 10

export default function Tooltip({
  label,
  placement = 'top',
  disabled = false,
  children,
  style,
  offset = GAP,
  maxWidth,
}: TooltipProps) {
  const wrapRef = useRef<HTMLSpanElement>(null)
  const [hover, setHover] = useState(false)
  const [visible, setVisible] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  const show = hover && !disabled && label !== undefined && label !== null && label !== ''

  const measure = () => {
    const el = wrapRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    switch (placement) {
      case 'bottom':
        setPos({ top: r.bottom + offset, left: r.left + r.width / 2 })
        break
      case 'left':
        setPos({ top: r.top + r.height / 2, left: r.left - offset })
        break
      case 'right':
        setPos({ top: r.top + r.height / 2, left: r.right + offset })
        break
      case 'top':
      default:
        setPos({ top: r.top - offset, left: r.left + r.width / 2 })
    }
  }

  useEffect(() => {
    if (!show) {
      // 触发退出动画
      setVisible(false)
      return
    }
    measure()
    // 触发进入动画
    const id = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, placement, offset])

  // hover 时若窗口滚动/尺寸变化，重新测量
  useEffect(() => {
    if (!show) return
    const onScroll = () => measure()
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, placement, offset])

  return (
    <span
      ref={wrapRef}
      style={{ display: 'inline-flex', verticalAlign: 'middle', ...style }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      {children}
      {show && pos && ReactDOM.createPortal(
        <TooltipBubble label={label} placement={placement} pos={pos} visible={visible} maxWidth={maxWidth} />,
        document.body,
      )}
    </span>
  )
}

function TooltipBubble({
  label,
  placement,
  pos,
  visible,
  maxWidth,
}: {
  label: ReactNode
  placement: TooltipPlacement
  pos: { top: number; left: number }
  visible: boolean
  maxWidth?: number
}) {
  // 根据 placement 计算气泡自身的位移（用于让气泡贴合触发元素）
  let transformOrigin = 'center bottom'
  let baseTransform = ''
  let enterOffset = ''
  switch (placement) {
    case 'top':
      // 气泡底部对齐 pos.top（触发元素上边缘上方 offset）
      baseTransform = 'translate(-50%, -100%)'
      enterOffset = 'translateY(4px)'
      transformOrigin = 'center bottom'
      break
    case 'bottom':
      baseTransform = 'translate(-50%, 0)'
      enterOffset = 'translateY(-4px)'
      transformOrigin = 'center top'
      break
    case 'left':
      baseTransform = 'translate(-100%, -50%)'
      enterOffset = 'translateX(4px)'
      transformOrigin = 'right center'
      break
    case 'right':
      baseTransform = 'translate(0, -50%)'
      enterOffset = 'translateX(-4px)'
      transformOrigin = 'left center'
      break
  }

  const tail = getTailStyle(placement)

  return (
    <div
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        transform: visible ? baseTransform : `${baseTransform} ${enterOffset}`,
        opacity: visible ? 1 : 0,
        pointerEvents: 'none',
        transition: 'opacity .15s ease, transform .15s ease',
        transformOrigin,
        zIndex: 10000,
        background: BUBBLE_BG,
        color: '#fff',
        fontSize: 12,
        fontWeight: 500,
        padding: '6px 10px',
        borderRadius: 8,
        whiteSpace: maxWidth ? 'normal' : 'nowrap',
        maxWidth: maxWidth,
        wordBreak: maxWidth ? 'break-word' : undefined,
        boxShadow: '0 6px 18px -8px rgba(15,22,38,.4)',
      }}
    >
      {label}
      <span style={tail} />
    </div>
  )
}

function getTailStyle(placement: TooltipPlacement): CSSProperties {
  const size = 6
  const base: CSSProperties = {
    position: 'absolute',
    width: 0,
    height: 0,
  }
  switch (placement) {
    case 'top':
      return {
        ...base,
        top: '100%',
        left: '50%',
        transform: 'translateX(-50%)',
        borderLeft: `${size}px solid transparent`,
        borderRight: `${size}px solid transparent`,
        borderTop: `${size}px solid ${BUBBLE_BG}`,
      }
    case 'bottom':
      return {
        ...base,
        bottom: '100%',
        left: '50%',
        transform: 'translateX(-50%)',
        borderLeft: `${size}px solid transparent`,
        borderRight: `${size}px solid transparent`,
        borderBottom: `${size}px solid ${BUBBLE_BG}`,
      }
    case 'left':
      return {
        ...base,
        left: '100%',
        top: '50%',
        transform: 'translateY(-50%)',
        borderTop: `${size}px solid transparent`,
        borderBottom: `${size}px solid transparent`,
        borderLeft: `${size}px solid ${BUBBLE_BG}`,
      }
    case 'right':
      return {
        ...base,
        right: '100%',
        top: '50%',
        transform: 'translateY(-50%)',
        borderTop: `${size}px solid transparent`,
        borderBottom: `${size}px solid transparent`,
        borderRight: `${size}px solid ${BUBBLE_BG}`,
      }
  }
}
