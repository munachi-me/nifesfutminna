import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PHOTOS } from "@/content/media";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Get the app",
  description:
    "Install the NIFES FUTMinna member app on Android, iPhone or your browser. One fellowship, two campuses.",
  path: "/download",
});

const APK_URL = process.env.NEXT_PUBLIC_ANDROID_APK_URL;
const IOS_URL = process.env.NEXT_PUBLIC_IOS_APP_URL;

export default function DownloadPage() {
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;
  return (
    <>
      <PageHero
        eyebrow="NIFES FUTMinna app"
        title="Take the fellowship with you."
        intro="The member experience is now available on desktop web, mobile web, Android and iPhone. Sign in once and stay connected to your campus, unit, family and programs."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 45%"
      />

      <section className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-5 lg:grid-cols-3">
            <article className="rounded-[1.5rem] border border-[#111016]/15 bg-[#faf7f0] p-6 sm:p-8">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#c2186f]">Android</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.04em] text-[#111016]">Android app</h2>
              <p className="mt-3 text-sm leading-6 text-[#5c5661]">
                Install the signed Android build on your phone for native navigation, offline access and push notifications.
              </p>
              {APK_URL ? (
                <a href={APK_URL} className="public-btn public-btn-dark mt-5">Download APK</a>
              ) : (
                <p className="mt-5 rounded-xl bg-[#ece4d6] p-3 text-xs leading-5 text-[#5c5661]">
                  The signed APK link will appear here when the release build is published. Until then, install the web app from your browser below.
                </p>
              )}
            </article>

            <article className="rounded-[1.5rem] border border-[#111016]/15 bg-[#faf7f0] p-6 sm:p-8">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#c2186f]">iPhone &amp; iPad</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.04em] text-[#111016]">iOS app</h2>
              <p className="mt-3 text-sm leading-6 text-[#5c5661]">
                The iOS build is distributed through TestFlight or the App Store when available.
              </p>
              {IOS_URL ? (
                <a href={IOS_URL} className="public-btn public-btn-dark mt-5">Open iOS build</a>
              ) : (
                <p className="mt-5 rounded-xl bg-[#ece4d6] p-3 text-xs leading-5 text-[#5c5661]">
                  No public iOS build link is configured yet. You can still add the web app to your Home Screen from Safari.
                </p>
              )}
            </article>

            <article className="rounded-[1.5rem] border border-[#111016]/15 bg-[#111016] p-6 text-white sm:p-8">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">Any device</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.04em]">Install the web app</h2>
              <p className="mt-3 text-sm leading-6 text-white/70">
                Open the member portal, then use your browser&apos;s install option. It works on Android Chrome, desktop Chrome and Edge, and iPhone Safari.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/register" className="public-btn public-btn-light">Create an account</Link>
                <Link href="/login" className="public-btn public-btn-ghost">Sign in</Link>
              </div>
            </article>
          </div>

          <div className="mt-12 grid gap-6 rounded-[1.5rem] border border-[#111016]/15 p-6 sm:p-8 lg:grid-cols-2">
            <div>
              <p className="eyebrow">Install on Android</p>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#5c5661]">
                <li>1. Open this site in Chrome.</li>
                <li>2. Tap the browser menu and choose “Install app” or “Add to Home screen”.</li>
                <li>3. Open NIFES FUTMinna from your home screen and sign in.</li>
              </ol>
            </div>
            <div>
              <p className="eyebrow">Install on iPhone</p>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-[#5c5661]">
                <li>1. Open this site in Safari.</li>
                <li>2. Tap Share, then “Add to Home Screen”.</li>
                <li>3. Open the app and sign in. Enable notifications from Settings.</li>
              </ol>
            </div>
          </div>

          <p className="mt-8 max-w-2xl text-xs leading-5 text-[#6c6570]">
            Push notifications are optional. You can turn them off at any time from member Settings. Essential account and security notices are still delivered through your account.
          </p>
        </Container>
      </section>
    </>
  );
}
