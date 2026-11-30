import { Brand } from "@/components/Brand";

export function AuthCard({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Brand className="text-2xl" />
          <div className="mt-1 flex items-center justify-center gap-1 font-mono text-xs text-muted" aria-hidden>
            {["4.0", "5.0", "6.0", "7.0", "8.0", "9.0"].map((b, i) => (
              <span key={b} className={`rounded px-1.5 py-0.5 ${i === 3 ? "bg-accent text-accent-ink" : "bg-sunken"}`}>{b}</span>
            ))}
          </div>
        </div>
        <div className="card p-6">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="mb-5 mt-1 text-sm text-muted">{sub}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
