import { useEffect, useMemo, useRef, useState } from "react";

type AnalysisSection = {
  title: string;
  content: string;
};

type OutputPanelProps = {
  isLoading: boolean;
  sections: AnalysisSection[];
  league?: string;
  date?: string;
  homeTeam?: string;
  awayTeam?: string;
  onBack?: () => void;
};

const OutputPanel = ({
  isLoading,
  sections,
  league,
  date,
  homeTeam,
  awayTeam,
  onBack,
}: OutputPanelProps) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [activeSection, setActiveSection] = useState<number>(0);

  const safeSections = useMemo(() => sections ?? [], [sections]);

  useEffect(() => {
    if (!safeSections.length) {
      return;
    }
    setActiveSection(0);
  }, [safeSections]);

  useEffect(() => {
    if (!listRef.current) {
      return;
    }
    const activeButton = listRef.current.querySelector<HTMLButtonElement>(
      ".output-item.active"
    );
    activeButton?.scrollIntoView({ block: "nearest" });
  }, [activeSection]);

  return (
    <section className="builder output-full">
      <div className="panel prompt-panel">
        <div className="panel-header panel-top">
          <div className="output-meta">
            <h4 className="meta-title">
              {homeTeam?.trim() || "Domácí"} vs {awayTeam?.trim() || "Hosté"}
            </h4>
            <div className="meta-tags">
              <span>{league?.trim() || "Liga TBD"}</span>
              <span>{date?.trim() || "Datum TBD"}</span>
            </div>
          </div>
          {onBack ? (
            <button type="button" className="ghost" onClick={onBack}>
              Začít znovu
            </button>
          ) : null}
        </div>
        {isLoading ? (
          <div className="prompt-output">
            <div className="loading-block">
              <div className="loading-graphic">
                <span className="loading-dot" />
                <span className="loading-dot" />
                <span className="loading-dot" />
              </div>
              <div>
                <p className="loading-title">Připravuji prompt</p>
                <p className="loading-subtitle">Skládám instrukce pro AI...</p>
              </div>
            </div>
          </div>
        ) : safeSections.length ? (
          <div className="output-split">
            <div className="output-list" ref={listRef}>
              {safeSections.map((section, index) => (
                <button
                  key={`${section.title}-${index}`}
                  type="button"
                  className={`output-item ${
                    index === activeSection ? "active" : ""
                  }`}
                  onClick={() => setActiveSection(index)}
                >
                  {section.title}
                </button>
              ))}
            </div>
            <div className="output-detail">
              <h4>{safeSections[activeSection]?.title ?? "Prompt"}</h4>
              <pre className="prompt-preview">
                {safeSections[activeSection]?.content ?? ""}
              </pre>
            </div>
          </div>
        ) : (
          <div className="prompt-output">
            Vyplňte pole a klikněte na "Vygenerovat analýzu + tipy".
          </div>
        )}
      </div>
    </section>
  );
};

export default OutputPanel;
