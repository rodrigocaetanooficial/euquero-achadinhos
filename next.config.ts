import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  eslint: { ignoreDuringBuilds: true },
  serverExternalPackages: ["@prisma/adapter-libsql", "@libsql/client"],

  // As paginas HTML do painel nunca devem ser cacheadas por CDN/proxy.
  // Por padrao o Next manda `s-maxage=31536000` (1 ano) nas paginas
  // prerenderizadas; o Cloudflare guarda essa copia e passa a servir o HTML
  // de um build antigo mesmo depois de publicar (sintoma: build novo no ar,
  // site mostrando a versao velha). Assets em /_next/static seguem cacheados.
  async headers() {
    return [
      {
        source: "/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)",
        headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
