import { AboutNav } from "@/components/public/AboutNav";

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AboutNav />
      {children}
    </>
  );
}
