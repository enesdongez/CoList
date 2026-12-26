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
} from 'lucide-react-native';

interface ListIconProps {
  name: string;
  color: string;
  size?: number;
}

export function ListIcon({ name, color, size = 20 }: ListIconProps) {
  switch (name) {
    case 'shopping-cart':
      return <ShoppingCart size={size} color={color} />;
    case 'check-square':
      return <CheckSquare size={size} color={color} />;
    case 'map-pin':
      return <MapPin size={size} color={color} />;
    case 'tv':
      return <Tv size={size} color={color} />;
    case 'book-open':
      return <BookOpen size={size} color={color} />;
    case 'home':
      return <Home size={size} color={color} />;
    case 'utensils':
      return <Utensils size={size} color={color} />;
    case 'plane':
      return <Plane size={size} color={color} />;
    case 'gift':
      return <Gift size={size} color={color} />;
    case 'heart':
      return <Heart size={size} color={color} />;
    case 'briefcase':
      return <Briefcase size={size} color={color} />;
    default:
      return <List size={size} color={color} />;
  }
}
