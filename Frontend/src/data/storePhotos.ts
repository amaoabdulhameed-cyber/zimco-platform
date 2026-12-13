import storeShelvesImg from '../assets/images/zimco_store_shelves_1789337154913.jpg';
import storeGrainsImg from '../assets/images/zimco_store_grains_1789337166669.jpg';
import storeCartonsImg from '../assets/images/zimco_store_cartons_1789337179000.jpg';
import storeOilsImg from '../assets/images/zimco_store_oils_1789337193652.jpg';

export interface StorePhoto {
  id: string;
  title: string;
  category: string;
  description: string;
  alt: string;
  src: string;
}

export const ZIMCO_STORE_PHOTOS: StorePhoto[] = [
  {
    id: 'shelves',
    title: 'Cooperative Commodity Shelves',
    category: 'Store Inventory',
    description: 'Shelves stocked with Indomie noodles cartons, Three Crowns milk, beans & grains in transparent packs, Mama Gold rice, and cooking oils.',
    alt: 'Shelves of Indomie noodles, semovita, milk, grains, and cooking oil at the ZIMCO cooperative store',
    src: storeShelvesImg
  },
  {
    id: 'grains',
    title: 'Rice, Semovita & Pure Vegetable Oil',
    category: 'Grains & Cooking Staples',
    description: 'Stacked bags of Golden Penny Semovita, Mama Gold fine white rice sacks, and Laziz pure vegetable oil.',
    alt: 'Stacked sacks of Golden Penny Semovita, Mama Gold rice, and Laziz cooking oil at the ZIMCO store',
    src: storeGrainsImg
  },
  {
    id: 'cartons',
    title: 'Bulk Cartons & Provisions Delivery',
    category: 'Wholesale Stock',
    description: 'Wholesale delivery stock including Dano Cool Cow milk powder, Laziz soya oil cartons, Good Mama seasonings, and Klin & Viva detergents.',
    alt: 'Wholesale cartons of Dano Cool Cow milk powder, cooking oil, seasonings, and detergents at ZIMCO commodity depot',
    src: storeCartonsImg
  },
  {
    id: 'oils',
    title: 'Palm & Vegetable Oils by the Litre',
    category: 'Decanted Oils & Kegs',
    description: 'Tiers of bottled red palm oil, pure groundnut oil, and 25-litre heavy-duty yellow kegs sold by volume.',
    alt: 'Decanted bottles of palm oil and vegetable oil on wooden racks alongside bulk yellow jerry cans at ZIMCO',
    src: storeOilsImg
  }
];
