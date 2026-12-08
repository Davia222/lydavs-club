export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-10">
      <div className="beams" aria-hidden />
      <div className="relative w-full max-w-md">
        <p className="mb-6 font-display text-3xl leading-tight">Lydav&rsquo;s Club</p>
        <div className="rounded-2xl border border-white/10 bg-stage/90 p-6 backdrop-blur">
          {children}
        </div>
      </div>
    </main>
  );
}
