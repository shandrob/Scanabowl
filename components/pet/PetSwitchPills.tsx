"use client";

import Link from "next/link";
import { useLang, useT } from "@/components/i18n/DictionaryProvider";
import { IconPaw } from "@/components/ui/Icons";
import { localePath } from "@/lib/i18n/config";
import type { PetProfile } from "@/lib/scoring/types";

interface PetSwitchPillsProps {
  pets: PetProfile[];
  activeId?: string | null;
  onSelect: (id: string) => void;
  showManageLink?: boolean;
  className?: string;
}

/**
 * Compact 1-tap pill bar for switching between saved pet profiles inline.
 */
export function PetSwitchPills({
  pets,
  activeId,
  onSelect,
  showManageLink = false,
  className = "",
}: PetSwitchPillsProps) {
  const t = useT();
  const lang = useLang();

  if (pets.length <= 1) return null;

  return (
    <div role="group" aria-label={t("nav.switchPet")} className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {pets.map((p) => {
        const isSelected = p.id === activeId;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(p.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-sans text-xs font-medium transition ${
              isSelected
                ? "border-brand bg-brand text-white shadow-sm"
                : "border-line bg-cream text-ink-soft hover:border-brand-mid hover:text-ink"
            }`}
          >
            <IconPaw className={`h-3 w-3 shrink-0 ${isSelected ? "text-white" : "text-brand"}`} />
            <span className="max-w-[14ch] truncate">{p.name}</span>
          </button>
        );
      })}
      {showManageLink && (
        <Link
          href={localePath(lang, "/my-pet")}
          className="inline-flex items-center rounded-full border border-dashed border-line px-2.5 py-1 font-sans text-xs font-medium text-ink-soft transition hover:border-brand-mid hover:text-brand-deep"
        >
          {t("personal.editPets")}
        </Link>
      )}
    </div>
  );
}
