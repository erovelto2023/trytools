import Image from "next/image";
import Link from "next/link";

export default function Logo({
  tone = "dark",
  className = "",
}: {
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <Link
      href="/"
      aria-label="TryTools home"
      className={`group flex items-center gap-2.5 ${className}`}
    >
      <Image
        src="/logo-mark.webp"
        alt=""
        width={480}
        height={230}
        priority
        className="h-9 w-auto transition duration-200 group-hover:scale-[1.04]"
      />
      <span
        className={`text-[17px] font-semibold tracking-tight ${
          tone === "light" ? "text-white" : "text-slate-900"
        }`}
      >
        Try<span className={tone === "light" ? "text-brand-300" : "text-brand-600"}>Tools</span>
      </span>
    </Link>
  );
}
