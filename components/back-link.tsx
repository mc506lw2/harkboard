import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// 返回：36px 高的轻量按钮，箭头放在小方块里，悬停才有底色。
// 既比小号灰字好点、显眼，又不会像主按钮一样抢标题的注意力。
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="group -ml-1.5 mb-3 inline-flex h-9 items-center gap-2 rounded-lg pl-1.5 pr-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <span
        className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-card text-muted-foreground shadow-sm transition-colors group-hover:border-ring/40 group-hover:text-foreground"
        aria-hidden="true"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
      </span>
      {children}
    </Link>
  );
}
