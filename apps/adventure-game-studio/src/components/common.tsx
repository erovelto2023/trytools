import React from 'react';

export type UiIconName = 'undo' | 'redo' | 'play';

export function UiIcon({ name, size = 16 }: { name: UiIconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
    className: 'ui-icon',
  };
  if (name === 'undo') {
    return (
      <svg {...common}>
        <path d="M8.5 6.5 3.5 11.5l5 5" />
        <path d="M4.4 11.5h8.9a5.6 5.6 0 0 1 0 11.2h-2.6" />
      </svg>
    );
  }
  if (name === 'redo') {
    return (
      <svg {...common}>
        <path d="m15.5 6.5 5 5-5 5" />
        <path d="M19.6 11.5h-8.9a5.6 5.6 0 0 0 0 11.2h2.6" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M8.4 5.6c0-.9 1-1.4 1.7-1l9 6.4c.7.5.7 1.5 0 2l-9 6.4c-.7.4-1.7-.1-1.7-1z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet';
  size?: 'sm' | 'md';
};

export function Button({ variant = 'secondary', size = 'md', className = '', ...rest }: ButtonProps) {
  return <button className={`btn btn-${variant} btn-${size} ${className}`.trim()} {...rest} />;
}

export function IconButton({
  label,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: React.ReactNode }) {
  return (
    <button className="icon-btn" title={label} aria-label={label} {...rest}>
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
  inline = false,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  inline?: boolean;
}) {
  return (
    <label className={`field ${inline ? 'field-inline' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props;
  return <input className={`input ${className}`.trim()} {...rest} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = '', ...rest } = props;
  return <textarea className={`input textarea ${className}`.trim()} {...rest} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = '', children, ...rest } = props;
  return (
    <select className={`input select ${className}`.trim()} {...rest}>
      {children}
    </select>
  );
}

export function ColorField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="color-field">
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#e2b48d'}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Choose colour"
      />
      <span className="mono">{value.toUpperCase()}</span>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track">
        <span className="toggle-thumb" />
      </span>
      <span>{label}</span>
    </label>
  );
}

export function Section({
  title,
  hint,
  actions,
  children,
}: {
  title: string;
  hint?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="section">
      <header className="section-head">
        <h3>{title}</h3>
        {actions}
      </header>
      {hint && <p className="section-hint">{hint}</p>}
      <div className="section-body">{children}</div>
    </section>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'gold' | 'teal' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function KeyCap({ children }: { children: React.ReactNode }) {
  return <span className="keycap">{children}</span>;
}
