/** One line set on a grid of 48, stroke 4.5, round ends. The page cuts them into metal with two thin edges of light. */
const paths = {
  play: <path d="M17 11.5v25a1.6 1.6 0 0 0 2.4 1.4l21-12.5a1.6 1.6 0 0 0 0-2.8l-21-12.5A1.6 1.6 0 0 0 17 11.5Z" className="solid" />,
  pause: <><rect x="14" y="12" width="7" height="24" rx="2" className="solid" /><rect x="27" y="12" width="7" height="24" rx="2" className="solid" /></>,
  again: <><path d="M37.5 24a13.5 13.5 0 1 1-4.6-10.2" /><path d="M34.4 5.6 33.6 14.6 24.8 13.4" /></>,
  back: <path d="M38 24H11M21 13 10.4 24 21 35" />,
  next: <path d="M10 24h27M27 13l10.6 11L27 35" />,
  left: <path d="M29 11 16 24l13 13" />,
  right: <path d="M19 11l13 13-13 13" />,
  map: <><circle cx="15" cy="35" r="5.5" /><circle cx="33.5" cy="12.5" r="5.5" /><path d="M20.5 35h9a6 6 0 0 0 0-11.5H19a5.6 5.6 0 0 1 0-11h8.5" /></>,
  settings: <><path d="M10 15h15M36 15h2M10 33h2M23 33h15" /><circle cx="30.5" cy="15" r="5" /><circle cx="17.5" cy="33" r="5" /></>,
  music: <><path d="M18 34V12.5l19-3.8V30" /><circle cx="13.2" cy="34.2" r="4.8" /><circle cx="32.2" cy="30.2" r="4.8" /></>,
  sound: <><path d="M9 19.5v9h6.6L25 36V12l-9.4 7.500Z" /><path d="M31.500 18.500a8 8 0 0 1 0 11M36.500 13.500a15 15 0 0 1 0 21" /></>,
  rocket: <><path d="M24 6c6 5.500 8.500 12 8.500 19v6h-17v-6C15.500 18 18 11.500 24 6Z" /><circle cx="24" cy="21" r="3.600" /><path d="M16 31l-5.500 9M32 31l5.500 9M24 32v9" /></>,
  hand: <><rect x="6" y="11" width="36" height="26" rx="5" /><circle cx="31.500" cy="27.500" r="4.200" className="solid" /></>,
  calm: <path d="M7 19c4.300-5 8.500-5 12.800 0s8.500 5 12.800 0 6-4.500 8.400-3.500M7 31c4.300-5 8.500-5 12.800 0s8.500 5 12.800 0 6-4.500 8.400-3.500" />,
  check: <path d="M11 25.500 20.500 35 38 14" />,
  up: <path d="M24 39V10M12.500 21 24 9.600 35.500 21" />,
} as const;

export type SignName = keyof typeof paths;

export const Sign = ({ name, className = "" }: { name: SignName; className?: string }) => (
  <svg className={`sign ${className}`} viewBox="0 0 48 48" aria-hidden="true">{paths[name]}</svg>
);
