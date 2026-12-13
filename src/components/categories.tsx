import {
  BookOpen,
  BriefcaseBusiness,
  Bus,
  Clapperboard,
  Gift,
  Shapes,
  ShoppingBag,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { OUT_CATEGORIES } from '../types/finance.ts'
import { cn } from './ui.tsx'

const ICONS: Record<string, LucideIcon> = {
  'Pocket Money': Wallet,
  'Gift/Allowance': Gift,
  'Side Hustle': BriefcaseBusiness,
  'Food & Snacks': Utensils,
  Travel: Bus,
  'Books & Study': BookOpen,
  Entertainment: Clapperboard,
  Shopping: ShoppingBag,
  Other: Shapes,
}

/** Checked for colour-blind separation between neighbours, in `OUT_CATEGORIES` order. */
const COLORS: Record<string, string> = {
  'Food & Snacks': '#f47230',
  Travel: '#257de0',
  'Books & Study': '#00b894',
  Entertainment: '#f2a600',
  Shopping: '#ee7fac',
  Other: '#94a3b8',
}

export const colorOf = (category: string) => COLORS[category] ?? COLORS.Other

/** Chart order is fixed, so a category keeps its neighbours and colour as amounts change. */
export const chartOrder = (category: string) => (OUT_CATEGORIES as readonly string[]).indexOf(category)

export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const Icon = ICONS[category] ?? Shapes
  return <Icon aria-hidden className={cn('size-4', className)} />
}
