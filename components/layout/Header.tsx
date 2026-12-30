"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SearchBox } from "@/components/foods/SearchBox";
import { useLang, useT } from "@/components/i18n/DictionaryProvider";
import { IconChevron, IconGlobe, IconMenu, IconPaw, IconSearch, IconX } from "@/components/ui/Icons";
import { PetSwitchPills } from "@/components/pet/PetSwitchPills";
import { LOCALES, LOCALE_COOKIE, LOCALE_NAMES, localePath, stripLocale } from "@/lib/i18n/config";
import { speciesLabel } from "@/lib/labels";
import { usePets } from "@/lib/pets/store";

function rememberLanguage(l: string) {
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax${secure}`;
}

const NAV = [
  { href: "/foods", key: "nav.foods" },
  { href: "/compare", key: "nav.compare" },
  { href: "/how-we-score", key: "nav.howWeScore" },
  { href: "/blog", key: "nav.blog" },
] as const;

const MOBILE_NAV = [
  { href: "/foods", key: "nav.foods" },
  { href: "/best", key: "nav.best" },
  { href: "/compare", key: "nav.compare" },
  { href: "/my-pet", key: "nav.myPet" },
  { href: "/blog", key: "nav.blog" },
  { href: "/how-we-score", key: "nav.howWeScore" },
] as const;

export function Header() {
  const t = useT();
  const lang = useLang();
  const pathname = usePathname();
  const rest = stripLocale(pathname);
  const { pets, active, setActive } = usePets();
  // the mobile menu closes by itself when the page changes: remember *where* it was opened
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const [searchOpen, setSearchOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [petOpen, setPetOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);
  const petRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && searchOpen) setSearchOpen(false);
      if (
        e.key === "/" &&
        !searchOpen &&
        !["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement | null)?.tagName ?? "")
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [searchOpen]);
  useEffect(() => {
    if (!langOpen && !petOpen) return;
    const close = (e: MouseEvent) => {
      const target = e.target as Node;
      if (langOpen && !langRef.current?.contains(target)) setLangOpen(false);
      if (petOpen && !petRef.current?.contains(target)) setPetOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLangOpen(false);
        setPetOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [langOpen, petOpen]);

  const isActive = (href: string) => rest === href || rest.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6 lg:grid lg:h-[84px] lg:grid-cols-[1fr_auto_1fr] lg:px-14">
        <nav aria-label={t("nav.main")} className="hidden items-center gap-7 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={localePath(lang, n.href)}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`whitespace-nowrap pb-0.5 font-sans text-[15px] font-semibold transition-colors hover:text-ink ${
                isActive(n.href) ? "border-b-2 border-brand text-ink" : "text-ink-soft"
              }`}
            >
              {t(n.key)}
            </Link>
          ))}
        </nav>

        <Link href={localePath(lang)} className="flex shrink-0 items-center gap-2 sm:gap-2.5 lg:justify-center" aria-label="ScanABowl">
          <Image src="/logo.png" alt="" width={40} height={40} className="h-8 w-8 shrink-0 rounded-md sm:h-9 sm:w-9 lg:h-11 lg:w-11" priority />
          <span className="whitespace-nowrap font-display text-[17px] font-extrabold tracking-[-0.03em] text-brand-deep sm:text-xl lg:text-2xl">ScanABowl</span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2.5 lg:justify-end">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t("nav.quickSearch")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-transparent text-ink-soft transition hover:border-ink hover:text-ink sm:h-10 sm:w-10"
          >
            <IconSearch className="h-4 w-4" />
          </button>

          <div ref={langRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setLangOpen((v) => !v);
                setPetOpen(false);
              }}
              aria-haspopup="menu"
              aria-expanded={langOpen}
              aria-label={t("nav.language")}
              className="inline-flex h-9 items-center gap-0.5 rounded-md px-1.5 font-sans text-xs font-semibold text-ink-soft transition hover:text-ink sm:h-10 sm:gap-1 sm:px-2 sm:text-sm"
            >
              <IconGlobe className="hidden h-4 w-4 text-ink-faint sm:block" />
              <span className="uppercase">{lang}</span>
              <IconChevron className={`h-3 w-3 transition-transform sm:h-3.5 sm:w-3.5 ${langOpen ? "rotate-180" : ""}`} />
            </button>
            {langOpen && (
              <ul role="menu" className="absolute right-0 mt-2 w-44 divide-y divide-line overflow-hidden rounded-md border border-line bg-paper py-1 shadow-lift">
                {LOCALES.map((l) => (
                  <li key={l} role="none">
                    <Link
                      role="menuitem"
                      href={localePath(l, rest === "/" ? "" : rest)}
                      hrefLang={l}
                      lang={l}
                      onClick={() => rememberLanguage(l)}
                      className={`flex items-center justify-between px-4 py-2 font-sans text-sm hover:bg-cream ${l === lang ? "font-semibold text-brand-deep" : "text-ink"}`}
                    >
                      <span>{LOCALE_NAMES[l]}</span>
                      {l === lang && <span aria-hidden>✓</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {pets.length > 1 && active ? (
            <div ref={petRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setPetOpen((v) => !v);
                  setLangOpen(false);
                }}
                aria-haspopup="menu"
                aria-expanded={petOpen}
                aria-label={t("nav.switchPet")}
                title={active.name}
                className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-md bg-brand px-2 font-sans text-sm font-semibold text-[#F7F4EA] transition hover:bg-brand-deep sm:h-10 sm:gap-1.5 sm:px-4"
              >
                <IconPaw className="h-4 w-4 shrink-0" />
                <span className="hidden max-w-[9ch] truncate sm:inline">{active.name}</span>
                <IconChevron className={`h-3 w-3 shrink-0 transition-transform sm:h-3.5 sm:w-3.5 ${petOpen ? "rotate-180" : ""}`} />
              </button>
              {petOpen && (
                <ul role="menu" className="absolute right-0 mt-2 w-56 divide-y divide-line overflow-hidden rounded-md border border-line bg-paper py-1 shadow-lift">
                  {pets.map((p) => {
                    const isCurrent = p.id === active.id;
                    return (
                      <li key={p.id} role="none">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setActive(p.id);
                            setPetOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left font-sans text-sm hover:bg-cream ${
                            isCurrent ? "bg-stone/60 font-semibold text-brand-deep" : "text-ink"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate">{p.name}</span>
                            <span className="block text-xs font-normal text-ink-soft">
                              {speciesLabel(t, p.species)} · {p.weightKg} kg
                            </span>
                          </span>
                          {isCurrent && <span aria-hidden>✓</span>}
                        </button>
                      </li>
                    );
                  })}
                  <li role="none">
                    <Link
                      role="menuitem"
                      href={localePath(lang, "/my-pet")}
                      onClick={() => setPetOpen(false)}
                      className="flex items-center justify-between bg-cream px-4 py-2.5 font-sans text-xs font-semibold text-brand hover:bg-stone"
                    >
                      <span>{t("personal.editPets")}</span>
                      <span aria-hidden>→</span>
                    </Link>
                  </li>
                </ul>
              )}
            </div>
          ) : (
            <Link
              href={localePath(lang, "/my-pet")}
              aria-label={active ? t("nav.petNamed", { name: active.name }) : t("nav.addPet")}
              className={`items-center gap-2 whitespace-nowrap rounded-md bg-brand px-2.5 font-sans text-sm font-semibold text-[#F7F4EA] transition hover:bg-brand-deep sm:h-10 sm:px-4 ${
                active ? "inline-flex h-9" : "hidden h-10 sm:inline-flex"
              }`}
            >
              <IconPaw className="h-4 w-4" />
              {active ? (
                <span className="hidden max-w-[9ch] truncate sm:inline">{active.name}</span>
              ) : (
                <span>{t("nav.addPet")}</span>
              )}
            </Link>
          )}

          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-transparent text-ink sm:h-10 sm:w-10 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? t("nav.close") : t("nav.menu")}
            onClick={() => setOpenAt(open ? null : pathname)}
          >
            {open ? <IconX /> : <IconMenu />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label={t("nav.main")} className="border-t border-line bg-cream px-4 pb-5 pt-2 lg:hidden">
          <ul className="divide-y divide-line">
            {MOBILE_NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={localePath(lang, n.href)}
                  aria-current={isActive(n.href) ? "page" : undefined}
                  className={`block py-3 font-sans text-base font-semibold ${isActive(n.href) ? "text-brand" : "text-ink"}`}
                >
                  {t(n.key)}
                </Link>
              </li>
            ))}
            <li className="space-y-2.5 pt-3">
              {pets.length > 1 && <PetSwitchPills pets={pets} activeId={active?.id} onSelect={setActive} />}
              <Link href={localePath(lang, "/my-pet")} className="flex items-center gap-2 rounded-md bg-brand px-4 py-3 font-sans font-semibold text-[#F7F4EA]">
                <IconPaw className="h-4 w-4" />
                {active ? t("nav.petNamed", { name: active.name }) : t("nav.addPet")}
              </Link>
            </li>
          </ul>
        </nav>
      )}

      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("nav.quickSearch")}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-20 sm:pt-24"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-line bg-cream p-5 shadow-lift sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-lg font-semibold text-brand-deep">{t("nav.quickSearch")}</p>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label={t("common.close")}
                className="rounded-lg border border-line bg-paper p-1.5 text-ink-soft hover:text-ink"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>
            <SearchBox size="md" autoFocus onNavigate={() => setSearchOpen(false)} />
          </div>
        </div>
      )}
    </header>
  );
}
