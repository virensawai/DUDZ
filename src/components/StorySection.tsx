export function StorySection() {
  return (
    <section id="story" className="section-story" aria-labelledby="story-heading">
      <div className="container" data-reveal="">
        <h2 id="story-heading" className="story-statement">
          Good Time No Regret
        </h2>

        <div className="story-grid">
          <div className="story-prose">
            <p>
              DUDZ is a 0% alcohol beer made for nights that run past midnight and
              mornings that start on time. Crack something cold, stay in the room,
              and keep your head clear.
            </p>
            <p>
              Three flavours with no pretending to be anything else: fiery Ginger
              Beer, crisp Original Malt, and a roasted Chocolate pour built to turn
              heads when the cooler opens.
            </p>
          </div>

          <dl className="story-ledger">
            <div className="story-ledger__row">
              <dt>Alcohol</dt>
              <dd>0.0%</dd>
            </div>
            <div className="story-ledger__row">
              <dt>Format</dt>
              <dd>250 ml can, served cold</dd>
            </div>
            <div className="story-ledger__row">
              <dt>Where to find it</dt>
              <dd>
                <span className="fill-slot">Placeholder: stockists and launch cities</span>
              </dd>
            </div>
            <div className="story-ledger__row">
              <dt>Brewing note</dt>
              <dd>
                <span className="fill-slot">Placeholder: brewery origin and release date</span>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}
