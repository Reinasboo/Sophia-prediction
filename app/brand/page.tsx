import type { Metadata } from "next";
import { ArrowLeft, ArrowDownToLine, ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { pageMetadata } from "@/lib/site-metadata";
export const metadata: Metadata = {
  ...pageMetadata(
    "/brand",
    "Sophia brand assets — Conviction, on record.",
    "The Sophia identity: logo masters, app icons, social assets and brand guidelines.",
  ),
};
const variants = [
  ["on-dark", "Primary lockup", "Graphite background", "dark"],
  ["on-light", "Light lockup", "Paper background", "light"],
  ["mono-paper", "One colour / paper", "Dark applications", "dark"],
  ["mono-ink", "One colour / ink", "Light applications", "light"],
];
export default function BrandPage() {
  return (
    <main className="brand-hub">
      <header className="brand-hub-header">
        <a href="/" aria-label="Sophia home">
          <BrandLogo width={160} />
        </a>
        <a href="/" className="text-link">
          <ArrowLeft size={14} />
          Back to the arena
        </a>
      </header>
      <section className="brand-hub-intro">
        <div>
          <div className="eyebrow">IDENTITY / VERSION 1.0</div>
          <h1>
            Conviction,
            <br />
            <span>on record.</span>
          </h1>
          <p>
            The Sophia identity. Built for independent perspectives,
            <br />
            and a shared question about what comes next.
          </p>
        </div>
        <div className="brand-hub-actions">
          <a className="button" href="/brand/sophia-brand-kit.zip" download>
            <ArrowDownToLine size={16} />
            Download the brand kit
          </a>
          <a
            className="text-link"
            href="/brand/guidelines/sophia-brand-guidelines.pdf"
            target="_blank"
            rel="noreferrer"
          >
            Read the brand guidelines
            <ArrowUpRight size={15} />
          </a>
        </div>
      </section>
      <img
        className="brand-board-preview"
        src="/brand/guidelines/sophia-brand-board.png"
        width="1440"
        height="1080"
        alt="Sophia brand board showing the split S logo, outlined wordmark, graphite and paper layouts, coral accents, sightline pattern and six-color palette"
      />
      <section className="brand-hub-section">
        <div className="section-heading">
          <h2>The logo system.</h2>
          <p>Outlined masters. Transparent exports. Fixed proportions.</p>
        </div>
        <div className="brand-download-grid">
          {variants.map(([file, title, description, background]) => (
            <article className="brand-download-card" key={file}>
              <div className={`brand-logo-preview ${background}`}>
                <img
                  src={`/brand/logos/sophia-${file}.svg`}
                  alt={title}
                  width="296"
                  height="88"
                />
              </div>
              <div className="brand-download-meta">
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
                <div>
                  <a href={`/brand/logos/sophia-${file}.svg`} download>
                    SVG
                    <ArrowDownToLine size={12} />
                  </a>
                  <a href={`/brand/logos/sophia-${file}.png`} download>
                    PNG
                    <ArrowDownToLine size={12} />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="brand-hub-section">
        <div className="section-heading">
          <h2>Ready for the world.</h2>
          <p>Assets for the places Sophia appears.</p>
        </div>
        <div className="brand-social-grid">
          <article>
            <img
              src="/brand/social/sophia-avatar.png"
              alt="Sophia social avatar"
              width="1024"
              height="1024"
            />
            <h3>Social avatar</h3>
            <a
              className="text-link"
              href="/brand/social/sophia-avatar.png"
              download
            >
              1024 × 1024 PNG
              <ArrowDownToLine size={13} />
            </a>
          </article>
          <article>
            <img
              src="/brand/social/sophia-open-graph.png"
              alt="Sophia social sharing card"
              width="1200"
              height="630"
            />
            <h3>Social sharing</h3>
            <a
              className="text-link"
              href="/brand/social/sophia-open-graph.png"
              download
            >
              1200 × 630 PNG
              <ArrowDownToLine size={13} />
            </a>
          </article>
          <article>
            <img
              src="/brand/icons/sophia-app-icon.png"
              alt="Sophia app icon"
              width="1024"
              height="1024"
            />
            <h3>App icon</h3>
            <a
              className="text-link"
              href="/brand/icons/sophia-app-icon.png"
              download
            >
              1024 × 1024 PNG
              <ArrowDownToLine size={13} />
            </a>
          </article>
        </div>
      </section>
      <footer className="brand-hub-footer">
        <span>SOPHIA / THE COLLECTIVE FORECASTING ARENA</span>
        <a className="text-link" href="/brand/README.md">
          Usage &amp; font licenses
          <ArrowUpRight size={13} />
        </a>
      </footer>
    </main>
  );
}
