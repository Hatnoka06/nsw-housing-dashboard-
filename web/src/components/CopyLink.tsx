import { Link2 } from 'lucide-react';
import { useState } from 'react';

export function CopyLink({ label = 'Copy link' }: { label?: string }) {
  const [message, setMessage] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage('Link copied');
    } catch {
      setMessage('Copy the address bar instead');
    }
    window.setTimeout(() => setMessage(''), 2500);
  };
  return (
    <button type="button" className="btn" onClick={copy}>
      <Link2 size={16} aria-hidden="true" />
      <span aria-live="polite">{message || label}</span>
    </button>
  );
}
