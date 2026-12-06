import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets proxy.ts fully control trailing-slash behavior for /propuestas/*
  // and the propuestas.* subdomain, without Next's default redirect fighting it.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [
      {
        source: '/blog',
        destination: 'https://blog.deltakilo.com.mx',
        permanent: false,
      },
      {
        source: '/blog/:path*',
        destination: 'https://blog.deltakilo.com.mx/:path*',
        permanent: false,
      },
      // Sala de reunión (HighLevel Meetings). Temporal (307) para poder
      // cambiar el enlace sin que los navegadores recuerden el anterior.
      // Con y sin "/" final porque skipTrailingSlashRedirect está activo.
      {
        source: '/sala-de-reunion',
        destination:
          'https://vdssxd2svuhi58jp058d.app.clientclub.net/meet/6b15968afe0863aa18f8a959',
        permanent: false,
      },
      {
        source: '/sala-de-reunion/',
        destination:
          'https://vdssxd2svuhi58jp058d.app.clientclub.net/meet/6b15968afe0863aa18f8a959',
        permanent: false,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'plus.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'assets.cdn.filesafe.space',
      },
    ],
  },
};

export default nextConfig;
