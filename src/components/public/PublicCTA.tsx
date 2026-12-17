import Link from "next/link";
import { Container } from "./Container";

type CTA = { label: string; href: string };

export function PublicCTA({
  eyebrow,
  title,
  body,
  primary,
  secondary,
  theme = "dark",
}: {
  eyebrow: string;
  title: string;
  body?: string;
  primary: CTA;
  secondary?: CTA;
  theme?: "dark" | "brand";
}) {
  const surface = theme === "brand" ? "bg-[#e91e8c]" : "bg-[#111016]";
  const accent = theme === "brand" ? "text-white/75" : "text-[#ff9bce]";

  return (
    <section className="pb-12 sm:pb-16">
      <Container>
        <div className={`flex flex-col gap-5 rounded-[1.3rem] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8 ${surface}`}>
          <div className="max-w-xl">
            <p className={`text-[10px] font-extrabold uppercase tracking-[0.2em] ${accent}`}>{eyebrow}</p>
            <h2 className="display-tight mt-2 text-2xl sm:text-3xl">{title}</h2>
            {body ? <p className="mt-2 text-sm leading-6 text-white/75">{body}</p> : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={primary.href} className="public-btn public-btn-light whitespace-nowrap">
              {primary.label}
            </Link>
            {secondary ? (
              <Link href={secondary.href} className="public-btn public-btn-ghost whitespace-nowrap">
                {secondary.label}
              </Link>
            ) : null}
          </div>
        </div>
      </Container>
    </section>
  );
}
