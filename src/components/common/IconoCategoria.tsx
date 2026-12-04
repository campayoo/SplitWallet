/**
 * IconoCategoria — pinta el icono Lucide guardado por nombre en cada categoría.
 * ICONOS_DISPONIBLES alimenta el selector de iconos al crear categorías.
 */
import {
  Utensils, ShoppingCart, Car, Sparkles, House, HeartPulse, Tv, ShoppingBag, CircleDot, Briefcase, Zap, Tag, Gift,
  PiggyBank, CircleDollarSign, Dumbbell, GraduationCap, Plane, Award, Coffee, Beer, Pizza, Bus, TrainFront, Fuel, Bike,
  Smartphone, Laptop, Gamepad2, Music2, Film, Book, Shirt, Scissors, Dog, Baby, Pill, Stethoscope, Wifi, Lightbulb,
  Droplets, Wrench, Building, Landmark, Wallet, CreditCard, Ticket, TreePalm, Hotel, Camera, Heart, Star, Trophy,
  Package, Store, Receipt, Banknote, TrendingUp, HandCoins, type LucideIcon,
} from 'lucide-react'

export const ICONOS_DISPONIBLES: Record<string, LucideIcon> = {
  Utensils, ShoppingCart, Car, Sparkles, Home: House, HeartPulse, Tv, ShoppingBag, CircleDot, Briefcase, Zap, Tag, Gift,
  PiggyBank, Dumbbell, GraduationCap, Plane, Award, Coffee, Beer, Pizza, Bus, TrainFront, Fuel, Bike, Smartphone, Laptop,
  Gamepad2, Music2, Film, Book, Shirt, Scissors, Dog, Baby, Pill, Stethoscope, Wifi, Lightbulb, Droplets, Wrench,
  Building2: Building, Landmark, Wallet, CreditCard, Ticket, TreePalm, Hotel, Camera, Heart, Star, Trophy, Package, Store,
  Receipt, Banknote, TrendingUp, HandCoins,
}

interface IconoCategoriaProps {
  nombre: string
  size?: number
  className?: string
  color?: string
}

export function IconoCategoria({ nombre, size = 20, className = '', color }: IconoCategoriaProps) {
  const Componente = ICONOS_DISPONIBLES[nombre] || CircleDollarSign
  return <Componente size={size} className={className} style={color ? { color } : undefined} aria-hidden />
}

/** Cuadradito de color con el icono de la categoría */
export function ChipCategoria({ icono, color, tam = 42 }: { icono: string; color: string; tam?: number }) {
  return (
    <span
      className="inline-grid place-items-center shrink-0"
      style={{ width: tam, height: tam, borderRadius: tam * 0.32, background: `${color}1f` }}
    >
      <IconoCategoria nombre={icono} size={tam * 0.48} color={color} />
    </span>
  )
}
