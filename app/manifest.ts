import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bora Treinar!',
    short_name: 'Bora Treinar!',
    description: 'Seus treinos com fases e evolução',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#c8ff00',
    icons: [
      { src: '/icon-192.jpg', sizes: '192x192', type: 'image/jpeg' },
      { src: '/icon-512.jpg', sizes: '512x512', type: 'image/jpeg' },
    ],
  }
}
