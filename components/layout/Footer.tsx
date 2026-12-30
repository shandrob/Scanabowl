import Image from "next/image";
import Link from "next/link";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/t";
import { SITE } from "@/lib/site";

export function Footer({ lang, t }: { lang: Locale; t: TFunction }) {
  const col = (title: string, links: Array<[string, string]>) => (
    <div>
      <h2 className="font-display text-sm font-bold text-ink">{title}</h2>
      <ul className="mt-4 space-y-2.5 text-[15px]">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={localePath(lang, href)} className="text-ink-soft transition-colors hover:text-ink hover:underline">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className="mt-24 overflow-hidden border-t border-line bg-cream">
      <div className="mx-auto max-w-[1440px] px-4 pt-16 sm:px-6 lg:px-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link href={localePath(lang)} className="flex items-center gap-2.5">
              <Image src="/logo.png" alt="" width={32} height={32} className="rounded" />
              <span className="font-display text-lg font-extrabold tracking-[-0.02em] text-brand-deep">ScanABowl</span>
            </Link>
            <p className="mt-3.5 max-w-sm text-[15px] leading-relaxed text-ink-soft">{t("footer.blurb")}</p>
          </div>
          {col(t("footer.explore"), [
            ["/foods", t("nav.foods")],
            ["/best", t("nav.best")],
            ["/compare", t("nav.compare")],
            ["/foods/brand", t("nav.allBrands")],
            ["/my-pet", t("nav.myPet")],
            ["/label-decoder", t("nav.labelDecoder")],
            ["/pet-insurance", t("insurance.navTitle")],
            ["/blog", t("nav.blog")],
            ["/how-we-score", t("nav.howWeScore")],
          ])}
          {col(t("footer.contribute"), [
            ["/suggest", t("nav.suggest")],
            ["/brands", t("nav.brands")],
            ["/about#support", t("support.footerLink")],
            ["/about", t("nav.about")],
            ["/contact", t("nav.contact")],
          ])}
          {col(t("footer.legal"), [
            ["/privacy", t("nav.privacy")],
            ["/terms", t("nav.terms")],
            ["/affiliate", t("nav.affiliate")],
          ])}
        </div>
        <div className="mt-12 border-t border-line pt-6 text-xs leading-relaxed text-ink-faint">
          <p>{t("footer.disclaimer")}</p>
          <p className="mt-2">
            {t("footer.photos").split("{source}")[0]}
            <a href="https://world.openpetfoodfacts.org" rel="noopener" className="underline underline-offset-2 hover:text-brand">Open Pet Food Facts</a>
            {t("footer.photos").split("{source}")[1]}
          </p>
          <p className="mt-2">
            © {new Date().getFullYear()} ScanABowl ·{" "}
            <a href={`mailto:${SITE.email}`} className="underline underline-offset-2 hover:text-brand">{SITE.email}</a>
            {SITE.company.kvk ? ` · KvK ${SITE.company.kvk}` : ""}
            {SITE.company.vat ? ` · ${t("footer.vat")} ${SITE.company.vat}` : ""}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none mt-8 select-none font-display text-[clamp(4.4rem,16.8vw,15.2rem)] font-extrabold leading-[0.78] tracking-[-0.045em] text-brand-deep -mb-4 sm:-mb-8 lg:-mb-10"
        >
          ScanABowl
        </div>
      </div>
    </footer>
  );
}
