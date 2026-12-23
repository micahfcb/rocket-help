/** One line set on a grid of 48, stroke 4.5, round ends. The page cuts them into metal with two thin edges of light. For words beside switches: buttons have modeled signs. */
const paths = {
  next: <path d="M10 24h27M27 13l10.6 11L27 35" />,
  music: <><path d="M18 34V12.5l19-3.8V30" /><circle cx="13.2" cy="34.2" r="4.8" /><circle cx="32.2" cy="30.2" r="4.8" /></>,
  sound: <><path d="M9 19.5v9h6.6L25 36V12l-9.4 7.500Z" /><path d="M31.500 18.500a8 8 0 0 1 0 11M36.500 13.500a15 15 0 0 1 0 21" /></>,
  hand: <><rect x="6" y="11" width="36" height="26" rx="5" /><circle cx="31.500" cy="27.500" r="4.200" className="solid" /></>,
  calm: <path d="M7 19c4.300-5 8.500-5 12.800 0s8.500 5 12.800 0 6-4.500 8.400-3.500M7 31c4.300-5 8.500-5 12.800 0s8.500 5 12.800 0 6-4.500 8.400-3.500" />,
} as const;

export type SignName = keyof typeof paths;

export const Sign = ({ name, className = "" }: { name: SignName; className?: string }) => (
  <svg className={`sign ${className}`} viewBox="0 0 48 48" aria-hidden="true">{paths[name]}</svg>
);
