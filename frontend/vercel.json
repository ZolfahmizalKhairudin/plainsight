{
  "framework": "vite",
  "buildCommand": "VITE_DIRECT_DOCUMENT_UPLOAD=true VITE_API_BASE_URL=/api npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://plainsight-murex.vercel.app/api/:path*"
    },
    {
      "source": "/uploads/:path*",
      "destination": "https://plainsight-murex.vercel.app/uploads/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
