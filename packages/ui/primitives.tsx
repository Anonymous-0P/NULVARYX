import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { AlertCircle, LoaderCircle } from "lucide-react";

export function cn(...args: ClassValue[]) {
  return twMerge(clsx(args));
}
const variants = cva("btn", {
  variants: {
    variant: {
      primary: "primary",
      secondary: "secondary",
      ghost: "ghost",
      danger: "danger",
    },
    size: { default: "", small: "small", icon: "icon-btn", large: "large" },
  },
  defaultVariants: { variant: "primary", size: "default" },
});
export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Element = asChild ? Slot : "button";
  return (
    <Element
      className={cn(variants({ variant, size }), className)}
      {...props}
    />
  );
}
export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="loading">
      <LoaderCircle size={18} className="animate-spin" />
      {label}
    </div>
  );
}
export function Problem({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <div role="alert" className="problem">
      <AlertCircle size={18} />
      <span>{text}</span>
      {retry && (
        <Button size="small" variant="secondary" onClick={retry}>
          Retry
        </Button>
      )}
    </div>
  );
}
