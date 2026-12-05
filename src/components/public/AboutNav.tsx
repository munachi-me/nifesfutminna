import Link from "next/link";

const ITEMS = [
  ["Overview", "/about"],
  ["Vision & Mission", "/about/vision-mission"],
  ["Core Values", "/about/core-values"],
  ["Beliefs", "/about/beliefs"],
  ["Philosophy", "/about/philosophy"],
  ["History", "/about/history"],
] as const;

export function AboutNav() {
  return (
    <nav aria-label="About NIFES FUTMinna" className="border-b border-[#ddd3c3] bg-[#fbf7ef]">
      <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 sm:px-6 lg:px-8">
        {ITEMS.map(([label, href]) => (
          <Link
            key={href}
            href={href}
            className="whitespace-nowrap border-b-2 border-transparent px-3 py-4 text-sm font-semibold text-[#625b6d] transition hover:border-[#c2186f] hover:text-[#17162e]"
          >
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
