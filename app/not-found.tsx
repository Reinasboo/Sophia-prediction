import { BrandLogo } from "@/components/brand-logo";
export default function NotFound() {
  return (
    <main className="recovery-page">
      <a href="/" aria-label="Sophia home">
        <BrandLogo />
      </a>
      <div>
        <span className="eyebrow">PAGE NOT FOUND</span>
        <h1>This link doesn’t lead anywhere.</h1>
        <p>
          The page may have moved, or the link may be incomplete. Your
          predictions are still in your workspace.
        </p>
        <a className="button" href="/">
          Go to workspace
        </a>
      </div>
    </main>
  );
}
