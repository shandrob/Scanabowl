export interface BadgePartner {
  brandSlug: string;
  year: number;
  active: boolean;
}

/**
 * Approved brands allowed to embed live ScanABowl Score Badges from /api/badge/[slug].
 * Unauthorized brands or products scoring below 75 return 404.
 */
export const BADGE_PARTNERS: Record<string, BadgePartner> = {
  "herzblut-tiernahrung": {
    brandSlug: "herzblut-tiernahrung",
    year: 2027,
    active: true,
  },
};

export function getBadgePartner(brandSlug: string): BadgePartner | null {
  const p = BADGE_PARTNERS[brandSlug];
  return p?.active ? p : null;
}
