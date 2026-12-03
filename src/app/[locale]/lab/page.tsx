import { useLocale, useTranslations } from "use-intl";
import { labDirectory } from "@/components/lab/directory";
import { plateCover } from "@/components/lab/codevember/cover";
import { getLabPreview } from "@/components/lab/labPreviewAsset";
import { LabIndexList } from "@/components/lab/LabIndexList";

export default function LabPage({
  data: _data,
}: {
  data: Awaited<ReturnType<typeof import("./page.server").loadPageData>>;
}) {
  const t = useTranslations("lab");
  const locale = useLocale();
  const studies = labDirectory.map((work, index) => ({
    href: `/lab/${work.slug}`,
    name: t(`items.${work.key}.name`),
    accent: work.accent,
    preview: "day" in work ? plateCover(work.day) : getLabPreview(work.slug, locale),
    ordinal: String(index + 1).padStart(3, "0"),
  }));
  return (
    <main id="main" className="lab-directory">
      <header className="lab-directory-head">
        <h1>{t("title")}</h1>
        <p>{t("subtitle", { count: studies.length })}</p>
      </header>
      <LabIndexList studies={studies} />
    </main>
  );
}
