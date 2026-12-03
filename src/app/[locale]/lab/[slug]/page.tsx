import { LabNeighbours } from "@/components/lab/LabNeighbours";
import { StudyCredit } from "@/components/lab/codevember/StudyCredit";
import { Link } from "@/i18n/navigation";

import { sourceUrl, type LabSlug } from "@/components/lab/entries";
import { GROVE_PALETTE_KEYS } from "@/lib/grove/palettes";
import { StudySpec, type SpecRow } from "@/components/lab/StudySpec";
import {
  BLADES_NEAR_WIDE,
  BLADES_NEAR_SMALL,
  BLADES_FAR_WIDE,
  BLADES_FAR_SMALL,
} from "@/lib/grove/blades";
import { LENS_SLIDES } from "@/components/lab/lensSlides";

import { asset } from "@/lib/asset";

import { LabStudy } from "@/components/lab/LabStudy";

import { useTranslations } from "use-intl";

const STUDY_FILES: Partial<Record<LabSlug, () => Record<string, string>>> = {
  "pull-to-refresh": () => ({
    banner: asset("/lab/pull-to-refresh/banner.webp"),
    edamame: asset("/lab/pull-to-refresh/edamame.webp"),
    hand: asset("/lab/pull-to-refresh/hand.webp"),
    nigiri: asset("/lab/pull-to-refresh/nigiri.webp"),
    ramen: asset("/lab/pull-to-refresh/ramen.webp"),
    roll: asset("/lab/pull-to-refresh/roll.webp"),
  }),
  "photo-parallax": () => ({
    photo: asset("/lab/photo-parallax/temple-path.jpg"),
    depth: asset("/lab/photo-parallax/temple-path.depth.png"),
    portrait: asset("/lab/photo-parallax/birds-nest.jpg"),
    portraitDepth: asset("/lab/photo-parallax/birds-nest.depth.png"),
    portraitMovie: asset("/lab/photo-parallax/birds-nest.mp4"),
    bench: asset("/lab/photo-parallax/bench.jpg"),
    benchDepth: asset("/lab/photo-parallax/bench.depth.png"),
  }),
  "glasshouse-on-vinyl": () => ({
    poster: asset("/lab/glasshouse-on-vinyl/poster.jpg"),
    score: asset("/lab/glasshouse-on-vinyl/garden.m4a"),
  }),
  nest: () => ({ poster: asset("/lab/nest/still.webp") }),
  "scroll-video": () => ({ frames: asset("/lab/scroll-video/frames/") }),
  dissolve: () => ({ image: asset("/lab/dissolve/forest.jpg") }),
  grove: () => ({ plate: asset("/grove/moss-plate.webp") }),
  "lens-slider": () =>
    Object.fromEntries(LENS_SLIDES.map((name) => [name, asset(`/lab/lens/${name}.jpg`)])),
};
const STUDY_REFERENCES: Partial<Record<LabSlug, string>> = {
  "glasshouse-on-vinyl": "https://x.com/Rainandust/status/2128136703286419670",
  "photo-parallax": "https://github.com/antfu/img-auto-parallax",
  nest: "https://x.com/aqua_ne0n/status/2127410698418553122",
};

export default function LabDemoPage({
  data,
}: {
  data: Extract<
    Awaited<ReturnType<typeof import("./page.server").loadPageData>>,
    { kind: "study" }
  >;
}) {
  const { entry, ns, text, entries, cards, wall, standIn } = data;
  const t = useTranslations("lab");
  const spec: SpecRow[] | null =
    entry.slug === "grove"
      ? [
          { label: t(`${ns}.specRuntime`), value: t(`${ns}.specRuntimeValue`) },
          { label: t(`${ns}.specPasses`), value: t(`${ns}.specPassesValue`) },
          { label: t(`${ns}.specAssets`), value: t(`${ns}.specAssetsValue`) },
          {
            label: t(`${ns}.specGeometry`),
            value: t(`${ns}.specGeometryValue`, {
              blades: BLADES_NEAR_WIDE + BLADES_FAR_WIDE,
              bladesSmall: BLADES_NEAR_SMALL + BLADES_FAR_SMALL,
            }),
          },
          {
            label: t(`${ns}.specVariants`),
            value: t(`${ns}.specVariantsValue`, { count: GROVE_PALETTE_KEYS.length }),
          },
          { label: t(`${ns}.specPixelRatio`), value: t(`${ns}.specPixelRatioValue`) },
          { label: t(`${ns}.specFallback`), value: t(`${ns}.specFallbackValue`) },
        ]
      : null;
  const credit =
    entry.slug === "workstation"
      ? t(`${ns}.credit`)
      : entry.slug === "screening" || entry.slug === "statue"
        ? text.credit
        : null;
  const referenceUrl = STUDY_REFERENCES[entry.slug];
  return (
    <main id="main" className="flex-1">
      <header className="mx-auto w-full max-w-[720px] px-6 pt-24 pb-10">
        <Link
          href="/lab"
          className="hit-ext inline-flex min-h-11 items-center font-mono text-meta uppercase tracking-meta text-fg-tertiary underline decoration-line underline-offset-4 transition-colors hover:text-accent"
        >
          {t("backToIndex")}
        </Link>
        <p className="mt-6 font-mono text-meta uppercase tracking-meta text-fg-tertiary">
          {t(`${ns}.tagline`)}
        </p>
        <h1 className="mt-3 text-display-sm text-fg">{t(`${ns}.name`)}</h1>
        <p className="mt-4 text-body text-fg-secondary">{t(`${ns}.summary`)}</p>
        {/* The demo's own file, up front; every file it touches is listed at
            the foot. Plain <a>: an external address. `lab.test.ts` proves
            every study names at least one source. */}
        <a
          href={sourceUrl(entry.sources[0]!)}
          target="_blank"
          rel="noreferrer"
          className="hit-ext mt-5 inline-flex min-h-11 items-center font-mono text-meta uppercase tracking-meta text-fg-tertiary underline decoration-line underline-offset-4 transition-colors hover:text-accent"
        >
          {t("viewSource")}
        </a>
      </header>

      <LabStudy
        slug={entry.slug}
        accent={entry.accent}
        text={text}
        entries={entries}
        cards={cards}
        wall={wall}
        standIn={standIn}
        files={STUDY_FILES[entry.slug]?.()}
      />

      <section className="mx-auto w-full max-w-[720px] px-6 pb-28 pt-20">
        <p className="text-body text-fg-secondary">{t(`${ns}.note`)}</p>
        {referenceUrl && (
          <a
            href={referenceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-11 items-center font-mono text-meta text-fg-tertiary underline decoration-line underline-offset-4 transition-colors hover:text-accent focus-visible:text-accent"
          >
            {text.credit}
          </a>
        )}
        {entry.slug === "nest" && <StudyCredit day="024" />}
        {credit && <p className="mt-4 font-mono text-meta text-fg-tertiary">{credit}</p>}

        {spec && <StudySpec title={t(`${ns}.specTitle`)} rows={spec} />}

        {/* The files this study is made of, each a link to the repository.
            Plain <a>: an external address, which RouteTransition lets
            through on its own. */}
        <section className="mt-12" aria-labelledby="study-source">
          <h2
            id="study-source"
            className="font-mono text-meta uppercase tracking-meta text-fg-tertiary"
          >
            {t("source")}
          </h2>
          <p className="mt-3 text-caption text-fg-secondary">{t("sourceLede")}</p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {entry.sources.map((path) => (
              <li key={path}>
                <a
                  href={sourceUrl(path)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center py-2.5 font-mono text-caption text-fg underline decoration-line underline-offset-4 transition-colors hover:text-accent"
                >
                  <span className="min-w-0 break-all">src/{path}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <LabNeighbours slug={entry.slug} />

        <Link
          href="/lab"
          className="hit-ext mt-8 inline-flex min-h-11 items-center rounded-chip border border-line px-4 py-2.5 text-caption text-fg transition-colors hover:border-accent hover:text-accent"
        >
          {t("back")}
        </Link>
      </section>
    </main>
  );
}
