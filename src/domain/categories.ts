import { type Category } from './model';
export const CATEGORIES = [
  { id: 'strength', name: 'Strength', icon: '💪', color: '#FFB994' },
  { id: 'intelligence', name: 'Intelligence', icon: '💡', color: '#FFE08A' },
  { id: 'focus', name: 'Focus', icon: '📖', color: '#A9C7FF' },
  { id: 'discipline', name: 'Discipline', icon: '🛡️', color: '#BEB0FF' },
] as const;
export const CATEGORY_COLORS = ['#FFB994', '#FFE08A', '#A9C7FF', '#BEB0FF', '#80FFE8', '#FFA9CE'];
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
