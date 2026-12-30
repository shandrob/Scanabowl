import Image from "next/image";
import Link from "next/link";
import type { PostMeta } from "@/lib/blog";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { TFunction } from "@/lib/i18n/t";

export function formatDate(d: Date, lang: Locale): string {
  return new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(d);
}

export function BlogCard({ post, lang, t }: { post: PostMeta; lang: Locale; t: TFunction }) {
  return (
    <article className="group flex h-full flex-col border-b border-line pb-6">
      <Link href={localePath(lang, `/blog/${post.slug}`)} className="flex h-full flex-col focus-visible:outline-offset-4">
        <div className="relative aspect-[16/9] overflow-hidden rounded-[10px] bg-stone">
          {post.cover ? (
            <Image
              src={post.cover}
              alt=""
              fill
              sizes="(min-width: 768px) 33vw, 100vw"
              unoptimized
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full items-center justify-center font-display text-3xl font-bold text-ink-faint/40" aria-hidden>
              ScanABowl
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-1 flex-col">
          <p className="font-sans text-xs text-ink-faint">
            <time dateTime={post.date.toISOString()}>{formatDate(post.date, lang)}</time> · {t("blog.minutes", { n: post.minutes })}
            {!post.translated && <span className="ml-2 rounded bg-warn-soft px-1.5 py-0.5 font-semibold text-warn">{post.lang.toUpperCase()}</span>}
          </p>
          <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-ink group-hover:text-brand">
            {post.title}
          </h3>
          {post.description && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">{post.description}</p>}
        </div>
      </Link>
    </article>
  );
}
