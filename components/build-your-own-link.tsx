import Link from "next/link";
import { BuildYourOwnLoading } from "./build-your-own-loading";
import { Icon } from "./icon";
import styles from "./build-your-own-link.module.css";

type BuildYourOwnContentProps = {
  label?: string;
  description?: string;
  size?: "hero" | "regular" | "compact";
  labelAs?: "span" | "h3";
};

export function BuildYourOwnContent({
  label = "خودت بساز",
  description,
  size = "regular",
  labelAs: Label = "span",
}: BuildYourOwnContentProps) {
  return (
    <div className={styles.frame} data-size={size}>
      <div className={styles.surface}>
        <span className={styles.sparkle} aria-hidden="true">✦</span>
        <div className={styles.copy}>
          <Label className={styles.label}>{label}</Label>
          {description && <span className={styles.description}>{description}</span>}
        </div>
        <span className={styles.arrow}>
          <Icon name="arrow" size={size === "compact" ? 12 : 15} />
        </span>
        <BuildYourOwnLoading />
      </div>
    </div>
  );
}

export function BuildYourOwnLink({
  href = "/custom-design",
  className = "",
  "aria-label": ariaLabel,
  ...content
}: BuildYourOwnContentProps & {
  href?: string;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <Link
      href={href}
      className={`${styles.link} ${className}`}
      aria-label={ariaLabel}
      prefetch={false}
    >
      <BuildYourOwnContent {...content} />
    </Link>
  );
}
