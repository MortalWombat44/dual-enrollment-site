import Link from 'next/link';

/** Shown for a page that doesn't exist (or a step a student doesn't have). */
export default function NotFound() {
  return (
    <div className="frame">
      <div className="pad-sm" style={{ padding: 40, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 640 }}>
        <span id="content" tabIndex={-1} />
        <h1 style={{ margin: 0, fontSize: 40, letterSpacing: '-0.02em' }}>We can&apos;t find that page.</h1>
        <p style={{ margin: 0, fontSize: 17 }}>The link may be old, or this step isn&apos;t part of your plan.</p>
        <div><Link href="/" className="btn btn-primary">Go to my home page <span>→</span></Link></div>
      </div>
    </div>
  );
}
