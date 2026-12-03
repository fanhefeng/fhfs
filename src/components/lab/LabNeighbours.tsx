import { useTranslations } from "use-intl";
import { Link } from "@/i18n/navigation";
import { directoryNeighbours, directoryOrdinal } from "./directory";

export function LabNeighbours({ slug }: { slug: string }) {
  const t = useTranslations("lab");
  const { previous, next } = directoryNeighbours(slug);
  return (
    <nav aria-label={t("studyNav")} className="mt-12 grid grid-cols-2 gap-6 border-y border-line">
      {([previous, next] as const).map((work, index) =>
        work ? (
          <Link
            key={work.slug}
            href={`/lab/${work.slug}`}
            className={`group flex min-h-11 flex-col gap-1.5 py-5${index ? " items-end text-right" : ""}`}
          >
            <span className="font-mono text-meta uppercase tracking-meta text-fg-tertiary">
              {t(index ? "next" : "prev")} · {directoryOrdinal(work.slug)}
            </span>
            <span className="text-body text-fg underline decoration-transparent underline-offset-4 transition-colors group-hover:text-accent group-hover:decoration-current group-focus-visible:decoration-current">
              {t(`items.${work.key}.name`)}
            </span>
          </Link>
        ) : (
          <span key={index} aria-hidden="true" />
        ),
      )}
    </nav>
  );
}
