// Shown instantly while a page checks your session. Next.js needs a loading
// boundary around anything that reads cookies.
export function PageLoading({ text }: { text: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-night px-4 text-center">
      <p className="neon font-display text-xl">{text}</p>
    </main>
  );
}
