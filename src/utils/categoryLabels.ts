/** Display names used in the main menu, shared so breadcrumbs say the same thing. */
const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  restaurants: 'Halal Restaurants',
  grocery: 'Halal Grocery',
  butchers: 'Halal Butchers',
  schools: 'Islamic Schools',
  clothing: 'Islamic Clothing',
  organizations: 'Muslim Organizations',
};

export function getCategoryDisplayName(category?: string | null): string {
  if (!category) return '';
  return CATEGORY_DISPLAY_NAMES[String(category).trim().toLowerCase()] || String(category);
}
