// import React from "react";

// export interface IconProps extends React.SVGProps<SVGSVGElement> {
//   strokeWidth?: number | string;
// }

// export type LucideIcon = (props: IconProps) => React.JSX.Element;

// /**
//  * BESPOKE ICON SYSTEM — v2 (PREMIUM TIER)
//  * ─────────────────────────────────────────────────────────────
//  * A surgically precise, cohesive iconography suite designed for
//  * modern, high-end interfaces.
//  *
//  *  - 24×24 pixel-perfect grid, constant 1.5px stroke default.
//  *  - High-Contrast Accents: Shapes are pure stroke or utilize
//  *    exactly one fully-solid accent mark (a dot, a chip, a badge)
//  *    to anchor the visual focal point.
//  *  - COMMERCE Signature (`CS_PATH`): A flawless rounded square
//  *    with a razor-sharp 45° chamfered top-right corner.
//  *  - SYSTEM/TRUST Signature (`HX_PATH`): A mathematically perfect
//  *    hexagon core, replacing dated gear and padlock motifs.
//  *  - Universal standard: stroke-linecap and stroke-linejoin
//  *    set to 'round' to soften the strict geometry.
//  */

// const CS_PATH =
//   "M5 3 h10 l6 6 v10 a2 2 0 0 1 -2 2 H5 a2 2 0 0 1 -2 -2 V5 a2 2 0 0 1 2 -2 Z";
// const HX_PATH = "M12 2.5 l8.5 5 v9 l-8.5 5 l-8.5 -5 v-9 Z";

// export const ArrowRightIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="4" y1="12" x2="20" y2="12" />
//     <path d="m14 6 6 6-6 6" />
//   </svg>
// );

// export const CameraIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
//     <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
//     <circle cx="12" cy="14" r="3.5" />
//     <circle cx="18" cy="11" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const ChevronDownIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m5 9 7 7 7-7" />
//   </svg>
// );

// export const ChevronLeftIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m15 19-7-7 7-7" />
//   </svg>
// );

// export const ChevronRightIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m9 19 7-7-7-7" />
//   </svg>
// );

// export const CreditCardIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="2" y="5" width="20" height="14" rx="3" />
//     <line x1="2" y1="10" x2="22" y2="10" />
//     <circle cx="7" cy="15" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const EditIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M17 3.5a2.1 2.1 0 0 1 3 3L7.5 19.5 3 21l1.5-4.5Z" />
//     <path d="m14 7 3 3" />
//   </svg>
// );

// export const ExternalLinkIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M14 4h6v6" />
//     <path d="M10 14 20 4" />
//     <path d="M18 13v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" />
//   </svg>
// );

// export const EyeIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M2 12c3-5.5 7-8 10-8s7 2.5 10 8c-3 5.5-7 8-10 8s-7-2.5-10-8Z" />
//     <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const EyeOffIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M10.2 10.2A2.5 2.5 0 0 0 13.8 13.8" fill="currentColor" stroke="none" />
//     <path d="M4 4c-1.2 1.9-2 4-2 8 3 5.5 7 8 10 8 2.2 0 4.2-.7 6-1.9" />
//     <path d="M20 20c1.2-1.9 2-4 2-8-3-5.5-7-8-10-8-2.2 0-4.2.7-6 1.9" />
//     <line x1="3" y1="3" x2="21" y2="21" />
//   </svg>
// );

// export const InstagramIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="3" width="18" height="18" rx="5" />
//     <circle cx="12" cy="12" r="3.5" />
//     <circle cx="17" cy="7" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const LayoutDashboardIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="3" width="7" height="9" rx="2" />
//     <rect x="14" y="3" width="7" height="5" rx="2" fill="currentColor" stroke="none" />
//     <rect x="14" y="11" width="7" height="10" rx="2" />
//     <rect x="3" y="15" width="7" height="6" rx="2" />
//   </svg>
// );

// export const LinkedinIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="3" width="18" height="18" rx="4" />
//     <line x1="8" y1="10.5" x2="8" y2="17" />
//     <circle cx="8" cy="7.5" r="1.25" fill="currentColor" stroke="none" />
//     <path d="M12 17v-4a2.5 2.5 0 0 1 5 0v4" />
//     <line x1="12" y1="10.5" x2="12" y2="17" />
//   </svg>
// );

// export const LogOutIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M10 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
//     <path d="m15 16 5-4-5-4" />
//     <line x1="20" y1="12" x2="8" y2="12" />
//   </svg>
// );

// export const MapPinIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 0 1 16 0Z" />
//     <circle cx="12" cy="10" r="2.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const MenuIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="4" y1="6" x2="20" y2="6" />
//     <line x1="4" y1="12" x2="16" y2="12" />
//     <line x1="4" y1="18" x2="20" y2="18" />
//   </svg>
// );

// export const MoonIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
//     <circle cx="19" cy="5" r="1" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const PackageIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d={CS_PATH} />
//     <line x1="5" y1="9" x2="15" y2="9" />
//     <rect x="15" y="6" width="3" height="3" rx="1" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const SettingsIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d={HX_PATH} />
//     <circle cx="12" cy="12" r="3.5" />
//     <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const ShoppingCartIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M3 4h3l2.5 10.5a2 2 0 0 0 2 1.5h8a2 2 0 0 0 2-1.5L22 7H7" />
//     <circle cx="10" cy="20" r="1.5" fill="currentColor" stroke="none" />
//     <circle cx="18" cy="20" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const StoreIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d={CS_PATH} />
//     <line x1="5" y1="10" x2="16" y2="10" />
//     <line x1="12" y1="14" x2="12" y2="21" />
//     <circle cx="18" cy="7" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const SunIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="12" cy="12" r="4" />
//     <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
//     <path d="M12 3v2M12 19v2M21 12h-2M5 12H3M18.4 5.6l-1.4 1.4M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6" />
//   </svg>
// );

// export const TruckIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="2" y="6" width="13" height="10" rx="2" />
//     <path d="M15 10h3l3 3v3h-2" />
//     <circle cx="6" cy="18" r="2" fill="currentColor" stroke="none" />
//     <circle cx="17" cy="18" r="2" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const TwitterIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M22 4s-.7 1.8-2 3c1.5 9-9 16-17 11a10 10 0 0 0 6-2c-3.5 0-5.5-2.5-5.5-5 1 .3 2 .3 3 0-3.5-1.5-5-5-5-8 1 1 2 1 3 1-3-2-4-5-2-8 3 4 8 6 12 7-1-4 3-7 6-5 1 0 2-1 2-1z" />
//   </svg>
// );

// export const UserIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
//     <circle cx="12" cy="7" r="4" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const UsersIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
//     <circle cx="9" cy="7" r="4" fill="currentColor" stroke="none" />
//     <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
//     <path d="M16 3.13a4 4 0 0 1 0 7.75" />
//   </svg>
// );

// export const XIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="5" y1="5" x2="19" y2="19" />
//     <line x1="19" y1="5" x2="5" y2="19" />
//   </svg>
// );

// export const AlertCircleIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="12" cy="12" r="9.5" />
//     <line x1="12" y1="7" x2="12" y2="13" />
//     <circle cx="12" cy="17" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const AlertTriangleIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m12 2.5 9.7 16.8a1.7 1.7 0 0 1-1.5 2.7H3.8a1.7 1.7 0 0 1-1.5-2.7Z" />
//     <line x1="12" y1="9" x2="12" y2="14" />
//     <circle cx="12" cy="18" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const AlignCenterIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="4" y1="6" x2="20" y2="6" />
//     <line x1="7" y1="12" x2="17" y2="12" />
//     <line x1="4" y1="18" x2="20" y2="18" />
//   </svg>
// );

// export const AlignLeftIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="4" y1="6" x2="20" y2="6" />
//     <line x1="4" y1="12" x2="14" y2="12" />
//     <line x1="4" y1="18" x2="20" y2="18" />
//   </svg>
// );

// export const AlignRightIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="4" y1="6" x2="20" y2="6" />
//     <line x1="10" y1="12" x2="20" y2="12" />
//     <line x1="4" y1="18" x2="20" y2="18" />
//   </svg>
// );

// export const ArrowDownLeftIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M17 7 7 17" />
//     <path d="M17 17H7V7" />
//   </svg>
// );

// export const ArrowLeftIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m10 6-6 6 6 6" />
//     <line x1="20" y1="12" x2="4" y2="12" />
//   </svg>
// );

// export const ArrowUpDownIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m21 16-4 4-4-4" />
//     <line x1="17" y1="20" x2="17" y2="4" />
//     <path d="m3 8 4-4 4 4" />
//     <line x1="7" y1="4" x2="7" y2="20" />
//   </svg>
// );

// export const ArrowUpRightIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M7 7h10v10" />
//     <path d="M7 17 17 7" />
//   </svg>
// );

// export const BadgeCheckIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d={HX_PATH} />
//     <path d="m9 12 2.5 2.5 4-4.5" />
//   </svg>
// );

// export const BanknoteIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="2" y="6" width="20" height="12" rx="3" />
//     <circle cx="12" cy="12" r="2.5" />
//     <circle cx="6" cy="9" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const BellIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M6 8a6 6 0 0 1 12 0c0 5 2 7 2 7H4s2-2 2-7Z" />
//     <circle cx="12" cy="19" r="2.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const BoldIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M7 12h6.5a3.5 3.5 0 0 0 0-7H7z" />
//     <path d="M7 12h7a4 4 0 0 1 0 8H7z" />
//   </svg>
// );

// export const CalendarIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="5" width="18" height="16" rx="3" />
//     <line x1="3" y1="11" x2="21" y2="11" />
//     <line x1="8" y1="3" x2="8" y2="6" />
//     <line x1="16" y1="3" x2="16" y2="6" />
//     <rect x="14" y="14" width="3" height="3" rx="1" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const CaseSensitiveIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m3 16 4-9 4 9" />
//     <line x1="4.5" y1="13" x2="9.5" y2="13" />
//     <circle cx="18" cy="13" r="3" />
//     <line x1="21" y1="9" x2="21" y2="16" />
//   </svg>
// );

// export const CheckCircle2Icon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="12" cy="12" r="9.5" />
//     <path d="m9 12 2.5 2.5 4-4.5" />
//   </svg>
// );

// export const CheckIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M20 6 9 17l-5-5" />
//   </svg>
// );

// export const CircleOffIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="12" cy="12" r="9.5" />
//     <line x1="4" y1="4" x2="20" y2="20" />
//   </svg>
// );

// export const ClockIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="12" cy="12" r="9.5" />
//     <path d="M12 7v5l3 3" />
//     <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const CopyIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="8" y="8" width="14" height="14" rx="3" />
//     <path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2" />
//   </svg>
// );

// export const DownloadIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
//     <path d="m7 11 5 5 5-5" />
//     <line x1="12" y1="16" x2="12" y2="3" />
//   </svg>
// );

// export const FileTextIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5Z" />
//     <path d="M14 2v6h6" />
//     <line x1="8" y1="13" x2="16" y2="13" />
//     <line x1="8" y1="17" x2="12" y2="17" />
//   </svg>
// );

// export const FilesIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M15.5 2H8.6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9.8a2 2 0 0 0 2-2V7.5Z" />
//     <path d="M3 7.6v12.8a2 2 0 0 0 2 2h9.8" />
//     <path d="M15.5 2v6h6" />
//   </svg>
// );

// export const FilmIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="2" y="3" width="20" height="18" rx="3" />
//     <line x1="7" y1="3" x2="7" y2="21" />
//     <line x1="17" y1="3" x2="17" y2="21" />
//     <line x1="2" y1="9" x2="7" y2="9" />
//     <line x1="2" y1="15" x2="7" y2="15" />
//     <line x1="17" y1="9" x2="22" y2="9" />
//     <line x1="17" y1="15" x2="22" y2="15" />
//   </svg>
// );

// export const FingerprintIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12 21c-1-3-1.5-6-1.5-9a1.5 1.5 0 0 1 3 0c0 2 .2 4.2 1 6.2" />
//     <path d="M7 19c-1-3-1.5-7-1.5-10a6.5 6.5 0 0 1 13 0" />
//     <path d="M4 17c-.7-2.5-1-5.4-1-8a9 9 0 0 1 15.5-6" />
//     <circle cx="12" cy="9" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const HeartIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
//   </svg>
// );

// export const ImageIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="3" width="18" height="18" rx="3" />
//     <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
//     <path d="m21 15-5-5L5 21" />
//   </svg>
// );

// export const ImagePlusIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7" />
//     <path d="m21 15-4-4L6 21" />
//     <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
//     <line x1="19" y1="3" x2="19" y2="9" />
//     <line x1="16" y1="6" x2="22" y2="6" />
//   </svg>
// );

// export const InfoIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="12" cy="12" r="9.5" />
//     <line x1="12" y1="16" x2="12" y2="11" />
//     <circle cx="12" cy="7" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const ItalicIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="18" y1="4" x2="11" y2="4" />
//     <line x1="13" y1="20" x2="6" y2="20" />
//     <line x1="14.5" y1="4" x2="9.5" y2="20" />
//   </svg>
// );

// export const LandmarkIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <polygon points="12 3 20 8 4 8" />
//     <line x1="4" y1="21" x2="20" y2="21" />
//     <line x1="7" y1="21" x2="7" y2="8" />
//     <line x1="12" y1="21" x2="12" y2="8" />
//     <line x1="17" y1="21" x2="17" y2="8" />
//   </svg>
// );

// export const LayersIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <polygon points="12 2 2 7 12 12 22 7 12 2" />
//     <path d="m2 12 10 5 10-5" />
//     <path d="m2 17 10 5 10-5" />
//   </svg>
// );

// export const LayoutTemplateIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="3" width="18" height="18" rx="3" />
//     <line x1="3" y1="9" x2="21" y2="9" />
//     <line x1="9" y1="21" x2="9" y2="9" />
//   </svg>
// );

// export const LinkIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.5 1.5" />
//     <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.5-1.5" />
//   </svg>
// );

// export const ListChecksIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="11" y1="6" x2="21" y2="6" />
//     <line x1="11" y1="12" x2="21" y2="12" />
//     <line x1="11" y1="18" x2="21" y2="18" />
//     <path d="m3 6 1.5 1.5L7 5" />
//     <path d="m3 12 1.5 1.5L7 11" />
//     <path d="m3 18 1.5 1.5L7 17" />
//   </svg>
// );

// export const Loader2Icon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M21 12a9 9 0 1 1-6.2-8.56" />
//   </svg>
// );

// export const LockIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="4" y="10" width="16" height="11" rx="3" />
//     <path d="M8 10V7a4 4 0 0 1 8 0v3" />
//     <circle cx="12" cy="15.5" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const MailIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="2" y="4" width="20" height="16" rx="3" />
//     <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
//   </svg>
// );

// export const MinusIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="5" y1="12" x2="19" y2="12" />
//   </svg>
// );

// export const MonitorIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="2" y="3" width="20" height="14" rx="3" />
//     <line x1="8" y1="21" x2="16" y2="21" />
//     <line x1="12" y1="17" x2="12" y2="21" />
//   </svg>
// );

// export const MoreHorizontalIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
//     <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
//     <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const PackageOpenIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M4 8v8l8 4.5 8-4.5V8" />
//     <path d="m4 8 8 4.5L20 8" />
//     <path d="m7 5.5 5-2.5 5 2.5" />
//     <line x1="12" y1="12.5" x2="12" y2="20.5" />
//     <circle cx="12" cy="12.5" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const PaintBucketIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z" />
//     <line x1="2" y1="13" x2="15" y2="13" />
//     <path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-4 2-4 .3 0 2 2.4 2 4Z" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const PaletteIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12 2a10 10 0 1 0 3.5 19.4 1.7 1.7 0 0 0-.6-3.3H13a2 2 0 0 1 0-4h4.5A3.5 3.5 0 0 0 21 10.5 8.5 8.5 0 0 0 12 2Z" />
//     <circle cx="8" cy="10" r="1.25" fill="currentColor" stroke="none" />
//     <circle cx="12" cy="6" r="1.25" fill="currentColor" stroke="none" />
//     <circle cx="16" cy="10" r="1.25" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const PauseIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
//     <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const PhoneIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
//   </svg>
// );

// export const PlayIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M6 4.5v15l14-7.5Z" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const PlusIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="5" y1="12" x2="19" y2="12" />
//     <line x1="12" y1="5" x2="12" y2="19" />
//   </svg>
// );

// export const RedoIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M21 7v6h-6" />
//     <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.5l3 2.5" />
//   </svg>
// );

// export const RefreshCwIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.7 2.7L3 8" />
//     <path d="M3 3v5h5" />
//   </svg>
// );

// export const RocketIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12 2.5c3 4 4.5 8 4.5 11 0 2-1.2 3-2.2 3H9.7c-1 0-2.2-1-2.2-3 0-3 1.5-7 4.5-11Z" />
//     <circle cx="12" cy="10.5" r="2" />
//     <path d="M7.5 13.5c-2 0-3 1.3-2.5 3.2M16.5 13.5c2 0 3 1.3 2.5 3.2" />
//     <path d="M12 16.5c-.8 1.5-1.2 2.8-1.2 3.8a1.2 1.2 0 0 0 2.4 0c0-1-.4-2.3-1.2-3.8Z" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const SaveIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
//     <rect x="8" y="13" width="8" height="7" rx="1" />
//     <line x1="8" y1="3" x2="8" y2="7" />
//   </svg>
// );

// export const SearchIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="11" cy="11" r="7.5" />
//     <line x1="21" y1="21" x2="16.5" y2="16.5" />
//   </svg>
// );

// export const ShieldCheckIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
//     <path d="m9 12 2.5 2.5 4-4.5" />
//   </svg>
// );

// export const ShieldIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
//     <line x1="12" y1="8" x2="12" y2="15" />
//   </svg>
// );

// export const ShoppingBagIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
//     <line x1="3" y1="6" x2="21" y2="6" />
//     <path d="M16 10a4 4 0 0 1-8 0" />
//     <circle cx="12" cy="15" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const SmartphoneIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="5" y="2" width="14" height="20" rx="3" />
//     <circle cx="12" cy="18" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const SpaceIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M22 17v1a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-1" />
//   </svg>
// );

// export const SquareDashedIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="3" width="18" height="18" rx="3" strokeDasharray="4 4" />
//   </svg>
// );

// export const SquareIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <rect x="3" y="3" width="18" height="18" rx="3" />
//   </svg>
// );

// export const StarIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12 2.5l3 6.3 6.7.9-4.9 4.7 1.2 6.7-6-3.2-6 3.2 1.2-6.7-4.9-4.7 6.7-.9Z" />
//   </svg>
// );

// export const TagIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z" />
//     <circle cx="7.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
//   </svg>
// );

// export const Trash2Icon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <line x1="3" y1="6" x2="21" y2="6" />
//     <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
//     <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
//     <line x1="10" y1="11" x2="10" y2="17" />
//     <line x1="14" y1="11" x2="14" y2="17" />
//   </svg>
// );

// export const TrendingUpIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
//     <polyline points="16 7 22 7 22 13" />
//   </svg>
// );

// export const UnderlineIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M6 4v6a6 6 0 0 0 12 0V4" />
//     <line x1="4" y1="20" x2="20" y2="20" />
//   </svg>
// );

// export const UndoIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M3 7v6h6" />
//     <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.5L3 13" />
//   </svg>
// );

// export const UploadIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
//     <polyline points="17 8 12 3 7 8" />
//     <line x1="12" y1="3" x2="12" y2="15" />
//   </svg>
// );

// export const XCircleIcon = ({ className = "w-6 h-6", strokeWidth = 1.5, ...props }: IconProps) => (
//   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...props}>
//     <circle cx="12" cy="12" r="9.5" />
//     <line x1="15" y1="9" x2="9" y2="15" />
//     <line x1="9" y1="9" x2="15" y2="15" />
//   </svg>
// );

import React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  strokeWidth?: number | string;
}

export type LucideIcon = (props: IconProps) => React.JSX.Element;

/**
 * BESPOKE ICON SYSTEM — v2 (PREMIUM TIER)
 * ─────────────────────────────────────────────────────────────
 * A surgically precise, cohesive iconography suite designed for
 * modern, high-end interfaces.
 *
 *  - 24×24 pixel-perfect grid, constant 1.5px stroke default.
 *  - High-Contrast Accents: Shapes are pure stroke or utilize
 *    exactly one fully-solid accent mark (a dot, a chip, a badge)
 *    to anchor the visual focal point.
 *  - COMMERCE Signature (`CS_PATH`): A flawless rounded square
 *    with a razor-sharp 45° chamfered top-right corner.
 *  - SYSTEM/TRUST Signature (`HX_PATH`): A mathematically perfect
 *    hexagon core, replacing dated gear and padlock motifs.
 *  - Universal standard: stroke-linecap and stroke-linejoin
 *    set to 'round' to soften the strict geometry.
 */

const CS_PATH =
  "M5 3 h10 l6 6 v10 a2 2 0 0 1 -2 2 H5 a2 2 0 0 1 -2 -2 V5 a2 2 0 0 1 2 -2 Z";
const HX_PATH = "M12 2.5 l8.5 5 v9 l-8.5 5 l-8.5 -5 v-9 Z";

export const ArrowRightIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="4" y1="12" x2="20" y2="12" />
    <path d="m14 6 6 6-6 6" />
  </svg>
);

export const CameraIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
    <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <circle cx="12" cy="14" r="3.5" />
    <circle cx="18" cy="11" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const ChevronDownIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m5 9 7 7 7-7" />
  </svg>
);

export const ChevronLeftIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m15 19-7-7 7-7" />
  </svg>
);

export const ChevronRightIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m9 19 7-7-7-7" />
  </svg>
);

export const CreditCardIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="2" y="5" width="20" height="14" rx="3" />
    <line x1="2" y1="10" x2="22" y2="10" />
    <circle cx="7" cy="15" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const EditIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M17 3.5a2.1 2.1 0 0 1 3 3L7.5 19.5 3 21l1.5-4.5Z" />
    <path d="m14 7 3 3" />
  </svg>
);

export const ExternalLinkIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M14 4h6v6" />
    <path d="M10 14 20 4" />
    <path d="M18 13v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" />
  </svg>
);

export const EyeIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M2 12c3-5.5 7-8 10-8s7 2.5 10 8c-3 5.5-7 8-10 8s-7-2.5-10-8Z" />
    <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
  </svg>
);

export const EyeOffIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path
      d="M10.2 10.2A2.5 2.5 0 0 0 13.8 13.8"
      fill="currentColor"
      stroke="none"
    />
    <path d="M4 4c-1.2 1.9-2 4-2 8 3 5.5 7 8 10 8 2.2 0 4.2-.7 6-1.9" />
    <path d="M20 20c1.2-1.9 2-4 2-8-3-5.5-7-8-10-8-2.2 0-4.2.7-6 1.9" />
    <line x1="3" y1="3" x2="21" y2="21" />
  </svg>
);

export const InstagramIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="3.5" />
    <circle cx="17" cy="7" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const LayoutDashboardIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="7" height="9" rx="2" />
    <rect
      x="14"
      y="3"
      width="7"
      height="5"
      rx="2"
      fill="currentColor"
      stroke="none"
    />
    <rect x="14" y="11" width="7" height="10" rx="2" />
    <rect x="3" y="15" width="7" height="6" rx="2" />
  </svg>
);

export const LinkedinIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <line x1="8" y1="10.5" x2="8" y2="17" />
    <circle cx="8" cy="7.5" r="1.25" fill="currentColor" stroke="none" />
    <path d="M12 17v-4a2.5 2.5 0 0 1 5 0v4" />
    <line x1="12" y1="10.5" x2="12" y2="17" />
  </svg>
);

export const LogOutIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M10 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m15 16 5-4-5-4" />
    <line x1="20" y1="12" x2="8" y2="12" />
  </svg>
);

export const MapPinIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="2.5" fill="currentColor" stroke="none" />
  </svg>
);

export const MenuIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="16" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
);

export const MoonIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    <circle cx="19" cy="5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const PackageIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d={CS_PATH} />
    <line x1="5" y1="9" x2="15" y2="9" />
    <rect
      x="15"
      y="6"
      width="3"
      height="3"
      rx="1"
      fill="currentColor"
      stroke="none"
    />
  </svg>
);

export const SettingsIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d={HX_PATH} />
    <circle cx="12" cy="12" r="3.5" />
    <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const ShoppingCartIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M3 4h3l2.5 10.5a2 2 0 0 0 2 1.5h8a2 2 0 0 0 2-1.5L22 7H7" />
    <circle cx="10" cy="20" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="18" cy="20" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const StoreIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d={CS_PATH} />
    <line x1="5" y1="10" x2="16" y2="10" />
    <line x1="12" y1="14" x2="12" y2="21" />
    <circle cx="18" cy="7" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const SunIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="4" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <path d="M12 3v2M12 19v2M21 12h-2M5 12H3M18.4 5.6l-1.4 1.4M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6" />
  </svg>
);

export const TruckIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="2" y="6" width="13" height="10" rx="2" />
    <path d="M15 10h3l3 3v3h-2" />
    <circle cx="6" cy="18" r="2" fill="currentColor" stroke="none" />
    <circle cx="17" cy="18" r="2" fill="currentColor" stroke="none" />
  </svg>
);

export const TwitterIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M22 4s-.7 1.8-2 3c1.5 9-9 16-17 11a10 10 0 0 0 6-2c-3.5 0-5.5-2.5-5.5-5 1 .3 2 .3 3 0-3.5-1.5-5-5-5-8 1 1 2 1 3 1-3-2-4-5-2-8 3 4 8 6 12 7-1-4 3-7 6-5 1 0 2-1 2-1z" />
  </svg>
);

export const UserIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" fill="currentColor" stroke="none" />
  </svg>
);

export const UsersIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" fill="currentColor" stroke="none" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export const XIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="5" y1="5" x2="19" y2="19" />
    <line x1="19" y1="5" x2="5" y2="19" />
  </svg>
);

export const AlertCircleIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="9.5" />
    <line x1="12" y1="7" x2="12" y2="13" />
    <circle cx="12" cy="17" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const AlertTriangleIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m12 2.5 9.7 16.8a1.7 1.7 0 0 1-1.5 2.7H3.8a1.7 1.7 0 0 1-1.5-2.7Z" />
    <line x1="12" y1="9" x2="12" y2="14" />
    <circle cx="12" cy="18" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const AlignCenterIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="7" y1="12" x2="17" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
);

export const AlignLeftIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="14" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
);

export const AlignRightIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="10" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
);

export const ArrowDownLeftIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M17 7 7 17" />
    <path d="M17 17H7V7" />
  </svg>
);

export const ArrowLeftIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m10 6-6 6 6 6" />
    <line x1="20" y1="12" x2="4" y2="12" />
  </svg>
);

export const ArrowUpDownIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m21 16-4 4-4-4" />
    <line x1="17" y1="20" x2="17" y2="4" />
    <path d="m3 8 4-4 4 4" />
    <line x1="7" y1="4" x2="7" y2="20" />
  </svg>
);

export const ArrowUpRightIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M7 7h10v10" />
    <path d="M7 17 17 7" />
  </svg>
);

export const BadgeCheckIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d={HX_PATH} />
    <path d="m9 12 2.5 2.5 4-4.5" />
  </svg>
);

export const BanknoteIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="2" y="6" width="20" height="12" rx="3" />
    <circle cx="12" cy="12" r="2.5" />
    <circle cx="6" cy="9" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const BellIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M6 8a6 6 0 0 1 12 0c0 5 2 7 2 7H4s2-2 2-7Z" />
    <circle cx="12" cy="19" r="2.5" fill="currentColor" stroke="none" />
  </svg>
);

export const BoldIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M7 12h6.5a3.5 3.5 0 0 0 0-7H7z" />
    <path d="M7 12h7a4 4 0 0 1 0 8H7z" />
  </svg>
);

export const CalendarIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <line x1="3" y1="11" x2="21" y2="11" />
    <line x1="8" y1="3" x2="8" y2="6" />
    <line x1="16" y1="3" x2="16" y2="6" />
    <rect
      x="14"
      y="14"
      width="3"
      height="3"
      rx="1"
      fill="currentColor"
      stroke="none"
    />
  </svg>
);

export const CaseSensitiveIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m3 16 4-9 4 9" />
    <line x1="4.5" y1="13" x2="9.5" y2="13" />
    <circle cx="18" cy="13" r="3" />
    <line x1="21" y1="9" x2="21" y2="16" />
  </svg>
);

export const CheckCircle2Icon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="9.5" />
    <path d="m9 12 2.5 2.5 4-4.5" />
  </svg>
);

export const CheckIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export const CircleOffIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="9.5" />
    <line x1="4" y1="4" x2="20" y2="20" />
  </svg>
);

export const ClockIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 7v5l3 3" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const CopyIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="8" y="8" width="14" height="14" rx="3" />
    <path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2" />
  </svg>
);

export const DownloadIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m7 11 5 5 5-5" />
    <line x1="12" y1="16" x2="12" y2="3" />
  </svg>
);

export const FileTextIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5Z" />
    <path d="M14 2v6h6" />
    <line x1="8" y1="13" x2="16" y2="13" />
    <line x1="8" y1="17" x2="12" y2="17" />
  </svg>
);

export const FilesIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M15.5 2H8.6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9.8a2 2 0 0 0 2-2V7.5Z" />
    <path d="M3 7.6v12.8a2 2 0 0 0 2 2h9.8" />
    <path d="M15.5 2v6h6" />
  </svg>
);

export const FilmIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="2" y="3" width="20" height="18" rx="3" />
    <line x1="7" y1="3" x2="7" y2="21" />
    <line x1="17" y1="3" x2="17" y2="21" />
    <line x1="2" y1="9" x2="7" y2="9" />
    <line x1="2" y1="15" x2="7" y2="15" />
    <line x1="17" y1="9" x2="22" y2="9" />
    <line x1="17" y1="15" x2="22" y2="15" />
  </svg>
);

export const FingerprintIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12 21c-1-3-1.5-6-1.5-9a1.5 1.5 0 0 1 3 0c0 2 .2 4.2 1 6.2" />
    <path d="M7 19c-1-3-1.5-7-1.5-10a6.5 6.5 0 0 1 13 0" />
    <path d="M4 17c-.7-2.5-1-5.4-1-8a9 9 0 0 1 15.5-6" />
    <circle cx="12" cy="9" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const HeartIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
  </svg>
);

export const ImageIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
    <path d="m21 15-5-5L5 21" />
  </svg>
);

export const ImagePlusIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7" />
    <path d="m21 15-4-4L6 21" />
    <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
    <line x1="19" y1="3" x2="19" y2="9" />
    <line x1="16" y1="6" x2="22" y2="6" />
  </svg>
);

export const InfoIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="9.5" />
    <line x1="12" y1="16" x2="12" y2="11" />
    <circle cx="12" cy="7" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const ItalicIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="18" y1="4" x2="11" y2="4" />
    <line x1="13" y1="20" x2="6" y2="20" />
    <line x1="14.5" y1="4" x2="9.5" y2="20" />
  </svg>
);

export const LandmarkIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <polygon points="12 3 20 8 4 8" />
    <line x1="4" y1="21" x2="20" y2="21" />
    <line x1="7" y1="21" x2="7" y2="8" />
    <line x1="12" y1="21" x2="12" y2="8" />
    <line x1="17" y1="21" x2="17" y2="8" />
  </svg>
);

export const LayersIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <path d="m2 12 10 5 10-5" />
    <path d="m2 17 10 5 10-5" />
  </svg>
);

export const LayoutTemplateIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="9" y1="21" x2="9" y2="9" />
  </svg>
);

export const LinkIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.5 1.5" />
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.5-1.5" />
  </svg>
);

export const ListChecksIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="11" y1="6" x2="21" y2="6" />
    <line x1="11" y1="12" x2="21" y2="12" />
    <line x1="11" y1="18" x2="21" y2="18" />
    <path d="m3 6 1.5 1.5L7 5" />
    <path d="m3 12 1.5 1.5L7 11" />
    <path d="m3 18 1.5 1.5L7 17" />
  </svg>
);

export const Loader2Icon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M21 12a9 9 0 1 1-6.2-8.56" />
  </svg>
);

export const LockIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="4" y="10" width="16" height="11" rx="3" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.5" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const MailIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="2" y="4" width="20" height="16" rx="3" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);

export const MinusIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

export const MonitorIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="2" y="3" width="20" height="14" rx="3" />
    <line x1="8" y1="21" x2="16" y2="21" />
    <line x1="12" y1="17" x2="12" y2="21" />
  </svg>
);

export const MoreHorizontalIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const PackageOpenIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M4 8v8l8 4.5 8-4.5V8" />
    <path d="m4 8 8 4.5L20 8" />
    <path d="m7 5.5 5-2.5 5 2.5" />
    <line x1="12" y1="12.5" x2="12" y2="20.5" />
    <circle cx="12" cy="12.5" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const PaintBucketIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0L19 11Z" />
    <line x1="2" y1="13" x2="15" y2="13" />
    <path
      d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-4 2-4 .3 0 2 2.4 2 4Z"
      fill="currentColor"
      stroke="none"
    />
  </svg>
);

export const PaletteIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12 2a10 10 0 1 0 3.5 19.4 1.7 1.7 0 0 0-.6-3.3H13a2 2 0 0 1 0-4h4.5A3.5 3.5 0 0 0 21 10.5 8.5 8.5 0 0 0 12 2Z" />
    <circle cx="8" cy="10" r="1.25" fill="currentColor" stroke="none" />
    <circle cx="12" cy="6" r="1.25" fill="currentColor" stroke="none" />
    <circle cx="16" cy="10" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const PauseIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect
      x="6"
      y="5"
      width="4"
      height="14"
      rx="1"
      fill="currentColor"
      stroke="none"
    />
    <rect
      x="14"
      y="5"
      width="4"
      height="14"
      rx="1"
      fill="currentColor"
      stroke="none"
    />
  </svg>
);

export const PhoneIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
  </svg>
);

export const PlayIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M6 4.5v15l14-7.5Z" fill="currentColor" stroke="none" />
  </svg>
);

export const PlusIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="5" y1="12" x2="19" y2="12" />
    <line x1="12" y1="5" x2="12" y2="19" />
  </svg>
);

export const RedoIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M21 7v6h-6" />
    <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.5l3 2.5" />
  </svg>
);

export const RefreshCwIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.7 2.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const RocketIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12 2.5c3 4 4.5 8 4.5 11 0 2-1.2 3-2.2 3H9.7c-1 0-2.2-1-2.2-3 0-3 1.5-7 4.5-11Z" />
    <circle cx="12" cy="10.5" r="2" />
    <path d="M7.5 13.5c-2 0-3 1.3-2.5 3.2M16.5 13.5c2 0 3 1.3 2.5 3.2" />
    <path
      d="M12 16.5c-.8 1.5-1.2 2.8-1.2 3.8a1.2 1.2 0 0 0 2.4 0c0-1-.4-2.3-1.2-3.8Z"
      fill="currentColor"
      stroke="none"
    />
  </svg>
);

export const SaveIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
    <rect x="8" y="13" width="8" height="7" rx="1" />
    <line x1="8" y1="3" x2="8" y2="7" />
  </svg>
);

export const SearchIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="11" cy="11" r="7.5" />
    <line x1="21" y1="21" x2="16.5" y2="16.5" />
  </svg>
);

export const ShieldCheckIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    <path d="m9 12 2.5 2.5 4-4.5" />
  </svg>
);

export const ShieldIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
    <line x1="12" y1="8" x2="12" y2="15" />
  </svg>
);

export const ShoppingBagIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 0 1-8 0" />
    <circle cx="12" cy="15" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const SmartphoneIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="5" y="2" width="14" height="20" rx="3" />
    <circle cx="12" cy="18" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const SpaceIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M22 17v1a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-1" />
  </svg>
);

export const SquareDashedIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="3" strokeDasharray="4 4" />
  </svg>
);

export const SquareIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="3" />
  </svg>
);

export const StarIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12 2.5l3 6.3 6.7.9-4.9 4.7 1.2 6.7-6-3.2-6 3.2 1.2-6.7-4.9-4.7 6.7-.9Z" />
  </svg>
);

export const TagIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z" />
    <circle cx="7.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const Trash2Icon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);

export const TrendingUpIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);

export const UnderlineIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M6 4v6a6 6 0 0 0 12 0V4" />
    <line x1="4" y1="20" x2="20" y2="20" />
  </svg>
);

export const UndoIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M3 7v6h6" />
    <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.5L3 13" />
  </svg>
);

export const UploadIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

export const XCircleIcon = ({
  className = "w-6 h-6",
  strokeWidth = 1.5,
  ...props
}: IconProps) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="9.5" />
    <line x1="15" y1="9" x2="9" y2="15" />
    <line x1="9" y1="9" x2="15" y2="15" />
  </svg>
);
