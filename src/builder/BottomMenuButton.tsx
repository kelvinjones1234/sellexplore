
export default function BottomMenuButton({
  icon,
  label,
  isActive,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 sm:flex-none sm:w-20 h-full flex flex-col items-center justify-center gap-1 transition-all duration-200 ${isActive ? "text-[var(--color-brand-primary)]" : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)]"}`}
    >
      <div
        className={`p-1.5 rounded-xl ${isActive ? "bg-[var(--color-brand-primary)]/10" : ""}`}
      >
        {icon}
      </div>
      <span
        className={`text-[.6rem] sm:text-[.8rem] ${isActive ? "font-bold" : "font-medium"}`}
      >
        {label}
      </span>
    </button>
  );
}
