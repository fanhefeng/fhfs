import type { CSSProperties } from "react";
import { Link } from "@/i18n/navigation";
import { LabPreviewIndex, LabThumbnail } from "./LabIndexPreview";
import "./labIndex.css";

type IndexStudy = {
  href: string;
  name: string;
  accent: string;
  ordinal: string;
  preview: string | undefined;
  englishTitle?: string;
};

export function LabIndexList({ studies }: { studies: IndexStudy[] }) {
  return (
    <LabPreviewIndex>
      <ol className="lab-index">
        {studies.map(({ href, name, accent, ordinal, preview, englishTitle }, index) => (
          <li
            key={href}
            className="lab-row"
            style={
              {
                "--study-tone": accent,
                "--lab-enter-order": Math.min(index, 7),
              } as CSSProperties
            }
          >
            <Link href={href} className="lab-link" data-lab-preview={preview} prefetch={false}>
              <span className="lab-ordinal" aria-hidden="true">
                {ordinal}
              </span>
              <span className="lab-title" data-lab-preview-title>
                <span className="lab-title-text">
                  <span className="lab-name">{name}</span>
                  {englishTitle && <small lang="en">{englishTitle}</small>}
                </span>
              </span>
              {preview && <LabThumbnail src={preview} />}
            </Link>
          </li>
        ))}
      </ol>
    </LabPreviewIndex>
  );
}
