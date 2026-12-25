import { useCallback, useEffect, useState } from 'react'
import { DudzLogo } from './components/DudzLogo'
import { FlavoursSection } from './components/FlavoursSection'
import { Footer } from './components/Footer'
import { Navbar } from './components/Navbar'
import { StorySection } from './components/StorySection'
import { FLAVOR_MAP, FLAVORS, VIEW_ANGLES, type CanViewAngle, type FlavorId } from './data/flavors'
import { CanStage } from './scene/CanStage'

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return reduced
}

export function App() {
  const [activeFlavorId, setActiveFlavorId] = useState<FlavorId>('ginger')
  const [viewAngle, setViewAngle] = useState<CanViewAngle | null>('front')
  const [showDroplets, setShowDroplets] = useState(true)
  const reducedMotion = usePrefersReducedMotion()

  const flavor = FLAVOR_MAP[activeFlavorId]

  // Repaint the entire site whenever the active flavour changes
  useEffect(() => {
    document.documentElement.dataset.flavor = activeFlavorId
  }, [activeFlavorId])

  // Single scroll reveal observer for below-hero sections (no effect on hero LCP)
  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>('[data-reveal]')
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-in'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in')
            io.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' }
    )
    targets.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [reducedMotion])

  const handleSelectFlavor = useCallback((id: FlavorId) => {
    setActiveFlavorId(id)
    setViewAngle('front')
  }, [])

  const handleManualSpin = useCallback(() => {
    setViewAngle(null)
  }, [])

  const handleFindFlavour = useCallback(() => {
    const btn = document.getElementById(`flavour-${activeFlavorId}`)
    if (!btn) return
    btn.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'nearest',
    })
    btn.focus({ preventScroll: true })
  }, [activeFlavorId, reducedMotion])

  const handleViewInHero = useCallback(
    (id: FlavorId) => {
      setActiveFlavorId(id)
      setViewAngle('front')
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
    },
    [reducedMotion]
  )

  const handleRadioKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const idx = FLAVORS.findIndex((f) => f.id === activeFlavorId)
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        const next = FLAVORS[(idx + 1) % FLAVORS.length].id
        handleSelectFlavor(next)
        document.getElementById(`flavour-${next}`)?.focus()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        const prev = FLAVORS[(idx - 1 + FLAVORS.length) % FLAVORS.length].id
        handleSelectFlavor(prev)
        document.getElementById(`flavour-${prev}`)?.focus()
      }
    },
    [activeFlavorId, handleSelectFlavor]
  )

  return (
    <div id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <Navbar />

      <main id="main">
        {/* SECTION 1 — HERO */}
        <section className="hero-stage" aria-label="DUDZ campaign hero">
          <div className="hero-halftone" aria-hidden="true" />

          {/* Huge edge-to-edge DUDZ wordmark behind the 3D can */}
          <div className="hero-wordmark-backdrop" aria-hidden="true">
            <DudzLogo />
          </div>

          {/* 3D GLB can layer (React Three Fiber) */}
          <div className="hero-canvas-layer">
            <CanStage
              activeFlavor={activeFlavorId}
              viewAngle={viewAngle}
              showDroplets={showDroplets}
              reducedMotion={reducedMotion}
              onManualSpin={handleManualSpin}
            />
          </div>

          <div className="container hero-content">
            <div className="hero-columns">
              <div className="hero-left">
                <h1 className="hero-headline">
                  Good Time
                  <br />
                  No Regret
                </h1>
                <p className="hero-subline">{flavor.copyLine}</p>
                <div className="hero-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleFindFlavour}
                  >
                    Find your flavour
                  </button>
                </div>
              </div>

              {/* Open center track reserved for the 3D can */}
              <div className="hero-center-slot" aria-hidden="true" />

              <div className="hero-right">
                <div>
                  <p className="hero-flavour-title">{flavor.name}</p>
                  <p className="hero-flavour-meta">0.0% alcohol, 250 ml</p>
                </div>

                <div className="hero-controls">
                  <div className="angle-strip" role="group" aria-label="Can angle">
                    {(Object.keys(VIEW_ANGLES) as CanViewAngle[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        className="angle-btn"
                        aria-pressed={viewAngle === key}
                        onClick={() => setViewAngle(key)}
                      >
                        {VIEW_ANGLES[key].label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn-toggle"
                    aria-pressed={showDroplets}
                    onClick={() => setShowDroplets((v) => !v)}
                  >
                    {showDroplets ? 'Ice cold: on' : 'Ice cold: off'}
                  </button>
                </div>
              </div>
            </div>

            <div className="hero-dock">
              <div
                id="flavour-switcher"
                className="flavour-switcher"
                role="radiogroup"
                aria-label="Choose flavour"
                onKeyDown={handleRadioKeyDown}
              >
                {FLAVORS.map((item) => {
                  const isActive = item.id === activeFlavorId
                  return (
                    <button
                      key={item.id}
                      id={`flavour-${item.id}`}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      tabIndex={isActive ? 0 : -1}
                      className="flavour-option"
                      onClick={() => handleSelectFlavor(item.id)}
                    >
                      <span
                        className="flavour-swatch"
                        data-swatch={item.id}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                    </button>
                  )
                })}
              </div>
              <p className="hero-hint">
                Drag can to spin, or switch flavours with arrow keys.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 2 — THE THREE FLAVOURS */}
        <FlavoursSection
          activeFlavorId={activeFlavorId}
          onViewInHero={handleViewInHero}
        />

        {/* SECTION 3 — BRAND STORY */}
        <StorySection />
      </main>

      {/* SECTION 4 — FOOTER */}
      <Footer onSelectAndScroll={handleViewInHero} />
    </div>
  )
}

export default App
