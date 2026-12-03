import { useTranslations } from "use-intl";
import { Link } from "@/i18n/navigation";
import { LabNeighbours } from "../LabNeighbours";
import { directoryOrdinal } from "../directory";
import type { Plate } from "./catalog";
import { PlateNumber } from "./PlateNumber";
import { Player } from "./Player";
import { OriginalScene } from "./OriginalScene";
import { plateCover } from "./cover";
import { StudyCredit } from "./StudyCredit";
import "./collection.css";

export function SketchPage({ plate }: { plate: Plate }) {
  const t = useTranslations("lab");
  const title = t(`items.${plate.key}.name`);
  const description = t(`items.${plate.key}.summary`);
  const ordinal = directoryOrdinal(plate.slug);
  return (
    <main id="main" className="cv-collection cv-detail">
      <header className="cv-plate-head">
        <div className="cv-parents">
          <Link href="/lab" className="cv-return">
            {t("backToIndex")}
          </Link>
        </div>
        <div className="cv-title">
          {ordinal && <PlateNumber day={ordinal} />}
          <h1>{title}</h1>
        </div>
        <p>{description}</p>
      </header>
      <OriginalScene
        key={plate.day}
        day={plate.day}
        title={title}
        poster={plateCover(plate.day)}
        description={description}
      >
        <Player plate={plate} title={title} description={description} allowDataSaver />
      </OriginalScene>
      <footer className="cv-notes">
        <StudyCredit day={plate.day} />
        <LabNeighbours slug={plate.slug} />
      </footer>
    </main>
  );
}
