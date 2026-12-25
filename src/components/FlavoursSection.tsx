import { FLAVORS, type FlavorId, type FlavorSpec } from '../data/flavors'

interface FlavoursSectionProps {
  activeFlavorId: FlavorId
  onViewInHero: (id: FlavorId) => void
}

function LabelLedger({ flavor }: { flavor: FlavorSpec }) {
  return (
    <>
      <div className="label-ledger">
        <div className="label-ledger__head">
          <span>Nutrition facts</span>
          <span>Serving size: {flavor.servingSize}</span>
        </div>
        <dl className="label-ledger__rows">
          {flavor.nutrition.map((row) => (
            <div key={row.label} className="label-ledger__row" data-anim="ledger-row">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="label-ingredients">
        <strong>Ingredients: </strong>
        {flavor.ingredients}
      </p>
      <p className="label-origin">
        {flavor.originNote} ({flavor.barcode})
      </p>
    </>
  )
}

export function FlavoursSection({ activeFlavorId, onViewInHero }: FlavoursSectionProps) {
  const [ginger, malt, chocolate] = FLAVORS

  return (
    <section id="flavours" className="section-flavours" aria-labelledby="flavours-heading">
      <div className="container">
        <div className="section-head" data-reveal="">
          <h2 id="flavours-heading" className="section-title">
            Three pours, zero alcohol
          </h2>
          <p className="section-lead">
            Every flavour comes in a 250 ml can. Pick one to spin it on the stage above.
          </p>
        </div>
      </div>

      {/* 01 · Ginger Beer — Left-visual real 3D can cutout with subtle halftone backdrop */}
      <div id="flavour-ginger-band" className="flavour-row">
        <div className="container flavour-split" data-reveal="">
          <div className="flavour-can-stage flavour-can-stage--halftone">
            <img
              className="flavour-can-img"
              src={ginger.canImageUrl}
              width={891}
              height={960}
              fetchPriority="high"
              alt="DUDZ Ginger Beer 250 ml chilled 3D can"
            />
          </div>

          <div className="flavour-info">
            <div className="flavour-heading-row">
              <h3 className="flavour-name">{ginger.name}</h3>
              {activeFlavorId === ginger.id ? (
                <span className="flavour-active-tag">On stage</span>
              ) : null}
            </div>
            <p className="flavour-copy">{ginger.copyLine}</p>
            <LabelLedger flavor={ginger} />
            <div className="flavour-action">
              <button
                type="button"
                className="btn-link"
                onClick={() => onViewInHero(ginger.id)}
              >
                Spin Ginger Beer in 3D
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 02 · Original Malt — Tinted right-visual split with real 3D can cutout */}
      <div id="flavour-malt-band" className="flavour-row flavour-row--tinted">
        <div className="container flavour-split flavour-split--reversed" data-reveal="">
          <div className="flavour-info">
            <div className="flavour-heading-row">
              <h3 className="flavour-name">{malt.name}</h3>
              {activeFlavorId === malt.id ? (
                <span className="flavour-active-tag">On stage</span>
              ) : null}
            </div>
            <p className="flavour-copy">{malt.copyLine}</p>
            <LabelLedger flavor={malt} />
            <div className="flavour-action">
              <button
                type="button"
                className="btn-link"
                onClick={() => onViewInHero(malt.id)}
              >
                Spin Original Malt in 3D
              </button>
            </div>
          </div>

          <div className="flavour-can-stage flavour-can-stage--right">
            <img
              className="flavour-can-img flavour-can-img--malt"
              src={malt.canImageUrl}
              width={823}
              height={960}
              loading="lazy"
              alt="DUDZ Original Malt 250 ml chilled 3D can"
            />
          </div>
        </div>
      </div>

      {/* 03 · Chocolate — Full-width dark pedestal duo showcase (Front + Facts 3D cans) */}
      <div id="flavour-chocolate-band" className="flavour-row">
        <div className="container" data-reveal="">
          <div className="chocolate-duo">
            <div className="chocolate-duo__pair">
              <img
                className="chocolate-duo__can chocolate-duo__can--front"
                src={chocolate.canImageUrl}
                width={823}
                height={960}
                loading="lazy"
                alt="DUDZ Chocolate 250 ml chilled 3D can, front view"
              />
              {chocolate.canFactsImageUrl ? (
                <img
                  className="chocolate-duo__can chocolate-duo__can--facts"
                  src={chocolate.canFactsImageUrl}
                  width={823}
                  height={960}
                  loading="lazy"
                  alt="DUDZ Chocolate 250 ml chilled 3D can, nutrition facts side"
                />
              ) : null}
            </div>
          </div>

          <div className="chocolate-grid">
            <div className="flavour-info">
              <div className="flavour-heading-row">
                <h3 className="flavour-name">{chocolate.name}</h3>
                {activeFlavorId === chocolate.id ? (
                  <span className="flavour-active-tag">On stage</span>
                ) : null}
              </div>
              <p className="flavour-copy">{chocolate.copyLine}</p>
              <div className="flavour-action">
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onViewInHero(chocolate.id)}
                >
                  Spin Chocolate in 3D
                </button>
              </div>
            </div>

            <div className="flavour-info">
              <LabelLedger flavor={chocolate} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
