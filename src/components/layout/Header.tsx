import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-rule-soft bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 rounded-md">
          <Logo />
          <span className="hidden min-[420px]:inline text-[1.0625rem] font-extrabold tracking-tight">
            Meet me in the middle
          </span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
          <Link
            href="/quick"
            className="rounded-md px-2.5 py-2 text-[0.9375rem] font-semibold text-ink-soft hover:text-ink"
          >
            Quick search
          </Link>
          <Link href="/session/new" className="btn btn-sm">
            Start a session
          </Link>
        </nav>
      </div>
    </header>
  );
}
