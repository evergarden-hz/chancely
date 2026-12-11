"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** Time left until the end of the deadline day in Tashkent (UTC+5, no DST). */
export function Countdown({ deadline }: { deadline: string }) {
  const t = useTranslations("opp");
  const end = Date.parse(`${deadline}T23:59:59+05:00`);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (now === null || now > end) return null;
  const hoursTotal = Math.floor((end - now) / 3_600_000);
  return (
    <span className="text-[22px] font-extrabold tracking-[-0.03em] tabular-nums" aria-live="off">
      {t("countdown", { days: Math.floor(hoursTotal / 24), hours: hoursTotal % 24 })}
    </span>
  );
}
