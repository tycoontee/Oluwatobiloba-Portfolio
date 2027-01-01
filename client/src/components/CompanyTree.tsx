import { useState } from "react";
import { config } from "../config";
import type { Company, Industry } from "../types";

interface Props {
  industries: Industry[];
  companies: Company[];
}

function monthYear(value: string) {
  return new Date(value).toLocaleDateString("en", { month: "short", year: "numeric" });
}

function dateRange(company: Company) {
  const start = company.startedAt ? monthYear(company.startedAt) : "";
  if (company.isCurrent) return `${start ? `${start} – ` : ""}Present`;
  if (company.endedAt) return `${start ? `${start} – ` : ""}${monthYear(company.endedAt)}`;
  return start || "Add work dates";
}

export default function CompanyTree({ industries, companies }: Props) {
  const [expandedCompanies, setExpandedCompanies] = useState<Record<number, boolean>>({});

  const toggleDescription = (companyId: number) => {
    setExpandedCompanies((current) => ({ ...current, [companyId]: !current[companyId] }));
  };

  return (
    <div className="company-tree">
      <div className="company-tree-root">
        <span className="company-tree-avatar">
          {config.profileImage ? <img src={config.profileImage} alt="" /> : config.initials}
        </span>
        <span><small>WORK &amp; INDUSTRIES</small><strong>{config.name}</strong></span>
      </div>

      {industries.length === 0 ? (
        <p className="empty company-tree-empty">Company and industry experience will appear here as it is added.</p>
      ) : (
        <ul className="company-industry-grid">
          {industries.map((industry) => {
            const industryCompanies = companies.filter((company) => company.industryId === industry.id);
            return (
              <li className="company-industry" key={industry.id}>
                <div className="industry-node">
                  <span className="industry-node-mark" aria-hidden="true">✳</span>
                  <span><small>INDUSTRY</small><strong>{industry.name}</strong></span>
                  <span className="industry-count">{industryCompanies.length}</span>
                </div>
                {industryCompanies.length === 0 ? (
                  <p className="company-empty">No companies added yet.</p>
                ) : (
                  <ul className="company-branch">
                    {industryCompanies.map((company) => (
                      <li className="company-node" key={company.id}>
                        <article className="company-card">
                          <div className="company-card-heading">
                            <div className="company-brand">
                              {company.logoUrl && <span className="company-logo"><img src={company.logoUrl} alt={`${company.name} logo`} loading="lazy" /></span>}
                              <h4>{company.name}</h4>
                            </div>
                            <span className={`company-current${company.isCurrent ? "" : " is-past"}`}>{company.isCurrent ? "Current" : "Past"}</span>
                          </div>
                          {company.role && <p className="company-role">{company.role}</p>}
                          {company.location && <p className="company-location">⌖ {company.location}</p>}
                          {(company.locationType || company.employmentType) && (
                            <p className="company-type">
                              {[company.locationType, company.employmentType].filter(Boolean).join(" · ")}
                            </p>
                          )}
                          <p className="company-period">{dateRange(company)}</p>
                          {company.description && (
                            <div className="company-description-wrap">
                              <p className={`company-description${expandedCompanies[company.id] ? " expanded" : ""}`}>
                                {company.description}
                              </p>
                              {company.description.length > 180 && (
                                <button type="button" className="link-btn company-description-toggle" onClick={() => toggleDescription(company.id)}>
                                  {expandedCompanies[company.id] ? "Show less" : "Read more"}
                                </button>
                              )}
                            </div>
                          )}
                          {company.websiteUrl && (
                            <a className="company-link" href={company.websiteUrl} target="_blank" rel="noreferrer">
                              Company website <span aria-hidden="true">↗</span>
                            </a>
                          )}
                        </article>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
