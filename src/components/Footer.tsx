import { FLAVORS, type FlavorId } from '../data/flavors'
import { DudzLogo } from './DudzLogo'

interface FooterProps {
  onSelectAndScroll: (id: FlavorId) => void
}

export function Footer({ onSelectAndScroll }: FooterProps) {
  return (
    <footer id="contact" className="site-footer">
      <div className="container">
        <div className="footer-mast" data-anim="footer-mast">
          <DudzLogo aria-label="DUDZ" />
        </div>

        <div className="footer-grid">
          <div data-anim="footer-col">
            <h2 className="footer-heading">Flavours</h2>
            <ul className="footer-list">
              {FLAVORS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="footer-link"
                    onClick={() => onSelectAndScroll(item.id)}
                  >
                    {item.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div data-anim="footer-col">
            <h2 className="footer-heading">Explore</h2>
            <ul className="footer-list">
              <li>
                <a className="footer-link" href="#top">
                  Back to 3D can
                </a>
              </li>
              <li>
                <a className="footer-link" href="#flavours">
                  Flavour specs
                </a>
              </li>
              <li>
                <a className="footer-link" href="#story">
                  Brand story
                </a>
              </li>
            </ul>
          </div>

          <div data-anim="footer-col">
            <h2 className="footer-heading">Contact</h2>
            <ul className="footer-list">
              <li>
                <span className="fill-slot fill-slot--paper">
                  Placeholder: email address
                </span>
              </li>
              <li>
                <span className="fill-slot fill-slot--paper">
                  Placeholder: social links
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-colophon" data-anim="footer-colophon">
          <span>DUDZ. Good Time No Regret.</span>
          <span>0.0% alcohol, 250 ml, please recycle.</span>
        </div>
      </div>
    </footer>
  )
}
