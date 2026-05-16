import { cn } from "@/lib/utils";

interface EyebrowProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: boolean;
}

export function Eyebrow({
  children,
  className,
  dot = true,
  ...props
}: EyebrowProps) {
  return (
    <div className={cn("eyebrow", className)} {...props}>
      {dot && <span className="eyebrow-dot" />}
      {children}
    </div>
  );
}

interface DisplayTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  as?: "h1" | "h2" | "h3";
  size?: "xl" | "lg" | "md" | "sm";
}

const SIZE_CLASSES: Record<NonNullable<DisplayTitleProps["size"]>, string> = {
  xl: "text-5xl sm:text-6xl lg:text-7xl",
  lg: "text-4xl sm:text-5xl lg:text-6xl",
  md: "text-3xl sm:text-4xl",
  sm: "text-2xl sm:text-3xl",
};

export function DisplayTitle({
  as: Tag = "h1",
  size = "lg",
  className,
  children,
  ...props
}: DisplayTitleProps) {
  return (
    <Tag
      className={cn(
        "font-display text-foreground",
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

export function SerifEm({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "font-serif-i text-[color:var(--brand)] font-normal",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

interface SectionHeadProps {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  blurb?: React.ReactNode;
  align?: "row" | "stack";
}

export function SectionHead({
  eyebrow,
  title,
  blurb,
  align = "row",
}: SectionHeadProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 mb-10",
        align === "row" &&
          "md:flex-row md:items-end md:justify-between md:gap-12",
      )}
    >
      <div className="flex flex-col gap-3 max-w-2xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <DisplayTitle as="h2" size="md">
          {title}
        </DisplayTitle>
      </div>
      {blurb && (
        <p className="text-sm text-[color:var(--ink-3)] max-w-xs leading-relaxed">
          {blurb}
        </p>
      )}
    </header>
  );
}

export function PaperPanel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("paper-card p-6 sm:p-8 flex flex-col gap-5", className)}
      {...props}
    >
      {children}
    </div>
  );
}
