"use client";

/**
 * The 人生 tap button: a big target that stands on a darker edge and sinks
 * onto it when pressed (CSS only, 150 ms, no motion under reduced motion).
 * `go` is the one main action on a screen; `plain` for the rest; `warn` for
 * a choice that costs something real.
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { Icon } from "./icons";
import s from "./ui.module.css";

type Tone = "go" | "plain" | "warn";

interface Common {
  tone?: Tone;
  block?: boolean;
  small?: boolean;
  icon?: Icon;
  children: ReactNode;
  className?: string;
}

function classes({ tone = "plain", block, small, className }: Omit<Common, "children" | "icon">) {
  return [s.btn, tone === "go" ? s.go : tone === "warn" ? s.warn : "", block ? s.block : "", small ? s.small : "", className ?? ""]
    .filter(Boolean)
    .join(" ");
}

export function TapButton({
  tone,
  block,
  small,
  icon: IconC,
  children,
  className,
  type = "button",
  ...rest
}: Common & Omit<ComponentProps<"button">, "children" | "className">) {
  return (
    <button type={type} className={classes({ tone, block, small, className })} {...rest}>
      {IconC ? <IconC className={s.btnIcon} size={22} weight="bold" aria-hidden /> : null}
      <span>{children}</span>
    </button>
  );
}

export function TapLink({
  tone,
  block,
  small,
  icon: IconC,
  children,
  className,
  href,
  ...rest
}: Common & { href: string } & Omit<ComponentProps<typeof Link>, "children" | "className" | "href">) {
  return (
    <Link href={href} className={classes({ tone, block, small, className })} {...rest}>
      {IconC ? <IconC className={s.btnIcon} size={22} weight="bold" aria-hidden /> : null}
      <span>{children}</span>
    </Link>
  );
}
