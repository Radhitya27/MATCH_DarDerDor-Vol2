import { TriangleAlert } from "lucide-react";
import type { ReactElement } from "react";
import { getTodayDate } from "../student.data";
import { formatDate, needsSourceReview } from "../student.logic";
import type { Opportunity } from "../student.types";
import styles from "../student.module.css";

export function SourceReviewWarning({ opportunity }: Readonly<{ opportunity: Opportunity }>): ReactElement | null {
  if (!needsSourceReview(opportunity, getTodayDate())) return null;
  return <div className={styles.sourceWarning}><TriangleAlert size={16} aria-hidden="true" /><span>Confirmation needs review{opportunity.lastConfirmedAt !== null && <small>{opportunity.sourceUrl ? "Source checked" : "Sample confirmation"}: {formatDate(opportunity.lastConfirmedAt)}</small>}</span></div>;
}

export function SourceInformation({ opportunity }: Readonly<{ opportunity: Opportunity }>): ReactElement {
  const { sourceUrl, lastConfirmedAt } = opportunity;
  return <div className={styles.sourceInformation}><strong>Source information</strong>{!sourceUrl && <p>Illustrative MATCH listing.</p>}{lastConfirmedAt !== null && <p>{sourceUrl ? "Source checked" : "Confirmation date (sample)"}: {formatDate(lastConfirmedAt)}</p>}<SourceReviewWarning opportunity={opportunity} />{sourceUrl ? <a className={styles.textLink} href={sourceUrl} target="_blank" rel="noreferrer">Official source</a> : <p className={styles.helper}>An official source link is not provided for this fictional opportunity.</p>}</div>;
}
