/** Dấu hiệu LabLuyen: một đường cong và điểm M kéo được, cùng ý với màn đầu. Bản tĩnh: public/icon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--brand-fill)" />
      <path d="M6 25C11 3 15 7 17.5 15S23 27 27 9" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="12.3" cy="9.4" r="3.6" fill="#ffd970" stroke="var(--brand-fill)" strokeWidth="1.6" />
    </svg>
  )
}
