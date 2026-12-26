import {
  BookOpen,
  Briefcase,
  CheckSquare,
  Gift,
  Heart,
  Home,
  List,
  MapPin,
  Plane,
  ShoppingCart,
  Tv,
  Utensils,
} from 'lucide-react';

interface ListIconProps {
  name: string;
  className?: string;
}

export function ListIcon({ name, className = 'w-5 h-5' }: ListIconProps) {
  switch (name) {
    case 'shopping-cart':
      return <ShoppingCart className={className} />;
    case 'check-square':
      return <CheckSquare className={className} />;
    case 'map-pin':
      return <MapPin className={className} />;
    case 'tv':
      return <Tv className={className} />;
    case 'book-open':
      return <BookOpen className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'gift':
      return <Gift className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    default:
      return <List className={className} />;
  }
}
