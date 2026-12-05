import type { SVGProps } from "react";
import { BookOpen, Swords } from "lucide-react";
import { cn } from "@/lib/utils";

type NavIconProps = SVGProps<SVGSVGElement> & { className?: string };

function iconProps(className: string | undefined, props: NavIconProps) {
  return {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    className: cn("shrink-0", className),
    "aria-hidden": true as const,
    ...props,
  };
}

export function NavHomeIcon({ className, ...props }: NavIconProps) {
  return (
    <svg {...iconProps(className, props)}>
      <path
        d="M12 3.2 4.5 9.2v10.3c0 .55.45 1 1 1h5.5v-6h6v6H18.5c.55 0 1-.45 1-1V9.2L12 3.2Z"
        fill="currentColor"
      />
      <path
        d="M12 5.8 6.5 10.2V19h3.5v-5.5h7V19H17.5v-8.8L12 5.8Z"
        fill="currentColor"
        opacity="0.22"
      />
    </svg>
  );
}

/** People — Social tab. */
export function NavSocialIcon({ className, ...props }: NavIconProps) {
  return (
    <svg {...iconProps(className, props)}>
      <circle cx="9" cy="9" r="3.25" fill="currentColor" />
      <circle cx="16.5" cy="10" r="2.75" fill="currentColor" opacity="0.55" />
      <path
        d="M4.5 18.5c.65-2.85 2.85-4.5 4.5-4.5s3.85 1.65 4.5 4.5M13.5 17.5c.45-1.65 1.65-2.75 3-2.75 1.1 0 2.05.65 2.55 2.75"
        fill="currentColor"
      />
    </svg>
  );
}

/** Open book — used in app chrome / course links. */
export function NavStudyIcon({ className, ...props }: NavIconProps) {
  return <BookOpen {...props} size={24} strokeWidth={1.8} className={cn("shrink-0", className)} aria-hidden />;
}

export function NavBattlesIcon({ className, ...props }: NavIconProps) {
  return <Swords {...props} size={24} strokeWidth={1.9} className={cn("shrink-0", className)} aria-hidden />;
}

export function NavLeaderboardIcon({ className, ...props }: NavIconProps) {
  return (
    <svg {...iconProps(className, props)}>
      <path
        d="M7.1 4.5h9.4c2.3 0 3.9 1.6 3.9 3.9v5.4c0 4.3-3.7 7.7-8.5 7.7s-8.5-3.4-8.5-7.7V8.4c0-2.3 1.5-3.9 3.7-3.9Z"
        fill="#e7a08a"
        stroke="#cd8874"
        strokeWidth="0.7"
      />
      <path
        d="M9.2 7.2h5.1c1.4 0 2.2.9 2.2 2.1v2.1c0 2.4-1.7 4-4.4 4H9.2V7.2Z"
        fill="#d48a74"
        opacity="0.76"
      />
      <path d="M6.1 6.1c.5-.5 1.1-.7 2-.7h.6v13.8c-2-.9-3.2-2.9-3.2-5.3V8.4c0-1 .2-1.7.6-2.3Z" fill="#f2b19c" opacity="0.56" />
    </svg>
  );
}

export function NavProfileIcon({ className, ...props }: NavIconProps) {
  return (
    <svg {...iconProps(className, props)}>
      <circle cx="12" cy="12" r="9.5" fill="currentColor" opacity="0.15" />
      <circle cx="12" cy="9" r="3.75" fill="currentColor" />
      <path
        d="M5.8 19.2c.85-3.35 3.55-5.2 6.2-5.2s5.35 1.85 6.2 5.2"
        fill="currentColor"
      />
    </svg>
  );
}
