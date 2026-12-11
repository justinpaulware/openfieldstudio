import { OpenFieldLogo } from "@/components/open-field-logo";
import { cn } from "@/lib/utils";

/** Title-card icon on published maps; falls back to the Open Field logo. */
export function MapIcon({ src, className }: { src?: string | null | undefined; className?: string | undefined }) {
  if (!src) return <OpenFieldLogo className={cn("h-7 w-7", className)} />;
  return (
    <img
      src={src}
      alt=""
      className={cn("h-7 w-7 shrink-0 rounded-md object-cover", className)}
    />
  );
}
