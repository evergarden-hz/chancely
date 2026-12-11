/**
 * GoChance icon set: 24×24 grid, 1.75 stroke, round joins, drawn for this product.
 * No hooks and no "use client": works in server components, client components and the Mini App.
 * Icons inherit `currentColor`; size them with `className` (default 1em).
 */
import type { ReactNode, SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { title?: string };

function icon(name: string, body: ReactNode, filled = false) {
  function Icon({ title, className = "size-[1em]", ...rest }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill={filled ? "currentColor" : "none"}
        stroke={filled ? "none" : "currentColor"}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden={title ? undefined : true}
        role={title ? "img" : undefined}
        {...rest}
      >
        {title && <title>{title}</title>}
        {body}
      </svg>
    );
  }
  Icon.displayName = `Icon${name}`;
  return Icon;
}

/* Interface */
export const IconSearch = icon("Search", <><circle cx="10.5" cy="10.5" r="6.25" /><path d="m15.2 15.2 4.8 4.8" /></>);
export const IconFilters = icon("Filters", <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>);
export const IconClose = icon("Close", <path d="M6 6l12 12M18 6 6 18" />);
export const IconCopy = icon("Copy", <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" /></>);
export const IconCircle = icon("Circle", <circle cx="12" cy="12" r="7.25" />);
export const IconSun = icon("Sun", <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>);
export const IconMoon = icon("Moon", <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />);
export const IconCheck = icon("Check", <path d="m5 12.5 4.5 4.5L19 7.5" />);
export const IconChevronRight = icon("ChevronRight", <path d="m9.5 6 6 6-6 6" />);
export const IconChevronDown = icon("ChevronDown", <path d="m6 9.5 6 6 6-6" />);
export const IconArrowRight = icon("ArrowRight", <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />);
export const IconExternal = icon("External", <><path d="M14 5h5v5M19 5l-8 8" /><path d="M17 14v4a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 5 18V8.5A1.5 1.5 0 0 1 6.5 7H10" /></>);
export const IconStar = icon("Star", <path d="M12 3.8l2.45 5 5.5.8-3.98 3.88.94 5.47L12 16.37l-4.91 2.58.94-5.47L4.05 9.6l5.5-.8z" />);
export const IconStarFilled = icon("StarFilled", <path d="M12 3.8l2.45 5 5.5.8-3.98 3.88.94 5.47L12 16.37l-4.91 2.58.94-5.47L4.05 9.6l5.5-.8z" />, true);
export const IconCalendar = icon("Calendar", <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>);
export const IconClock = icon("Clock", <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>);
export const IconPin = icon("Pin", <><path d="M12 20.5s-6-5.6-6-10.5a6 6 0 0 1 12 0c0 4.9-6 10.5-6 10.5z" /><circle cx="12" cy="10" r="2.2" /></>);
export const IconGlobe = icon("Globe", <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.2 2.3 3.2 5 3.2 8s-1 5.7-3.2 8c-2.2-2.3-3.2-5-3.2-8s1-5.7 3.2-8z" /></>);
export const IconBell = icon("Bell", <><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>);
export const IconBellOff = icon("BellOff", <><path d="M8 7.3A5.5 5.5 0 0 1 17.5 11v4M6.5 11v5.5L5 18h13" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0M4 4l16 16" /></>);
export const IconSparkle = icon("Sparkle", <path d="M12 4c.6 3.8 2.2 5.4 6 6-3.8.6-5.4 2.2-6 6-.6-3.8-2.2-5.4-6-6 3.8-.6 5.4-2.2 6-6zM18.5 15.5c.25 1.5.9 2.15 2.5 2.5-1.6.35-2.25 1-2.5 2.5-.25-1.5-.9-2.15-2.5-2.5 1.6-.35 2.25-1 2.5-2.5z" />);
export const IconPlus = icon("Plus", <path d="M12 5v14M5 12h14" />);
export const IconTrash = icon("Trash", <><path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12" /><path d="M10.2 11v5.5M13.8 11v5.5" /></>);
export const IconFile = icon("File", <><path d="M14 3.5H7.5A1.5 1.5 0 0 0 6 5v14a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 19V7.5z" /><path d="M14 3.5v4h4M9 12.5h6M9 16h4" /></>);

/* Mini App tabs */
export const IconCompass = icon("Compass", <><circle cx="12" cy="12" r="8.25" /><path d="m15.3 8.7-1.9 4.7-4.7 1.9 1.9-4.7z" /></>);
export const IconBookmark = icon("Bookmark", <path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.8L6 20V5.5a1 1 0 0 1 1-1z" />);
export const IconUser = icon("User", <><circle cx="12" cy="8.5" r="3.75" /><path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" /></>);
export const IconMedal = icon("Medal", <><path d="M8 3h8l-2.5 6h-3z" /><circle cx="12" cy="15" r="6" /><path d="m12 12.4.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.85-1.6.85.3-1.8-1.3-1.2 1.8-.3z" /></>);

/* Opportunity types */
export const IconOlympiad = icon("Olympiad", <><path d="M8 3.5 10.5 9M16 3.5 13.5 9" /><circle cx="12" cy="14.5" r="5.5" /><path d="m12 12 .9 1.7 1.8.3-1.3 1.3.3 1.8-1.7-.9-1.7.9.3-1.8L9.3 14l1.8-.3z" /></>);
export const IconContest = icon("Contest", <><path d="M7.5 4.5h9v4.5a4.5 4.5 0 0 1-9 0z" /><path d="M7.5 6.5H5a2.5 2.5 0 0 0 2.6 3.4M16.5 6.5H19a2.5 2.5 0 0 1-2.6 3.4M12 13.5v3.5M8.5 20h7M9.5 17h5" /></>);
export const IconSummer = icon("Summer", <><circle cx="12" cy="12" r="3.75" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>);
export const IconScholarship = icon("Scholarship", <><path d="M2.5 9.5 12 5l9.5 4.5L12 14z" /><path d="M6.5 11.5v4.2c1.5 1.4 3.4 2.1 5.5 2.1s4-.7 5.5-2.1v-4.2M21.5 9.5v5" /></>);

export const TYPE_ICON = {
  olympiad: IconOlympiad,
  contest_grant: IconContest,
  summer_program: IconSummer,
  scholarship: IconScholarship,
} as const;
