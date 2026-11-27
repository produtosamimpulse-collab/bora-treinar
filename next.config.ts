import type { NextConfig } from "next";

const ANTIGAS = ['/plano', '/plano/:path*', '/onboarding', '/checkin', '/progresso']

const nextConfig: NextConfig = {
  // Telas do antigo plano da IA (removidas em 27/11). Quem abrir o atalho
  // antigo ou um link salvo cai na tela inicial em vez de "não encontrada".
  async redirects() {
    return ANTIGAS.map((source) => ({ source, destination: '/', permanent: false }))
  },
};

export default nextConfig;
