import './promo.css'

// The PrismTB film: a 32-second rendered video (film/ in the repo holds its HyperFrames source).
export default function Promo() {
  return (
    <figure className="s-promo">
      <video controls preload="metadata" playsInline poster="promo-poster.jpg" aria-label="PrismTB film, 32 seconds">
        <source src="promo.mp4" type="video/mp4" />
      </video>
    </figure>
  )
}
