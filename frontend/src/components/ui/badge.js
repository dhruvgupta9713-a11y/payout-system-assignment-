import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-zinc-700 bg-zinc-800 text-zinc-200",
        pending: "border-amber-500/30 bg-amber-500/20 text-amber-400",
        approved: "border-emerald-500/30 bg-emerald-500/20 text-emerald-400",
        rejected: "border-rose-500/30 bg-rose-500/20 text-rose-400",
        processing: "border-blue-500/30 bg-blue-500/20 text-blue-400",
        completed: "border-emerald-500/30 bg-emerald-500/20 text-emerald-400",
        failed: "border-rose-500/30 bg-rose-500/20 text-rose-400",
        cancelled: "border-zinc-500/30 bg-zinc-500/20 text-zinc-400",
        outline: "border-zinc-700 text-zinc-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({ className, variant, ...props }) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
