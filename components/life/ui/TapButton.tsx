"use client";

/**
 * The 人生 button: flat, a hairline edge, 48 px tall; it darkens on hover
 * and gives a little on press (CSS only). On hover the label rolls up to a
 * fresh copy, and a forward arrow sits docked at the end in a small circle,
 * sliding out to the right and back in from the left (2026-12-05).
 * `go` is the one main action on a screen; `plain` for the rest; `warn` for
 * a choice that costs something real.
 */
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowRightIcon, type Icon } from "./icons";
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

/** The label (one copy in the DOM; the roll is a text-shadow) and the icon: leading, or a forward arrow docked at the end. */
function Inner({ icon: IconC, children }: { icon?: Icon; children: ReactNode }) {
  const forward = IconC === ArrowRightIcon;
  return (
    <>
      {IconC && !forward ? <IconC className={s.btnIcon} size={22} weight="bold" aria-hidden /> : null}
      <span className={s.roll}>
        <span>{children}</span>
      </span>
      {forward ? (
        <span className={s.dock} aria-hidden>
          <ArrowRightIcon className={s.arrOut} size={18} weight="bold" />
          <ArrowRightIcon className={s.arrIn} size={18} weight="bold" />
        </span>
      ) : null}
    </>
  );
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
      <Inner icon={IconC}>{children}</Inner>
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
      <Inner icon={IconC}>{children}</Inner>
    </Link>
  );
}
