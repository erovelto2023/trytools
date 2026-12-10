'use client';

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      style={{
        padding: '0.6rem 1.1rem',
        borderRadius: '8px',
        border: 'none',
        background: '#5c34a6',
        color: '#ffffff',
        fontWeight: 600,
        fontSize: '0.85rem',
        cursor: 'pointer'
      }}
    >
      Print run sheet
    </button>
  );
}
