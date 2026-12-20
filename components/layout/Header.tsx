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
    <header className="sticky top-0 z-40 border-b border-line bg-cream/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href={localePath(lang)} className="flex items-center gap-2.5" aria-label="ScanABowl">
          <Image src="/logo.png" alt="" width={36} height={36} className="rounded-lg border border-line" priority />
          <span className="font-display text-xl font-semibold tracking-tight text-brand-deep">ScanABowl</span>
        </Link>

        <nav aria-label={t("nav.main")} className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={localePath(lang, n.href)}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-3 py-2 font-sans text-[0.95rem] font-medium transition-colors hover:bg-brand-soft hover:text-brand-deep ${
                isActive(n.href) ? "bg-brand-soft font-semibold text-brand-deep" : "text-ink-soft"
              }`}
            >
              {t(n.key)}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t("nav.quickSearch")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 font-sans text-sm font-medium text-ink-soft shadow-sm transition hover:border-brand-mid hover:text-brand-deep sm:px-3"
          >
            <IconSearch className="h-4 w-4 text-brand" />
            <span className="hidden xl:inline">{t("search.button")}</span>
          </button>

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
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-brand-soft px-2.5 font-sans text-sm font-medium text-brand-deep transition hover:border-brand-mid sm:px-3.5"
              >
                <IconPaw className="h-4 w-4 shrink-0 text-brand" />
                <span className="hidden max-w-[9ch] truncate sm:inline">{active.name}</span>
                <IconChevron className={`h-3.5 w-3.5 shrink-0 transition-transform ${petOpen ? "rotate-180" : ""}`} />
              </button>
              {petOpen && (
                <ul role="menu" className="absolute right-0 mt-2 w-56 divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper py-1 shadow-lift">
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
                          className={`flex w-full items-center justify-between gap-2 px-4 py-2 text-left font-sans text-sm hover:bg-brand-soft ${
                            isCurrent ? "bg-brand-soft/50 font-semibold text-brand-deep" : "text-ink"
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
                      className="flex items-center justify-between bg-cream/60 px-4 py-2 font-sans text-xs font-semibold text-brand hover:bg-brand-soft"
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
              className={`items-center gap-2 whitespace-nowrap rounded-full border border-line bg-brand-soft px-2.5 py-1.5 font-sans text-sm font-medium text-brand-deep transition hover:border-brand-mid sm:px-3.5 ${
                active ? "inline-flex h-9" : "hidden sm:inline-flex"
              }`}
            >
              <IconPaw className="h-4 w-4 text-brand" />
              {active ? (
                <span className="hidden max-w-[9ch] truncate sm:inline">{active.name}</span>
              ) : (
                <span>{t("nav.addPet")}</span>
              )}
            </Link>
          )}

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
              className="inline-flex h-9 items-center gap-1 rounded-full border border-line bg-paper px-2.5 font-sans text-sm font-medium text-ink shadow-sm transition hover:border-brand-mid sm:gap-1.5 sm:px-3"
            >
              <IconGlobe className="hidden h-4 w-4 text-ink-faint sm:block" />
              <span className="uppercase">{lang}</span>
              <IconChevron className={`h-3.5 w-3.5 transition-transform ${langOpen ? "rotate-180" : ""}`} />
            </button>
            {langOpen && (
              <ul role="menu" className="absolute right-0 mt-2 w-44 divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper py-1 shadow-lift">
                {LOCALES.map((l) => (
                  <li key={l} role="none">
                    <Link
                      role="menuitem"
                      href={localePath(l, rest === "/" ? "" : rest)}
                      hrefLang={l}
                      lang={l}
                      onClick={() => rememberLanguage(l)}
                      className={`flex items-center justify-between px-4 py-2 font-sans text-sm hover:bg-brand-soft ${l === lang ? "font-semibold text-brand-deep" : "text-ink"}`}
                    >
                      <span>{LOCALE_NAMES[l]}</span>
                      {l === lang && <span aria-hidden>✓</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-paper text-ink lg:hidden"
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
        <nav id="mobile-nav" aria-label={t("nav.main")} className="border-t border-line bg-paper px-4 pb-4 pt-2 lg:hidden">
          <ul className="grid gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={localePath(lang, n.href)}
                  aria-current={isActive(n.href) ? "page" : undefined}
                  className={`block rounded-lg px-3 py-3 font-sans text-base font-medium ${isActive(n.href) ? "bg-brand-soft font-semibold text-brand-deep" : "text-ink"}`}
                >
                  {t(n.key)}
                </Link>
              </li>
            ))}
            <li className="pt-1 space-y-2">
              {pets.length > 1 && (
                <div className="px-1">
                  <PetSwitchPills pets={pets} activeId={active?.id} onSelect={setActive} />
                </div>
              )}
              <Link href={localePath(lang, "/my-pet")} className="flex items-center gap-2 rounded-lg bg-brand px-3.5 py-3 font-sans font-semibold text-white">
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
