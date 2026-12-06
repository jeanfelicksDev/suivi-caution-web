import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Suivi Caution DSM',
    short_name: 'SuiviCaution',
    description: 'Application de suivi des dossiers de caution DSM',
    id: '/',
    lang: 'fr',
    scope: '/',
    start_url: '/login', // l'app installée s'ouvre sur la connexion, puis le tableau de bord
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1D3557', // Deep Blue
    icons: [
      {
        src: '/icon-192x192-v3.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512x512-v3.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        // Fond plein : Android découpe lui-même la forme (rond, goutte…)
        src: '/icon-maskable-512x512-v3.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
