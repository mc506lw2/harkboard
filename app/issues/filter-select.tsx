"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/select";

export function FilterSelect({
  param,
  value,
  placeholder,
  options,
  build,
}: {
  param: string;
  value?: string;
  placeholder: string;
  options: { value: string; label: string }[];
  build: (patch: Record<string, string | undefined>) => string;
}) {
  const router = useRouter();
  return (
    <Select
      value={value ?? "all"}
      size="sm"
      className="w-[7.5rem]"
      aria-label={placeholder}
      options={[{ value: "all", label: placeholder }, ...options]}
      onValueChange={(v) => router.push(build({ [param]: v === "all" ? undefined : v }))}
    />
  );
}
