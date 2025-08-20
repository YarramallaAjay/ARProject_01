# Deployment Guide - AR Card Scanner

## Deploying to Vercel

### Prerequisites
- Vercel account
- Vercel CLI installed (`npm i -g vercel`)
- Git repository with the project

### Quick Deployment

1. **Install Vercel CLI** (if not already installed):
   ```bash
   npm i -g vercel
   ```

2. **Login to Vercel**:
   ```bash
   vercel login
   ```

3. **Deploy from the client directory**:
   ```bash
   cd client
   vercel
   ```

4. **Follow the prompts**:
   - Link to existing project or create new
   - Set project name (e.g., "ar-card-scanner")
   - Confirm deployment settings

### Environment Variables

Set these environment variables in your Vercel project dashboard:

```bash
VITE_API_URL=https://your-backend-url.com
```

### Manual Deployment Steps

1. **Build the project locally**:
   ```bash
   cd client
   npm install
   npm run build
   ```

2. **Deploy to Vercel**:
   ```bash
   vercel --prod
   ```

### Configuration Files

The project includes:
- `vercel.json` - Vercel configuration
- `vite.config.ts` - Build optimization
- Environment variables for API endpoints

### Post-Deployment

1. **Set up environment variables** in Vercel dashboard
2. **Configure custom domain** (optional)
3. **Set up backend API** (separate deployment)
4. **Test camera functionality** (requires HTTPS)

### Troubleshooting

**Camera not working:**
- Ensure HTTPS is enabled
- Check browser permissions
- Verify camera access in browser settings

**Build errors:**
- Check Node.js version (requires 18+)
- Verify all dependencies are installed
- Check TypeScript compilation

**API connection issues:**
- Verify `VITE_API_URL` environment variable
- Check CORS settings on backend
- Ensure backend is deployed and accessible

### Performance Optimization

The build includes:
- Code splitting for vendor libraries
- Optimized Three.js bundle
- Separate OCR library chunk
- Disabled source maps for production

### Security Notes

- HTTPS required for camera access
- No sensitive data stored on client
- All OCR processing happens locally
- Environment variables for API configuration 