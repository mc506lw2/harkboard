import { ExternalLink, Link2 } from "lucide-react";
import { AttachmentView } from "@/components/attachment-view";
import type { AttachmentMeta } from "@/lib/upload-shared";
import type { Locale } from "@/lib/i18n";

type Issue = {
  id: number;
  body: string;
  link: string | null;
};

type Image = AttachmentMeta;

export function IssueBody({ issue, images, locale }: { issue: Issue; images: Image[]; locale: Locale }) {
  return (
    <>
      <article className="whitespace-pre-wrap break-words rounded-lg border bg-card p-5 text-[14px] leading-7 text-foreground shadow-sm">
        {issue.body}
      </article>

      {issue.link && (
        <a
          href={issue.link}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mt-3 flex items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-2.5 text-[13px] transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
            <Link2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{issue.link}</span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </a>
      )}

      <AttachmentView items={images} />
    </>
  );
}
