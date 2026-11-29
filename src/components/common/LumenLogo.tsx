import { useState } from 'react';

interface LumenLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  darkText?: boolean;
  iconOnly?: boolean;
}

export function LumenLogo({
  size = 'md',
  showTagline = false,
  darkText = false,
  iconOnly = false,
}: LumenLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const iconDims =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`relative flex ${iconDims} shrink-0 items-center justify-center rounded-xl overflow-hidden shadow-lg`}
        style={{
          background: '#02050d',
          border: '1px solid rgba(55, 129, 252, 0.4)',
          boxShadow: '0 0 16px -2px rgba(25, 81, 252, 0.45)',
        }}
      >
        {!imgFailed ? (
          <img
            src="/lumen-logo.jpg"
            alt="Lumen"
            className="h-full w-full object-contain p-0.5"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <svg
            viewBox="0 0 32 32"
            className="h-5 w-5"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M16 4L26 10V22L16 28L6 22V10L16 4Z"
              stroke="#CBEAFF"
              strokeWidth="2"
            />
            <path
              d="M16 9V23M10 13L16 16.5L22 13"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>

      {!iconOnly && (
        <div className="leading-tight">
          <div
            className={`font-display font-bold tracking-tight ${
              size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base'
            }`}
            style={{ color: darkText ? '#050505' : undefined }}
          >
            Lumen
          </div>
          {showTagline && (
            <div
              className="text-[11px] font-medium"
              style={{ color: darkText ? '#0B2CB1' : 'var(--azure-bright)' }}
            >
              Illuminate the Unwritten Process
            </div>
          )}
        </div>
      )}
    </div>
  );
}
