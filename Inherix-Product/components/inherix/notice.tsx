import * as React from "react";
import { Info } from "lucide-react";

import { cn } from "@/lib/utils";

function Notice({
  title,
  children,
  className,
  variant = "default",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "highlight-blue" | "highlight-green";
}) {
  const variantStyles = {
    default: "border-[#DCE3EC] bg-[#F8FAFD] text-[#334155]",
    "highlight-blue": "border-[#163B8C] bg-[#163B8C] text-white shadow-md font-medium",
    "highlight-green": "border-[#059669] bg-[#059669] text-white shadow-md font-medium",
  };

  const iconStyles = {
    default: "text-[#163B8C]",
    "highlight-blue": "text-white",
    "highlight-green": "text-white",
  };

  const titleStyles = {
    default: "text-[#0F172A]",
    "highlight-blue": "text-white font-bold text-base",
    "highlight-green": "text-white font-bold text-base",
  };

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-[20px] border p-4 text-sm leading-6 transition-all",
        variantStyles[variant],
        className
      )}
    >
      <Info className={cn("mt-0.5 h-5 w-5 shrink-0", iconStyles[variant])} />
      <div>
        {title ? <p className={cn("font-semibold", titleStyles[variant])}>{title}</p> : null}
        <div className="font-semibold">{children}</div>
      </div>
    </div>
  );
}

export { Notice };

