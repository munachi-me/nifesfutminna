export default function Offline() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-bold">You are offline</h1>
      <p className="text-slate-600">Public pages will reload when you are back online. Member and admin pages are not cached for your privacy.</p>
    </main>
  );
}
