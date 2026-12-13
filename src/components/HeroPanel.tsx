import type { ReactNode } from 'react'
import heroImage from '../assets/hero.webp'

/** The soft green light is a small image. Drawing it live with blur filters made slower devices stutter. */
export function HeroPanel({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative overflow-hidden rounded-b-[2rem] bg-[#c4f2d4] bg-cover bg-center lg:mx-4 lg:mt-4 lg:rounded-[2.5rem]"
      style={{ backgroundImage: `url(${heroImage})` }}
    >
      <div className="mx-auto max-w-[1240px] px-4 lg:px-8">{children}</div>
    </div>
  )
}
