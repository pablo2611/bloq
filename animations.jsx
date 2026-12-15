import React, { useEffect, useRef, useSyncExternalStore } from 'react'
import { motion } from 'motion/react'
import { Box, Image } from 'lucide-react'
const City = React.lazy(() => import('./Diorama').then((module) => ({ default: module.City })))

const ease = [0.22, 1, 0.36, 1]
const settle = { type: 'spring', stiffness: 180, damping: 26, mass: 0.8, restDelta: 0.16, restSpeed: 2 }
const release = { duration: 0.18, ease: [0.4, 0, 0.7, 0.35] }
const lift = { y: -4, scale: 1.035 }
const depth = { y: settle, scale: { duration: 0.26, ease } }
const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
function subscribe(listener) {
  preference.addEventListener('change', listener)
  return () => preference.removeEventListener('change', listener)
}
function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => preference.matches)
}

export function useTransitions() {
  const reduced = useReducedMotion()
  const ready = useRef(false)
  useEffect(() => {
    ready.current = true
  }, [])
  if (reduced) return { content: {}, backdrop: {}, dialog: {} }
  return {
    content: {
      initial: ready.current ? { opacity: 0.86 } : false,
      animate: { opacity: 1 },
      transition: { duration: 0.2, ease },
    },
    backdrop: {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0, transition: release },
      transition: { duration: 0.22, ease },
    },
    dialog: {
      initial: { y: 7, scale: 0.992 },
      animate: { y: 0, scale: 1 },
      exit: { y: 4, scale: 0.997, transition: release },
      transition: { duration: 0.28, ease },
    },
  }
}

export function SceneButton({ src, children, ...props }) {
  const reduced = useReducedMotion()
  return (
    <motion.button {...props} initial={false} whileHover="lift" whileFocus="lift" whileTap="press">
      {reduced ? (
        <img src={src} alt="" />
      ) : (
        <motion.img
          src={src}
          alt=""
          variants={{ lift, press: { y: 0, scale: 0.99, transition: { duration: 0.18, ease } } }}
          transition={depth}
        />
      )}
      {children}
    </motion.button>
  )
}

export function Hero({ children }) {
  const [interactive, toggle] = React.useState(false)
  const panorama = <img className="panorama" fetchPriority="high" src="/city.webp" alt="" />
  return (
    <div className="hero">
      {interactive ? (
        <React.Suspense fallback={panorama}>
          <div className="city">
            <City />
          </div>
        </React.Suspense>
      ) : (
        panorama
      )}
      {children}
      <button className="cityToggle" aria-pressed={interactive} onClick={() => toggle(!interactive)}>
        {interactive ? <Image size={16} /> : <Box size={16} />}
        {interactive ? 'Panorámica' : 'Ciudad 3D'}
      </button>
    </div>
  )
}
