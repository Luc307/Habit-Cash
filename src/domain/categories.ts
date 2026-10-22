import { type Category } from './model';
export const CATEGORIES = [
  { id: 'strength', name: 'Strength', icon: 'Biceps', color: '#4591F5' },
  { id: 'intelligence', name: 'Intelligence', icon: 'Lamp', color: '#668CF5' },
  { id: 'focus', name: 'Focus', icon: 'Book', color: '#409BC4' },
  { id: 'discipline', name: 'Discipline', icon: 'Shield', color: '#7B8FB6' },
] as const;
export const CATEGORY_COLORS = ['#4591F5', '#668CF5', '#409BC4', '#7B8FB6', '#2671CB', '#757BC4'];
// Keep previously saved custom colors valid without changing user data.
export const AVAILABLE_CATEGORY_COLORS = [...CATEGORY_COLORS, '#FFB994', '#FFE08A', '#A9C7FF', '#BEB0FF', '#80FFE8', '#FFA9CE'];
export function categoryStyle(category?: Category) {
  const axis = category?.versions.at(-1)?.axis;
  return CATEGORIES[axis === 'Body' ? 0 : axis === 'Mind' ? 1 : axis === 'Life' ? 3 : 2];
}
export function categoryChoices(categories: Category[]) {
  return CATEGORIES.flatMap(style => {
    const category = categories.find(c => categoryStyle(c).id === style.id);
    return category ? [{ ...style, categoryId: category.id }] : [];
  });
}
