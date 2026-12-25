// frontend/src/components/MobileSuitArt.tsx
// Both faction visuals are always rendered and CSS shows the one matching
// html[data-faction], so switching faction cross-fades instead of remounting.
import sdGundamHeroArt from '../assets/sd-gundam-hero.jpg';
import sdZakuHeroArt from '../assets/sd-zaku-hero.jpg';

function FederationHead() {
  return (
    <img
      className="ms-art ms-art-federation ms-art-photo"
      src={sdGundamHeroArt}
      alt=""
      aria-hidden="true"
      decoding="async"
    />
  );
}

function ZeonHead() {
  return (
    <img
      className="ms-art ms-art-zeon ms-art-photo"
      src={sdZakuHeroArt}
      alt=""
      aria-hidden="true"
      decoding="async"
    />
  );
}

export function MobileSuitArt() {
  return (
    <div className="ms-art-stage">
      <span className="ms-art-halo" aria-hidden="true" />
      <FederationHead />
      <ZeonHead />
    </div>
  );
}
