import { cn, avatarTone, initialOf } from "@/lib/utils";
import { LobeAvatar } from "@/components/lobe-avatar";

export function UserAvatar({
  name,
  avatarId,
  avatarIcon,
  className,
  size = "sm",
}: {
  name: string;
  avatarId?: string | null;
  avatarIcon?: string | null;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const px = size === "sm" ? 28 : size === "md" ? 36 : 48;
  const dims = size === "sm" ? "h-7 w-7 text-xs" : size === "md" ? "h-9 w-9 text-sm" : "h-12 w-12 text-base";
  if (avatarIcon) {
    return <LobeAvatar icon={avatarIcon} size={px} className={className} />;
  }
  if (avatarId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/uploads/${avatarId}`}
        alt={name}
        className={cn("shrink-0 rounded-full object-cover", dims, className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        dims,
        avatarTone(name),
        className,
      )}
      aria-hidden
    >
      {initialOf(name)}
    </span>
  );
}
