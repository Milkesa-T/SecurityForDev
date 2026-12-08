import React from 'react';

export default function BrandLogo({ dark = false, subtitle = '' }) {
  return (
    <div className="sk-brand" style={{ color: dark ? '#FAF6F0' : '#2B1D14' }}>
      <svg width="34" height="34" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="19" fill="#9C3D1E" stroke="#D49B27" strokeWidth="2" />
        <path d="M11 24C11 19 15 16 20 16C25 16 29 19 29 24H11Z" fill="#FAF6F0" />
        <path d="M14 27H26L24 31H16L14 27Z" fill="#D49B27" />
        <circle cx="20" cy="13" r="2.2" fill="#D49B27" />
      </svg>
      <div>
        <div className="sk-brand-name">Selam Kitchen</div>
        {subtitle && <div className="sk-brand-sub">{subtitle}</div>}
      </div>
    </div>
  );
}
