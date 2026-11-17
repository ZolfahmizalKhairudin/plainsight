const value = process.env.PLAINSIGHT_API_ORIGIN;
if (!value) throw new Error('Set PLAINSIGHT_API_ORIGIN to the Vercel FastAPI project origin.');

const api = new URL(value);
if (api.protocol !== 'https:' || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
  throw new Error('PLAINSIGHT_API_ORIGIN must be an HTTPS origin without a path.');
}

export const config = {
  framework: 'vite',
  buildCommand: 'VITE_DIRECT_DOCUMENT_UPLOAD=true VITE_API_BASE_URL=/api npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: api.origin + '/api/:path*' },
    { source: '/uploads/:path*', destination: api.origin + '/uploads/:path*' },
    { source: '/(.*)', destination: '/index.html' }
  ]
};
