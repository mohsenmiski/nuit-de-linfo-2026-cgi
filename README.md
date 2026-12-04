# Musée de l’Humanité — 2006–2046

Projet de La Nuit de l’Info 2026 · en ligne : https://musee-de-l-humanite.vercel.app

Une introduction cinématique mène à un musée en 3D conservé sous le Louvre. On y parcourt quarante ans de réussites humaines :

- une archive à briser en casse-briques ;
- une exposition par année ;
- le Casino du Futur, où un Croupier IA écrit votre Carte du Futur.

Les souvenirs datés de 2026 et après sont des visions spéculatives, pas des faits historiques.

## Lancer

Node.js 20 ou plus récent.

```bash
npm install
cp .env.example .env.local   # facultatif : clé Groq gratuite pour le Croupier IA
npm run dev                  # http://localhost:3000
npm run build                # build de production
```

**Raccourcis de démonstration :**

| Adresse | Effet |
|---|---|
| `/?intro=skip` | Passe l’introduction. |
| `/?finale` | Va directement à la finale du casse-briques. |

## Documentation du rendu

- [Sujet national — le musée](docs/01-sujet-national-musee.md)
- [Défi Casino — le Casino du Futur](docs/02-defi-casino.md)
- [Défi Casse-briques — l’archive des souvenirs](docs/03-defi-casse-briques.md)

## Technologies

Next.js · React · TypeScript · Tailwind CSS · Three.js (React Three Fiber) · GSAP · Web Audio · Groq (gpt-oss-120b).

## Crédits

- Image de la Terre : NASA Goddard Space Flight Center, « Blue Marble » (domaine public), via Wikimedia Commons.
- Textures du musée et ciel, de [Poly Haven](https://polyhaven.com) (CC0) : « White Stucco », « Rectangular Paving », « Coast Sand 01 » et le HDRI « Qwantani Sunset (Pure Sky) ».
