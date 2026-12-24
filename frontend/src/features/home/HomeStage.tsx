import { InstallCommandBar } from "./InstallCommandBar";

/* Server-rendered chrome: the scrubber rail and the fixed architectural
   stage. OriginalHome's scroll engine reaches these elements by id and wires
   rail clicks via data-jump, so React never hydrates this subtree. */
export function HomeStage() {
  return (
    <>
      {/* Minimalist Scene Scrubber Rail (z-index: 45).
          data-jump values mirror UC_P0/beat positions in OriginalHome. */}
      <nav id="scene-rail" className="is-light-scene" aria-label="Scenes">
        {[
          { p: "0", label: "01 Overview", aria: "Jump to Overview" },
          // 0.4 == UC_P0 (start of the use-case carousel scroll window)
          { p: "0.4", label: "02 Use Cases", aria: "Jump to Use Cases" },
          { p: "0.92", label: "03 Download", aria: "Jump to Download" },
        ].map((item, idx) => (
          <button
            key={item.label}
            type="button"
            className={`rail-btn${idx === 0 ? " is-active" : ""}`}
            aria-label={item.aria}
            data-jump={item.p}
          >
            <span className="rail-label">{item.label}</span>
            <span className="rail-dot" />
          </button>
        ))}
      </nav>

      {/* Fixed Architectural Stage (z-index: 10) */}
      <div id="stage">
        <div className="stage-canvas">
          {/* Scene 1: Light Studio */}
          <section className="scene is-active" id="scene-1">
            <div className="layer z-scene s1-wall" id="s1-wall" aria-hidden="true">
              <div className="s1-beam" />
              <div className="s1-floor" />
            </div>

            <h1 id="cover-title">BREVOX</h1>

            <div className="layer z-mid" id="s1-mid">
              <div className="s1-console-wrap">
                <p className="s1-tagline">
                  Voice-to-prompt dictation — speak once, get a perfect prompt.
                  RAM-only audio, your Gemini key, zero telemetry.
                </p>
                <div className="s1-desk-object">
                  <div id="s1-interactive" className="s1-interactive">
                    <InstallCommandBar />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Scene 2: Black Full-Page Use Cases Room */}
          <section className="scene" id="scene-2" aria-hidden="true">
            <div className="scene-content" id="s2-content">
              <div className="layer z-scene s2-room" id="s2-room">
                <div className="s2-ring" />
              </div>
              <div className="edge-bar edge-bar-s2-l z-near" id="s2-edge-l" />
              <div className="edge-bar edge-bar-s2-r z-near" id="s2-edge-r" />
            </div>
          </section>

          {/* Scene 3: Minimalist White Download Room */}
          <section className="scene" id="scene-3" aria-hidden="true">
            <div className="layer z-scene s3-wall" id="s3-wall" />
          </section>

          {/* 2 Architectural Wipes (z-index: 12) */}
          <div className="z-wipe" id="wipe-1" aria-hidden="true">
            <div className="wipe-pier" id="wipe-1-pier" />
          </div>
          <div className="z-wipe" id="wipe-2" aria-hidden="true">
            <div className="wipe-door wipe-door-left" id="wipe-2-door-l" />
            <div className="wipe-door wipe-door-right" id="wipe-2-door-r" />
          </div>
        </div>
      </div>
    </>
  );
}
