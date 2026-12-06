import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Fingerprint,
  LockKeyhole,
  Menu,
  MessageSquareText,
  ReceiptText,
  ShieldCheck,
  Star,
  WalletCards,
} from 'lucide-react'

const steps = [
  {
    icon: WalletCards,
    title: 'A real payment happens',
    description: 'Customers check out with Vouch. Their USDC payment creates a receipt on Stellar.',
  },
  {
    icon: Fingerprint,
    title: 'A review is unlocked',
    description: 'That receipt is the proof of purchase. One receipt unlocks one honest review.',
  },
  {
    icon: ShieldCheck,
    title: 'Trust is public',
    description: 'Anyone can verify the receipt. Businesses can reply, but never erase what happened.',
  },
]

const proofPoints = [
  'Every review tied to a real receipt',
  'One review per purchase, enforced on-chain',
  'Rewards stay the same, whatever the rating',
]

function BrandMark() {
  return (
    <Link aria-label="Vouch home" className="brand" href="#home">
      <span className="brand-symbol" aria-hidden="true">
        <Check size={17} strokeWidth={3} />
      </span>
      <span>vouch</span>
    </Link>
  )
}

function SiteHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <BrandMark />
        <nav aria-label="Main navigation" className="desktop-nav">
          <a href="#how-it-works">How it works</a>
          <a href="#for-business">For businesses</a>
          <a href="#trust">Why Vouch</a>
        </nav>
        <div className="header-actions">
          <a className="sign-in" href="#for-business">Sign in</a>
          <a className="button button-dark button-small" href="#get-started">
            Get started <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </div>
        <a aria-label="Jump to get started" className="mobile-menu" href="#get-started">
          <Menu size={21} />
        </a>
      </div>
    </header>
  )
}

function RatingStars({ label, className }: { label: string; className: string }) {
  return (
    <span aria-label={label} className={className}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star aria-hidden="true" key={index} fill="currentColor" size={10} />
      ))}
    </span>
  )
}

function ReceiptPreview() {
  return (
    <div aria-label="Example verified payment receipt and customer review" className="receipt-stack">
      <div className="receipt-card">
        <div className="receipt-topline">
          <span className="receipt-icon"><ReceiptText size={17} /></span>
          <span className="receipt-label">VOUCH RECEIPT</span>
          <span className="receipt-status"><CheckCircle2 size={13} /> Verified</span>
        </div>
        <div className="receipt-amount">$24.00 <span>USDC</span></div>
        <div className="receipt-store">Paid to <strong>Juniper Coffee</strong></div>
        <div className="receipt-divider" />
        <div className="receipt-meta">
          <span>Receipt <strong>#VC-08314</strong></span>
          <span>Stellar <strong className="network-pill"><span /> Testnet</strong></span>
        </div>
        <div className="receipt-proof"><LockKeyhole size={13} /> Payment proof recorded on-chain</div>
      </div>
      <div className="review-card">
        <div className="review-card-top"><span className="review-avatar">M</span><span><strong>Maya R.</strong><small>Verified customer</small></span><RatingStars className="review-stars" label="5 out of 5 stars" /></div>
        <p>“The oat latte was lovely, and the team made my morning.”</p>
        <span className="review-proof"><CheckCircle2 size={12} /> Purchase verified</span>
      </div>
      <div className="floating-proof"><span className="proof-check"><Check size={15} /></span><span><strong>Real people.</strong><small>Real purchases.</small></span></div>
    </div>
  )
}

function HeroSection() {
  return (
    <section className="hero-section" id="home">
      <div className="hero-grid">
        <div className="hero-copy">
          <a className="eyebrow-pill" href="#how-it-works"><span className="eyebrow-dot" /> A better kind of review platform <ArrowRight size={13} /></a>
          <h1>Trust is earned.<br /><span>Now it can be</span><br />verified.</h1>
          <p className="hero-description">Vouch turns real purchases into reviews people can believe. Every opinion starts with a payment—not a promise.</p>
          <div className="hero-buttons" id="get-started">
            <a className="button button-primary" href="#for-business">Explore Vouch <ArrowRight aria-hidden="true" size={16} /></a>
            <a className="button button-light" href="#how-it-works">See how it works <ArrowDownRight aria-hidden="true" size={16} /></a>
          </div>
          <div className="hero-footnote"><span className="stellar-mark" aria-hidden="true">✳</span> Built on Stellar <span className="footnote-separator">·</span> Secured by Soroban</div>
        </div>
        <div className="hero-visual">
          <div className="photo-wrap">
            <Image alt="A local coffee shop owner completing a payment at the counter" className="hero-photo" fill priority sizes="(max-width: 800px) 100vw, 50vw" src="/vouch-merchant.png" />
            <div className="photo-wash" />
            <div className="photo-caption"><span className="caption-dot" /><span>Honest reviews start here</span></div>
          </div>
          <ReceiptPreview />
        </div>
      </div>
      <div className="trust-strip"><span className="trust-label">A review system built on proof</span><span><ShieldCheck size={16} /> Tamper-resistant</span><span><CircleDollarSign size={16} /> Payment-backed</span><span><Star size={15} /> Rating-neutral rewards</span></div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section className="how-section" id="how-it-works">
      <div className="section-heading">
        <span className="section-kicker">THE VOUCH DIFFERENCE</span>
        <h2>Good reviews shouldn&apos;t<br className="desktop-break" /> need a leap of faith.</h2>
        <p>We connect the moment money changes hands to the moment a customer shares their experience.</p>
      </div>
      <div className="steps-grid">
        {steps.map((step, index) => {
          const Icon = step.icon
          return <article className="step-card" key={step.title}>
            <div className="step-number">0{index + 1}<span className="step-line" /></div>
            <span className="step-icon"><Icon size={21} strokeWidth={1.8} /></span>
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </article>
        })}
      </div>
    </section>
  )
}

function BusinessSection() {
  return (
    <section className="business-section" id="for-business">
      <div className="business-panel">
        <div className="business-copy">
          <span className="section-kicker">FOR BUSINESSES THAT DO IT RIGHT</span>
          <h2>Your reputation,<br />backed by reality.</h2>
          <p>Show customers the proof behind your reputation. Build confidence with verified feedback that can&apos;t be bought, buried, or deleted.</p>
          <ul className="proof-list">{proofPoints.map((point) => <li key={point}><span><Check size={13} /></span>{point}</li>)}</ul>
          <a className="button button-primary" href="#get-started">Bring Vouch to your business <ArrowRight size={16} /></a>
        </div>
        <div aria-label="Example merchant profile showing a verified rating" className="merchant-preview">
          <div className="merchant-preview-head"><span className="merchant-logo">J</span><span><strong>Juniper Coffee</strong><small>Independent coffee house</small></span><button aria-label="More business details" className="more-button" type="button">•••</button></div>
          <div className="merchant-score"><div><strong>4.9</strong><RatingStars className="score-stars" label="4.9 out of 5 stars" /><small>Verified customer rating</small></div><div className="score-count"><strong>1,284</strong><small>verified reviews</small></div></div>
          <div className="score-divider" />
          <div className="merchant-review"><div className="merchant-review-line"><span className="mini-avatar">A</span><span><strong>Alex P.</strong><small>Paid with Vouch · 2 days ago</small></span><RatingStars className="mini-stars" label="5 out of 5 stars" /></div><p>“The espresso is excellent and the staff remember your name.”</p><div className="receipt-link"><ReceiptText size={13} /> Verified receipt <ChevronRight size={13} /></div></div>
          <div className="reply-box"><MessageSquareText size={15} /><span><strong>Business reply</strong><small>Thanks for stopping by, Alex!</small></span></div>
        </div>
      </div>
    </section>
  )
}

function TrustSection() {
  return (
    <section className="trust-section" id="trust">
      <div className="trust-section-copy"><span className="section-kicker">PROOF, NOT PROMISES</span><h2>A little more trust<br />in every transaction.</h2></div>
      <div className="trust-details"><p>Built on Stellar for fast, affordable payments. Soroban smart contracts make the rules transparent: one purchase, one review, and a permanent record.</p><div className="trust-tags"><span><CheckCircle2 size={14} /> Reviews tied to receipts</span><span><CheckCircle2 size={14} /> Open and verifiable</span></div></div>
      <a className="text-link" href="#get-started">Discover the Vouch approach <ArrowUpRight size={15} /></a>
    </section>
  )
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main"><div><BrandMark /><p>Every review earned.<br />Every receipt real.</p></div><div className="footer-links"><a href="#how-it-works">How it works</a><a href="#for-business">For businesses</a><a href="#trust">Built on Stellar</a><Link href="#home">Back to top ↑</Link></div><a className="footer-cta" href="#get-started">Start building trust <ArrowUpRight size={15} /></a></div>
      <div className="footer-bottom"><span>© 2026 Vouch. Reviews you can verify.</span><span>Powered by Stellar <span className="stellar-mark">✳</span></span></div>
    </footer>
  )
}

export default function VouchLanding() {
  return <><SiteHeader /><main><HeroSection /><HowItWorks /><BusinessSection /><TrustSection /></main><SiteFooter /></>
}
