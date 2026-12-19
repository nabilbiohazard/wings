"use client";

import { useLinkStatus } from "next/link";
import styles from "./build-your-own-link.module.css";

export function BuildYourOwnLoading() {
  const { pending } = useLinkStatus();

  return (
    <>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {pending ? "در حال باز کردن استودیوی طراحی…" : ""}
      </span>
      {pending && (
        <span className={styles.loading} aria-hidden="true" lang="en" dir="ltr">
          <span className={styles.loadingRing} />
          WINGS
        </span>
      )}
    </>
  );
}
