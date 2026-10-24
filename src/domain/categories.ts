import { type Category } from './model';
export const CATEGORIES = [
  { id: 'strength', name: 'Strength', icon: '💪', color: '#FFB994' },
  { id: 'intelligence', name: 'Intelligence', icon: '💡', color: '#FFE08A' },
  { id: 'focus', name: 'Focus', icon: '📖', color: '#409BC4' },
  { id: 'discipline', name: 'Discipline', icon: '🛡️', color: '#BEB0FF' },
] as const;
export const CATEGORY_PALETTE = [
  { color: '#FFB994', name: 'Orange' }, { color: '#FFE08A', name: 'Yellow' },
  { color: '#409BC4', name: 'Blue' }, { color: '#BEB0FF', name: 'Purple' },
  { color: '#80FFE8', name: 'Mint' }, { color: '#FFA9CE', name: 'Pink' },
];
export const CATEGORY_COLORS = CATEGORY_PALETTE.map(option => option.color);
// Keep previously saved custom colors valid without changing user data.
export const AVAILABLE_CATEGORY_COLORS = [...CATEGORY_COLORS, '#4591F5', '#668CF5', '#7B8FB6', '#2671CB', '#757BC4', '#A9C7FF'];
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
