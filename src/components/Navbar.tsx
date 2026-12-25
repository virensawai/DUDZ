import { DudzLogo } from './DudzLogo'

export function Navbar() {
  return (
    <header className="site-nav">
      <div className="container site-nav__inner">
        <a href="#top" className="nav-wordmark" aria-label="DUDZ home">
          <DudzLogo className="h-7 w-auto sm:h-8" />
        </a>

        <nav aria-label="Primary" className="nav-links">
          <a href="#flavours" className="nav-link">
            Flavours
          </a>
          <a href="#story" className="nav-link">
            Story
          </a>
          <a href="#contact" className="nav-link">
            Contact
          </a>
        </nav>
      </div>
    </header>
  )
}
