"use client";
import { useId } from "react";
import {
  SYMBOL_PATH,
  SIGHTLINE_PATH,
  WORDMARK_PATH,
  LOGO_VIEWBOX,
} from "@/lib/brand";

export function BrandSymbol({ size = 32 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <mask
          id={`sophia-${id}`}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="72"
          height="72"
        >
          <rect width="72" height="72" fill="white" />
          <path d={SIGHTLINE_PATH} fill="black" />
        </mask>
      </defs>
      <g transform="translate(3 -1)" mask={`url(#sophia-${id})`}>
        <path d={SYMBOL_PATH} fill="currentColor" />
      </g>
    </svg>
  );
}
export function BrandLogo({ width = 158 }: { width?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      className="brand-lockup"
      width={width}
      height={(width * 88) / 296}
      viewBox={LOGO_VIEWBOX}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <mask
          id={`logo-${id}`}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="72"
          height="72"
        >
          <rect width="72" height="72" fill="white" />
          <path d={SIGHTLINE_PATH} fill="black" />
        </mask>
      </defs>
      <g transform="translate(3 7)">
        <path
          d={SYMBOL_PATH}
          fill="var(--accent, #FF8B70)"
          mask={`url(#logo-${id})`}
        />
      </g>
      <path
        transform="translate(88 12)"
        d={WORDMARK_PATH}
        fill="var(--text, #F1EFE9)"
      />
    </svg>
  );
}
