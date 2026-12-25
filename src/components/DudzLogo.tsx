import type { SVGProps } from 'react'

interface DudzLogoProps extends SVGProps<SVGSVGElement> {
  accent?: string
}

/**
 * Slanted bold geometric wordmark inspired by the printed lettering on the DUDZ cans.
 */
export function DudzLogo({ accent, className = 'h-7 w-auto', ...props }: DudzLogoProps) {
  return (
    <svg
      viewBox="0 0 184 54"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="DUDZ"
      {...props}
    >
      <g transform="skewX(-10) translate(10, 0)">
        {/* D */}
        <path
          d="M2 7H22C31.5 7 37 12.2 37 22V32C37 41.8 31.5 47 22 47H2V7ZM13.5 16.5V37.5H20.8C24.2 37.5 25.5 35.6 25.5 31.5V22.5C25.5 18.4 24.2 16.5 20.8 16.5H13.5Z"
          fill="currentColor"
        />
        {/* U */}
        <path
          d="M44 7H55.5V33C55.5 36.2 57.2 37.6 60.5 37.6C63.8 37.6 65.5 36.2 65.5 33V7H77V33.2C77 42.6 70.8 47.6 60.5 47.6C50.2 47.6 44 42.6 44 33.2V7Z"
          fill="currentColor"
        />
        {/* D */}
        <path
          d="M84.5 7H104.5C114 7 119.5 12.2 119.5 22V32C119.5 41.8 114 47 104.5 47H84.5V7ZM96 16.5V37.5H103.3C106.7 37.5 108 35.6 108 31.5V22.5C108 18.4 106.7 16.5 103.3 16.5H96Z"
          fill="currentColor"
        />
        {/* Z */}
        <path
          d="M126 7H161V15.5L141 37.5H161.5V47H125V38.5L145 16.5H126V7Z"
          fill="currentColor"
        />
        {accent && (
          <path
            d="M4 50.5L160 46.2V50.5L4 53.6V50.5Z"
            fill={accent}
          />
        )}
      </g>
    </svg>
  )
}
