import React, { useEffect, useState } from 'react';
import { Check, Copy, Link2 } from 'lucide-react';

/* Copies one thing (a page's address, a number, an email) and says so. */

const copy = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* Older phones, and pages opened inside another app: the long way round. */
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
};

const CopyButton: React.FC<{
  text: string;
  /** What it does, in words: "Copy link". Shown, or read out if `iconOnly`. */
  label: string;
  iconOnly?: boolean;
  className?: string;
}> = ({ text, label, iconOnly = false, className = '' }) => {
  const [said, setSaid] = useState('');
  useEffect(() => {
    if (!said) return;
    const t = window.setTimeout(() => setSaid(''), 2500);
    return () => window.clearTimeout(t);
  }, [said]);

  const Icon = said === 'Copied' ? Check : iconOnly ? Copy : Link2;
  return (
    <button
      type="button"
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      onClick={() => void copy(text).then((ok) => setSaid(ok ? 'Copied' : 'Could not copy'))}
      /* The space round it is taken back by the margins: a full-size target
         for a thumb, with nothing on the page moved to make room. */
      className={`relative inline-flex items-center gap-1.5 font-semibold text-amber-600 hover:text-amber-900 transition-colors print:hidden ${iconOnly ? 'p-3.5 -m-3.5' : 'px-2 py-3 -mx-2 -my-3'} ${className}`}
    >
      <Icon className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      {!iconOnly && <span>{said || label}</span>}
      {iconOnly && said && (
        <span aria-hidden="true" className="absolute left-full top-1/2 z-10 ml-[-6px] -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white">
          {said}
        </span>
      )}
      <span role="status" className="sr-only">{said}</span>
    </button>
  );
};

export default CopyButton;
