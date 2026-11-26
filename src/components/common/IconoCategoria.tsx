/**
 * IconoCategoria.tsx
 * Renderiza dinámicamente el icono Lucide correspondiente al nombre guardado
 * en la base de datos para cada categoría.
 */
import {
  Utensils,
  ShoppingCart,
  Car,
  Sparkles,
  Home,
  HeartPulse,
  Tv,
  ShoppingBag,
  CircleDot,
  Briefcase,
  Zap,
  Tag,
  Gift,
  PiggyBank,
  CircleDollarSign,
  type LucideIcon,
} from 'lucide-react'

// Mapa de iconos disponibles por nombre
const ICONOS_MAPA: Record<string, LucideIcon> = {
  Utensils,
  ShoppingCart,
  Car,
  Sparkles,
  Home,
  HeartPulse,
  Tv,
  ShoppingBag,
  CircleDot,
  Briefcase,
  Zap,
  Tag,
  Gift,
  PiggyBank,
}

interface IconoCategoriaProps {
  nombre: string
  size?: number
  className?: string
  color?: string
}

export function IconoCategoria({ nombre, size = 20, className = '', color }: IconoCategoriaProps) {
  const ComponenteIcono = ICONOS_MAPA[nombre] || CircleDollarSign

  return <ComponenteIcono size={size} className={className} style={color ? { color } : undefined} />
}
