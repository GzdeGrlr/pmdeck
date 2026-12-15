import Link from "next/link";
import Image from "next/image";
import icon from "@/app/icon.svg";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-2 text-[22px] font-bold tracking-[-0.055em] text-slate-900">
      <Image src={icon} width={32} height={32} alt="" />
      PMDeck
    </Link>
  );
}

export function Arrow() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  );
}
