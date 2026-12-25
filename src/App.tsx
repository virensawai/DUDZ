import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DudzLogo } from './components/DudzLogo'
import { FlavoursSection } from './components/FlavoursSection'
import { Footer } from './components/Footer'
import { Navbar } from './components/Navbar'
import { StorySection } from './components/StorySection'
import { FLAVOR_MAP, FLAVORS, VIEW_ANGLES, type CanViewAngle, type FlavorId } from './data/flavors'

const CanStage = lazy(() =>
  import('./scene/CanStage').then((m) => ({ default: m.CanStage }))
)

gsap.registerPlugin(ScrollTrigger)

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
  // Rendered hero copy trails activeFlavorId by ~150ms during flavour switches
  // so old copy exits cleanly before new copy enters (zero visible overlap).
  const [displayedFlavorId, setDisplayedFlavorId] = useState<FlavorId>('ginger')
  const [viewAngle, setViewAngle] = useState<CanViewAngle | null>('front')
  const [showDroplets, setShowDroplets] = useState(true)
  const [indicatorReady, setIndicatorReady] = useState(false)
  const reducedMotion = usePrefersReducedMotion()

  const pageRef = useRef<HTMLDivElement | null>(null)
  const switcherRef = useRef<HTMLDivElement | null>(null)
  const indicatorRef = useRef<HTMLSpanElement | null>(null)
  const switchTimelineRef = useRef<gsap.core.Timeline | null>(null)
  const prevRequestedFlavorRef = useRef<FlavorId>('ginger')
  const prevEnteredFlavorRef = useRef<FlavorId>('ginger')
  const indicatorInitializedRef = useRef(false)
  const displayedFlavorRef = useRef<FlavorId>('ginger')

  const shownFlavorId = reducedMotion ? activeFlavorId : displayedFlavorId
  const displayedFlavor = FLAVOR_MAP[shownFlavorId]

  // Repaint the entire site immediately when the active flavour changes
  useEffect(() => {
    document.documentElement.dataset.flavor = activeFlavorId
  }, [activeFlavorId])

  // Initial coordinated entrance (~1.6s), backdrop parallax, and ScrollTrigger reveals
  useLayoutEffect(() => {
    const root = pageRef.current
    if (!root) return

    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.set(
          [
            '.nav-wordmark',
            '.nav-link',
            '.hero-wordmark-backdrop svg',
            '.hero-canvas-layer',
            '.hero-headline .line-inner',
            '.hero-subline',
            '.hero-actions',
            '.hero-flavour-title',
            '.hero-flavour-meta',
            '.hero-controls > *',
            '.flavour-switcher',
            '.hero-hint',
          ],
          { clearProps: 'all', opacity: 1 }
        )
        return
      }

      // 1. Coordinated initial entrance timeline (completes within ~1.6s)
      const intro = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          // Ensure no residual transforms interfere with hover states or flavour switches
          gsap.set(
            [
              '.nav-wordmark',
              '.nav-link',
              '.hero-headline .line-inner',
              '.hero-subline',
              '.hero-actions',
              '.hero-flavour-title',
              '.hero-flavour-meta',
              '.hero-controls > *',
              '.flavour-switcher',
              '.hero-hint',
            ],
            { clearProps: 'transform,opacity' }
          )
        },
      })

      intro
        // Brand logo
        .from('.nav-wordmark', { y: 10, opacity: 0, duration: 0.45 })
        // Navigation items
        .from('.nav-link', { y: 10, opacity: 0, duration: 0.42, stagger: 0.06 }, 0.08)
        // Oversized backdrop wordmark synchronized with the 3D stage entrance
        .from(
          '.hero-wordmark-backdrop svg',
          { scale: 1.035, opacity: 0, duration: 0.9, ease: 'power2.out' },
          0.14
        )
        .from(
          '.hero-canvas-layer',
          { y: 18, opacity: 0, duration: 0.85, ease: 'power2.out' },
          0.16
        )
        // Hero heading line-by-line masked reveal
        .from(
          '.hero-headline .line-inner',
          { yPercent: 106, opacity: 0, duration: 0.72, stagger: 0.11 },
          0.22
        )
        // Subtitle reveals after headline
        .from('.hero-subline', { y: 14, opacity: 0, duration: 0.52 }, 0.56)
        // Existing CTA
        .from('.hero-actions', { y: 12, opacity: 0, duration: 0.46 }, 0.68)
        // Right-side product details & controls staggered
        .from(
          ['.hero-flavour-title', '.hero-flavour-meta', '.hero-controls > *'],
          { y: 14, opacity: 0, duration: 0.48, stagger: 0.065 },
          0.66
        )
        // Flavour selector & subtle hint
        .from('.flavour-switcher', { y: 14, opacity: 0, duration: 0.5 }, 0.9)
        .from('.hero-hint', { y: 8, opacity: 0, duration: 0.4 }, 1.02)

      // 2. Extremely subtle scroll parallax on the oversized backdrop wordmark
      const backdropSvg = root.querySelector<SVGElement>('.hero-wordmark-backdrop svg')
      if (backdropSvg) {
        gsap.to(backdropSvg, {
          yPercent: 12,
          ease: 'none',
          scrollTrigger: {
            trigger: '.hero-stage',
            start: 'top top',
            end: 'bottom top',
            scrub: 0.8,
          },
        })
      }

      // 3. Scroll-triggered section typography reveals (Flavours, Story, Footer)
      const head = root.querySelector<HTMLElement>('.section-head')
      if (head) {
        gsap.from(head.children, {
          y: 22,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: head, start: 'top 84%', once: true },
        })
      }

      root.querySelectorAll<HTMLElement>('.flavour-row').forEach((row) => {
        const heading = row.querySelectorAll<HTMLElement>('.flavour-name, .flavour-active-tag')
        const copy = row.querySelectorAll<HTMLElement>('.flavour-copy')
        const ledgerHead = row.querySelectorAll<HTMLElement>('.label-ledger__head')
        const ledgerRows = row.querySelectorAll<HTMLElement>('[data-anim="ledger-row"]')
        const meta = row.querySelectorAll<HTMLElement>('.label-ingredients, .label-origin, .flavour-action')
        const cans = row.querySelectorAll<HTMLElement>('.flavour-can-img, .chocolate-duo__can')

        const tl = gsap.timeline({
          defaults: { ease: 'power3.out', clearProps: 'transform,opacity' },
          scrollTrigger: { trigger: row, start: 'top 80%', once: true },
        })

        if (cans.length) {
          tl.from(cans, { y: 26, opacity: 0, duration: 0.72, stagger: 0.1 }, 0)
        }
        if (heading.length) {
          tl.from(heading, { y: 20, opacity: 0, duration: 0.58, stagger: 0.06 }, 0.08)
        }
        if (copy.length) {
          tl.from(copy, { y: 14, opacity: 0, duration: 0.5 }, 0.18)
        }
        if (ledgerHead.length) {
          tl.from(ledgerHead, { y: 10, opacity: 0, duration: 0.42 }, 0.24)
        }
        if (ledgerRows.length) {
          tl.from(ledgerRows, { y: 10, opacity: 0, duration: 0.4, stagger: 0.04 }, 0.28)
        }
        if (meta.length) {
          tl.from(meta, { y: 12, opacity: 0, duration: 0.45, stagger: 0.06 }, 0.42)
        }
      })

      // Story band statement + staggered prose & ledger
      const storySection = root.querySelector<HTMLElement>('.section-story')
      if (storySection) {
        const tl = gsap.timeline({
          defaults: { ease: 'power3.out', clearProps: 'transform,opacity' },
          scrollTrigger: { trigger: storySection, start: 'top 78%', once: true },
        })
        tl.from('[data-anim="story-statement"]', { yPercent: 104, opacity: 0, duration: 0.75 }, 0)
          .from('[data-anim="story-copy"]', { y: 18, opacity: 0, duration: 0.58, stagger: 0.1 }, 0.18)
          .from('[data-anim="story-row"]', { y: 14, opacity: 0, duration: 0.48, stagger: 0.07 }, 0.24)
      }

      // Footer closing mast & columns
      const footer = root.querySelector<HTMLElement>('.site-footer')
      if (footer) {
        const tl = gsap.timeline({
          defaults: { ease: 'power3.out', clearProps: 'transform,opacity' },
          scrollTrigger: { trigger: footer, start: 'top 88%', once: true },
        })
        tl.from('[data-anim="footer-mast"]', { y: 18, opacity: 0, duration: 0.62 }, 0)
          .from('[data-anim="footer-col"]', { y: 16, opacity: 0, duration: 0.5, stagger: 0.08 }, 0.12)
          .from('[data-anim="footer-colophon"]', { opacity: 0, duration: 0.45 }, 0.34)
      }
    }, root)

    return () => ctx.revert()
  }, [reducedMotion])

  // Subtle pointer parallax on the oversized backdrop wordmark (secondary, GPU-only)
  useEffect(() => {
    if (reducedMotion) return
    const backdrop = pageRef.current?.querySelector<HTMLElement>('.hero-wordmark-backdrop')
    const hero = pageRef.current?.querySelector<HTMLElement>('.hero-stage')
    if (!backdrop || !hero) return

    const xTo = gsap.quickTo(backdrop, 'x', { duration: 0.9, ease: 'power3.out' })
    const yTo = gsap.quickTo(backdrop, 'y', { duration: 0.9, ease: 'power3.out' })

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const rect = hero.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2
      xTo(nx * 14)
      yTo(ny * 6)
    }

    const onLeave = () => {
      xTo(0)
      yTo(0)
    }

    hero.addEventListener('pointermove', onMove, { passive: true })
    hero.addEventListener('pointerleave', onLeave)
    return () => {
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
      gsap.set(backdrop, { clearProps: 'x,y' })
    }
  }, [reducedMotion])

  // Sliding active indicator inside the flavour switcher
  useLayoutEffect(() => {
    const switcher = switcherRef.current
    const indicator = indicatorRef.current
    const activeBtn = document.getElementById(`flavour-${activeFlavorId}`)
    if (!switcher || !indicator || !activeBtn) return

    const place = (animate: boolean) => {
      const target = {
        x: activeBtn.offsetLeft,
        y: activeBtn.offsetTop,
        width: activeBtn.offsetWidth,
        height: activeBtn.offsetHeight,
        opacity: 1,
      }
      if (!animate || reducedMotion) {
        gsap.set(indicator, target)
      } else {
        gsap.to(indicator, {
          ...target,
          duration: 0.42,
          ease: 'power3.out',
          overwrite: 'auto',
        })
      }
    }

    const first = !indicatorInitializedRef.current
    place(!first)
    indicatorInitializedRef.current = true
    if (first) setIndicatorReady(true)

    const onResize = () => place(false)
    window.addEventListener('resize', onResize, { passive: true })
    let cancelled = false
    document.fonts?.ready.then(() => {
      if (!cancelled) place(false)
    })
    return () => {
      cancelled = true
      window.removeEventListener('resize', onResize)
    }
  }, [activeFlavorId, reducedMotion])

  // Coordinated flavour text exit -> content swap -> entrance (ZERO text overlap)
  // Timed to swap right as the 3D can hits the back of its whip-spin (~150ms)
  useEffect(() => {
    if (prevRequestedFlavorRef.current === activeFlavorId) return
    prevRequestedFlavorRef.current = activeFlavorId

    switchTimelineRef.current?.kill()
    const targets = ['.hero-flavour-title', '.hero-subline', '.hero-flavour-meta']

    if (reducedMotion) {
      displayedFlavorRef.current = activeFlavorId
      gsap.set(targets, { clearProps: 'transform,opacity', opacity: 1 })
      return
    }

    if (displayedFlavorRef.current === activeFlavorId) {
      gsap.to(targets, {
        y: 0,
        opacity: 1,
        duration: 0.25,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      })
      return
    }

    const tl = gsap.timeline()
    switchTimelineRef.current = tl

    tl.to(targets, {
      y: -10,
      opacity: 0,
      duration: 0.15,
      ease: 'power2.in',
      stagger: 0.02,
      onComplete: () => {
        displayedFlavorRef.current = activeFlavorId
        setDisplayedFlavorId(activeFlavorId)
      },
    })

    return () => {
      tl.kill()
    }
  }, [activeFlavorId, reducedMotion])

  // Animate new flavour text in immediately after React commits displayedFlavorId
  // Guarded with prevEnteredFlavorRef so React StrictMode never replays on initial mount.
  useLayoutEffect(() => {
    if (prevEnteredFlavorRef.current === displayedFlavorId) return
    prevEnteredFlavorRef.current = displayedFlavorId
    if (reducedMotion) return
    const targets = ['.hero-flavour-title', '.hero-subline', '.hero-flavour-meta']
    const tween = gsap.fromTo(
      targets,
      { y: 12, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.38,
        stagger: 0.045,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        overwrite: 'auto',
      }
    )
    return () => {
      tween.kill()
    }
  }, [displayedFlavorId, reducedMotion])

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
    <div id="top" ref={pageRef}>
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

          {/* 3D GLB can layer (React Three Fiber, lazy chunk for instant first paint) */}
          <div className="hero-canvas-layer">
            <Suspense
              fallback={
                <div className="stage-loader" aria-live="polite">
                  <span className="stage-loader__pill">Loading 3D can…</span>
                </div>
              }
            >
              <CanStage
                activeFlavor={activeFlavorId}
                viewAngle={viewAngle}
                showDroplets={showDroplets}
                reducedMotion={reducedMotion}
                onManualSpin={handleManualSpin}
              />
            </Suspense>
          </div>

          <div className="container hero-content">
            <div className="hero-columns">
              <div className="hero-left">
                <h1 className="hero-headline">
                  <span className="line-mask">
                    <span className="line-inner">Good Time</span>
                  </span>
                  <span className="line-mask">
                    <span className="line-inner">No Regret</span>
                  </span>
                </h1>
                <p className="hero-subline">{displayedFlavor.copyLine}</p>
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
                  <p className="hero-flavour-title">{displayedFlavor.name}</p>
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
                ref={switcherRef}
                className={`flavour-switcher${indicatorReady ? ' has-indicator' : ''}`}
                role="radiogroup"
                aria-label="Choose flavour"
                onKeyDown={handleRadioKeyDown}
              >
                <span
                  ref={indicatorRef}
                  className="flavour-indicator"
                  aria-hidden="true"
                />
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
