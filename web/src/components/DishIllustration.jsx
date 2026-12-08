import React from 'react';

const PALETTES = {
  Main: { bg: '#FDF0E8', plate: '#9C3D1E', accent: '#D49B27' },
  Platter: { bg: '#EEF6EE', plate: '#2F6F4E', accent: '#D49B27' },
  Drink: { bg: '#FEF6E4', plate: '#B45309', accent: '#F59E0B' },
  Dessert: { bg: '#FDF2F8', plate: '#9D174D', accent: '#FBBF24' },
};

export default function DishIllustration({ name = '', category = 'Main', imageUrl = '' }) {
  if (imageUrl && imageUrl.startsWith('http')) {
    return <img src={imageUrl} alt={name} className="sk-dish-img" />;
  }

  const p = PALETTES[category] || PALETTES.Main;
  const isDrink = category === 'Drink';

  return (
    <div className="sk-dish-illus" style={{ background: p.bg }} aria-hidden="true">
      <svg viewBox="0 0 120 80" width="100%" height="100%">
        {isDrink ? (
          <>
            <ellipse cx="60" cy="66" rx="22" ry="5" fill="rgba(43,29,20,0.12)" />
            <path d="M46 28C46 22 52 18 60 18C68 18 74 22 74 28L70 62H50L46 28Z" fill={p.plate} />
            <ellipse cx="60" cy="26" rx="13" ry="4" fill={p.accent} />
            <path d="M73 32C80 32 82 42 73 46" stroke={p.plate} strokeWidth="3.5" fill="none" />
          </>
        ) : (
          <>
            <ellipse cx="60" cy="44" rx="34" ry="24" fill="#E8D8C3" stroke={p.plate} strokeWidth="2.5" />
            <ellipse cx="60" cy="44" rx="28" ry="19" fill="#F5EBD9" />
            <circle cx="50" cy="40" r="8" fill={p.plate} />
            <circle cx="67" cy="39" r="7" fill={p.accent} />
            <circle cx="59" cy="51" r="7" fill="#3F7D4C" />
            <circle cx="71" cy="50" r="5" fill="#B91C1C" />
          </>
        )}
      </svg>
    </div>
  );
}
