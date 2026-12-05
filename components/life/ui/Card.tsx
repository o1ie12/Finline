/**
 * A 人生 card: a white surface with a hairline. Pass `onClick` (client only)
 * or use CardButton to make the whole card one tap target.
 */
import type { ComponentProps, ReactNode } from "react";
import s from "./ui.module.css";

export function Card({ title, children, className, ...rest }: { title?: ReactNode; children: ReactNode } & ComponentProps<"section">) {
  return (
    <section className={`${s.card} ${className ?? ""}`} {...rest}>
      {title ? <h3 className={s.cardTitle}>{title}</h3> : null}
      {children}
    </section>
  );
}

export function CardButton({ children, className, type = "button", ...rest }: { children: ReactNode } & ComponentProps<"button">) {
  return (
    <button type={type} className={`${s.card} ${s.cardTap} ${className ?? ""}`} {...rest}>
      {children}
    </button>
  );
}
