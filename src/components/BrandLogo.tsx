import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showKorean?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showKorean = true,
  className = '',
}) => {
  const iconDim =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';
  const textClass =
    size === 'sm'
      ? 'text-[15px] font-bold tracking-tight'
      : size === 'lg'
      ? 'text-2xl font-bold tracking-tight'
      : 'text-lg sm:text-xl font-bold tracking-tight';

  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none ${className}`}
    >
      <svg
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <path
          d="M22.5 5.5C14.2 5.5 7.4 10.6 6.2 18.8C6 20.1 6.1 21.3 6.3 22.1C7.1 22.3 8.3 22.4 9.6 22.2C17.8 21 22.9 14.2 22.5 5.5Z"
          fill="var(--accent-soft)"
          stroke="var(--accent-primary)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M5.5 22.9C9.6 18.8 13.8 14.6 18.4 10.4"
          stroke="var(--accent-primary)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
      <span className={`${textClass} inline-flex items-baseline`}>
        <span>HARUON</span>
        {showKorean && (
          <>
            <span className="text-[var(--accent-primary)] mx-0.5">.</span>
            <span className="text-[0.78em] font-semibold tracking-normal text-[var(--text-secondary)]">
              하루온
            </span>
          </>
        )}
      </span>
    </span>
  );
};
