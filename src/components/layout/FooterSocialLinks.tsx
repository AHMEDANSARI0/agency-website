import React from "react";
import { Globe2 } from "lucide-react";
import { getSocialPlatform, type FooterSocialLink } from "@/features/admin/footer-social";
import { SOCIAL_ICON_PATHS } from "@/components/layout/social-icon-paths";

interface FooterSocialLinksProps {
  links: FooterSocialLink[];
  companyName: string;
  heading?: string;
  className?: string;
}

/** Icon row for the footer. Renders nothing when no profile link is saved. */
export function FooterSocialLinks({ links, companyName, heading, className = "" }: FooterSocialLinksProps) {
  if (!links.length) return null;
  return (
    <nav aria-label={heading || `${companyName} on social media`} className={`mt-footer-social ${className}`.trim()}>
      {heading ? <p className="mt-footer-social-heading">{heading}</p> : null}
      <ul className="mt-footer-social-list">
        {links.map((link) => {
          const platform = getSocialPlatform(link.platform);
          const path = SOCIAL_ICON_PATHS[platform.id];
          const name = link.label || `${companyName} on ${platform.id === "website" ? "the web" : platform.label}`;
          return (
            <li key={link.id}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer me"
                aria-label={name}
                title={name}
                className="mt-footer-social-link"
                data-platform={platform.id}
              >
                {path ? (
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                    <path fill="currentColor" d={path} />
                  </svg>
                ) : (
                  <Globe2 aria-hidden="true" className="h-[18px] w-[18px]" />
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
