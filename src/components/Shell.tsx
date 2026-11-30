import Link from "next/link";
import { logout } from "@/app/login/actions";
import { NavLinks } from "./NavLinks";
import { Brand } from "./Brand";

export function Shell({ name, role, links, children }: { name: string; role: string; links: { href: string; label: string }[]; children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b border-line bg-surface md:sticky md:top-0 md:h-screen md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 md:block">
          <Link href="/" className="text-lg">
            <Brand />
          </Link>
          <div className="text-xs text-muted md:mt-1">{role}</div>
        </div>
        <NavLinks links={links} />
        <div className="hidden px-4 py-4 md:absolute md:bottom-0 md:block md:w-full">
          <div className="truncate text-sm font-semibold">{name}</div>
          <form action={logout}>
            <button className="mt-1 text-xs text-muted hover:text-ink">Đăng xuất</button>
          </form>
        </div>
        <form action={logout} className="px-4 pb-3 md:hidden">
          <button className="text-xs text-muted">Đăng xuất ({name})</button>
        </form>
      </aside>
      <main className="min-w-0 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
