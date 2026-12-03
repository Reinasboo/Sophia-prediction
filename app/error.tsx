"use client";
import { BrandLogo } from "@/components/brand-logo";
export default function ErrorPage({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main className="recovery-page">
      <a href="/" aria-label="Sophia home">
        <BrandLogo />
      </a>
      <div>
        <span className="eyebrow">SOMETHING WENT WRONG</span>
        <h1>Let’s try that again.</h1>
        <p>
          We couldn’t open this page. Try again, or return to your workspace.
        </p>
        <div className="recovery-actions">
          <button className="button" onClick={retry}>
            Try again
          </button>
          <a className="button secondary" href="/">
            Go to workspace
          </a>
        </div>
      </div>
    </main>
  );
}
