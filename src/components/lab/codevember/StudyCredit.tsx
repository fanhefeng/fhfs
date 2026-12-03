import { useLocale } from "use-intl";
import { sourceCommit } from "./catalog";

export function StudyCredit({ day }: { day: string }) {
  const zh = useLocale() !== "en";
  return (
    <p className="mt-5 flex flex-wrap items-center gap-x-5 font-mono text-meta text-fg-secondary">
      <a
        className="inline-flex min-h-11 items-center underline decoration-line underline-offset-4 hover:text-accent"
        href={`https://codevember.vercel.app/${day}/`}
      >
        {zh ? "Frida Wiig 原作" : "Frida Wiig’s original"}
      </a>
      <a
        className="inline-flex min-h-11 items-center underline decoration-line underline-offset-4 hover:text-accent"
        href={`https://github.com/aquaNeon/codevember-2026/tree/${sourceCommit}/${day}`}
      >
        {zh ? "原作源码" : "Source code"}
      </a>
      <a
        className="inline-flex min-h-11 items-center underline decoration-line underline-offset-4 hover:text-accent"
        href="/lab-scenes/Codevember-LICENSE.txt"
      >
        {zh ? "MIT 许可" : "MIT license"}
      </a>
    </p>
  );
}
