# Complete Guide: Implementing Secure CSP with Dynamic Nonces in Angular Applications

## 🎯 Overview
This guide provides step-by-step instructions to implement Content Security Policy (CSP) with dynamic nonce generation in any Angular application using Nginx. This approach eliminates the need for `unsafe-inline` and `unsafe-eval` directives while maintaining full functionality.

## 📋 Prerequisites

### Required Software
- **Nginx 1.19+** with `http_sub_module` support
- **Angular 15+** (tested with Angular 20.3+)
- **Node.js 18+** and Angular CLI

### Check Nginx Module Support
```bash
# Windows
cd C:\path\to\nginx
.\nginx.exe -V 2>&1 | findstr "http_sub_module"

# Linux/macOS  
nginx -V 2>&1 | grep -o "http_sub_module"
```
**What this does:** Verifies that Nginx has the sub_filter module needed for HTML nonce injection.

## 🏗️ Step 1: Angular Application Setup

### 1.1 Update Angular Application Configuration

**File: `src/app/app.config.ts`**
```typescript
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection, CSP_NONCE } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

// Retrieve server-generated nonce for secure CSP
const getNonce = (): string => {
  // Production: Server injects nonce via template replacement or global variable
  const serverNonce = (globalThis as any).CSP_NONCE || 
                     (globalThis as any).cspNonce ||
                     document.querySelector('meta[name="csp-nonce"]')?.getAttribute('content');
  
  // Fallback for development (will be overridden by server in production)
  return serverNonce || 'development-fallback-nonce';
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(), // Required for HTTP requests
    
    // CSP nonce provider for secure styling without unsafe-inline
    {
      provide: CSP_NONCE,
      useValue: getNonce()
    }
  ]
};
```

**What this does:** 
- Sets up Angular to retrieve server-generated nonces
- Provides HTTP client for API calls
- Configures CSP nonce injection token for Angular's internal use

### 1.2 Create CSP Configuration Service (Optional)

**File: `src/app/services/csp-config.service.ts`**
```typescript
import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class CSPConfigService {
  
  /**
   * Generate CSP header string with nonce
   * Useful for debugging and monitoring
   */
  generateCSPHeader(nonce: string): string {
    const directives = {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'dc.services.visualstudio.com', 'cdn.ckeditor.com', 'blob:', `'nonce-${nonce}'`],
      'style-src': ["'self'", 'i.icomoon.io', `'nonce-${nonce}'`],
      'object-src': ["'self'", 'data:', '*.exostechnology.com'],
      'frame-src': ['maps.googleapis.com', 'data:', 'blob:'],
      'connect-src': [
        "'self'", 
        'http://localhost:3001',
        'https://jsonplaceholder.typicode.com',
        'wss://*.signalr.net',
        '*.exostechnology.com',
        'maps.googleapis.com',
        'dc.services.visualstudio.com'
      ],
      'img-src': ["'self'", 'data:', 'maps.gstatic.com', '*.googleapis.com', '*.visualstudio.com', 'blob:'],
      'font-src': ["'self'", 'i.icomoon.io', 'data:', 'blob:']
    };
    
    return Object.entries(directives)
      .map(([key, values]) => `${key} ${values.join(' ')}`)
      .join('; ');
  }

  /**
   * Get current nonce from global scope
   */
  getCurrentNonce(): string {
    return (globalThis as any).CSP_NONCE || 
           (globalThis as any).cspNonce || 
           'no-nonce-found';
  }
}
```

**What this does:** 
- Provides centralized CSP policy management
- Helps with debugging and monitoring CSP policies
- Allows runtime access to current nonce values

## 🔧 Step 2: Build Angular Application

### 2.1 Build for Production
```bash
# Navigate to your Angular project root
cd /path/to/your-angular-app

# Install dependencies if needed
npm install

# Build the application for production
ng build --configuration production
```

**What this does:**
- Compiles Angular app with all optimizations
- Creates static files in `dist/your-app-name/browser/`
- Generates separate CSS/JS files that work with CSP nonces

### 2.2 Verify Build Output
```bash
# Check build directory structure
ls -la dist/your-app-name/browser/

# Should show files like:
# - index.html
# - main-[hash].js
# - styles-[hash].css
# - Various chunk files
```

**What this does:** Confirms that the build generated the static files needed for nginx serving.

## 🌐 Step 3: Nginx Configuration

### 3.1 Create Nginx Configuration File

**File: `nginx-csp-config.conf`**
```nginx
# Enhanced nginx configuration with dynamic nonces and complete CSP
# Replace paths and domains with your specific values

events {
    worker_connections 1024;
}

http {
    include mime.types;
    default_type application/octet-stream;
    
    # Generate unique nonce for each request using request_id
    map $request_id$request_time $csp_nonce {
        default $request_id;
    }
    
    server {
        listen 80;  # Change to 443 for HTTPS in production
        server_name your-domain.com localhost;  # Replace with your domain
        
        # Document root - Update this path to your Angular build output
        root /var/www/your-app/dist/your-app-name/browser;
        # Windows example: root C:/inetpub/wwwroot/your-app/dist/your-app-name/browser;
        index index.html;
        
        # Complete CSP header with dynamic nonces
        # UPDATE DOMAINS: Replace the domains in connect-src with your API endpoints
        location / {
            add_header Content-Security-Policy "
                default-src 'self';
                script-src 'self' dc.services.visualstudio.com cdn.ckeditor.com blob: 'nonce-$csp_nonce';
                style-src 'self' i.icomoon.io 'nonce-$csp_nonce';
                object-src 'self' data: *.exostechnology.com;
                frame-src maps.googleapis.com data: blob:;
                connect-src 'self' https://your-api-domain.com wss://*.signalr.net *.exostechnology.com maps.googleapis.com dc.services.visualstudio.com;
                img-src 'self' data: maps.gstatic.com *.googleapis.com *.visualstudio.com *.ggpht.com blob:;
                font-src 'self' i.icomoon.io data: blob:;
            " always;
            
            # Additional security headers
            add_header X-Frame-Options "DENY" always;
            add_header X-Content-Type-Options "nosniff" always;
            add_header X-XSS-Protection "1; mode=block" always;
            add_header Referrer-Policy "strict-origin-when-cross-origin" always;
            
            # Debug headers (remove in production)
            add_header X-CSP-Nonce "$csp_nonce" always;
            add_header X-CSP-Status "ENABLED" always;
            
            # Angular SPA routing support
            try_files $uri $uri/ /index.html;
        }
        
        # Special handling for index.html with nonce injection
        location = /index.html {
            # Same CSP policy for consistency
            add_header Content-Security-Policy "
                default-src 'self';
                script-src 'self' dc.services.visualstudio.com cdn.ckeditor.com blob: 'nonce-$csp_nonce';
                style-src 'self' i.icomoon.io 'nonce-$csp_nonce';
                object-src 'self' data: *.exostechnology.com;
                frame-src maps.googleapis.com data: blob:;
                connect-src 'self' https://your-api-domain.com wss://*.signalr.net *.exostechnology.com maps.googleapis.com dc.services.visualstudio.com;
                img-src 'self' data: maps.gstatic.com *.googleapis.com *.visualstudio.com *.ggpht.com blob:;
                font-src 'self' i.icomoon.io data: blob:;
            " always;
            
            add_header X-CSP-Nonce "$csp_nonce" always;
            add_header Cache-Control "no-store, no-cache, must-revalidate" always;
            
            # Inject nonce into HTML - This is the key part!
            sub_filter_once off;
            sub_filter 'development-fallback-nonce' '$csp_nonce';
            sub_filter '</head>' '
        <script nonce="$csp_nonce">
          window.CSP_NONCE = "$csp_nonce";
          window.cspNonce = "$csp_nonce";
          console.log("🔒 [NGINX] CSP Nonce injected:", "$csp_nonce");
        </script>
      </head>';
        }
        
        # Cache static assets aggressively
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
            add_header Vary "Accept-Encoding";
        }
        
        # Security: Deny access to sensitive files
        location ~ /\. {
            deny all;
            access_log off;
            log_not_found off;
        }
        
        location ~* \.(json|md|yml|yaml|lock|txt)$ {
            deny all;
            access_log off;
            log_not_found off;
        }
    }
}
```

**What this does:**
- Generates unique nonces per request using `$request_id`
- Sets comprehensive CSP headers with nonce support
- Injects nonces into HTML using `sub_filter`
- Provides Angular SPA routing support
- Implements security best practices

### 3.2 Customize CSP Domains

**Important:** Update the `connect-src` directive with your specific API endpoints:

```nginx
# Replace this line in the config:
connect-src 'self' https://your-api-domain.com wss://*.signalr.net ...

# With your actual domains:
connect-src 'self' https://api.myapp.com https://external-api.com wss://realtime.myapp.com ...
```

**What this does:** Allows your application to make HTTP requests only to specified domains, blocking all others for security.

## 🚀 Step 4: Deployment Process

### 4.1 Deploy Angular Build Files

```bash
# Linux/macOS - Copy build files to web server
sudo cp -r dist/your-app-name/browser/* /var/www/your-app/
sudo chown -R www-data:www-data /var/www/your-app/
sudo chmod -R 755 /var/www/your-app/

# Windows - Copy to IIS or nginx directory
xcopy /E /I dist\your-app-name\browser C:\inetpub\wwwroot\your-app
# OR for nginx on Windows:
xcopy /E /I dist\your-app-name\browser C:\nginx\html\your-app
```

**What this does:** Copies the built Angular files to the web server directory with proper permissions.

### 4.2 Deploy Nginx Configuration

```bash
# Linux/macOS
# Copy configuration file
sudo cp nginx-csp-config.conf /etc/nginx/sites-available/your-app
sudo ln -s /etc/nginx/sites-available/your-app /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx

# Windows
# Copy configuration to nginx directory
copy nginx-csp-config.conf C:\nginx\conf\nginx.conf

# Test configuration
cd C:\nginx
nginx.exe -t

# Start/restart nginx
nginx.exe -s quit
nginx.exe
```

**What this does:** 
- Deploys the CSP configuration to nginx
- Tests configuration for syntax errors
- Applies the new configuration

## 🧪 Step 5: Testing and Validation

### 5.1 Test CSP Headers

```bash
# Test CSP headers are being sent
curl -I http://your-domain.com

# Should show headers like:
# Content-Security-Policy: default-src 'self'; script-src 'self' ... 'nonce-abc123'
# X-CSP-Nonce: abc123
```

**What this does:** Verifies that nginx is sending CSP headers with unique nonces.

### 5.2 Test Nonce Generation

```bash
# Make multiple requests to see different nonces
curl -s http://your-domain.com | grep -o 'CSP_NONCE = "[^"]*"'
curl -s http://your-domain.com | grep -o 'CSP_NONCE = "[^"]*"'
curl -s http://your-domain.com | grep -o 'CSP_NONCE = "[^"]*"'

# Should show different nonce values:
# CSP_NONCE = "nonce1"
# CSP_NONCE = "nonce2" 
# CSP_NONCE = "nonce3"
```

**What this does:** Confirms that nonces are unique per request for maximum security.

### 5.3 Browser Testing

1. **Open your application in browser**
2. **Open DevTools** (F12) → Console tab
3. **Look for nonce injection confirmation:**
   ```
   🔒 [NGINX] CSP Nonce injected: abc123def456
   ```

4. **Check Network tab** → Response Headers should show CSP policy

5. **Test CSP violations** by trying blocked requests (should see console errors)

**What this does:** Validates that CSP is working end-to-end in the browser.

## 🛠️ Step 6: Customization for Different Applications

### 6.1 Modify CSP Directives

For each application, update the CSP policy based on your needs:

**Script Sources** - Add domains that serve JavaScript:
```nginx
script-src 'self' your-cdn.com analytics.google.com 'nonce-$csp_nonce';
```

**Style Sources** - Add domains that serve CSS:
```nginx
style-src 'self' fonts.googleapis.com your-css-cdn.com 'nonce-$csp_nonce';
```

**Connect Sources** - Add your API endpoints:
```nginx
connect-src 'self' https://api.yourapp.com https://external-service.com;
```

### 6.2 Environment-Specific Configurations

**Development Environment:**
```nginx
# More relaxed CSP for development
connect-src 'self' http://localhost:3000 http://localhost:4200 https://api.dev.com;
```

**Production Environment:**
```nginx
# Strict CSP for production
connect-src 'self' https://api.prod.com;
```

## 🔒 Step 7: Security Best Practices

### 7.1 Nonce Security

```nginx
# Use longer, more secure nonces in production
map $request_id$request_time$remote_addr $csp_nonce {
    default $request_id$request_time;
}
```

**What this does:** Creates more entropy in nonce generation for enhanced security.

### 7.2 CSP Reporting

```nginx
# Add CSP violation reporting
add_header Content-Security-Policy "
    default-src 'self';
    script-src 'self' 'nonce-$csp_nonce';
    report-uri /csp-report;
" always;

# Handle CSP reports
location = /csp-report {
    access_log /var/log/nginx/csp-violations.log;
    return 204;
}
```

**What this does:** Logs CSP violations to help identify security issues or needed policy updates.

### 7.3 HTTPS Configuration

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    ssl_certificate /path/to/your/cert.pem;
    ssl_certificate_key /path/to/your/key.pem;
    
    # Add HSTS header
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    
    # Include all CSP configuration here
}
```

**What this does:** Ensures secure HTTPS deployment with proper SSL configuration.

## 📊 Step 8: Monitoring and Maintenance

### 8.1 Log Analysis

```bash
# Monitor CSP violations
tail -f /var/log/nginx/csp-violations.log

# Check nginx access logs for CSP nonces
tail -f /var/log/nginx/access.log | grep "CSP_NONCE"
```

**What this does:** Helps monitor CSP effectiveness and identify issues.

### 8.2 Performance Monitoring

```bash
# Check nginx performance
nginx -s reload  # Reload config without downtime
nginx -t         # Test config before applying

# Monitor server resources
top -p $(pgrep nginx)
```

**What this does:** Ensures CSP implementation doesn't impact performance.

## 🎯 Step 9: Troubleshooting Common Issues

### 9.1 CSP Headers Not Appearing

**Problem:** No CSP headers in response
**Solution:** 
```bash
# Check nginx configuration
nginx -t

# Verify sub_filter module is available
nginx -V 2>&1 | grep sub_filter

# Check location block placement
# Ensure add_header is inside location blocks
```

### 9.2 Nonce Not Injected

**Problem:** HTML doesn't contain injected nonce
**Solution:**
```nginx
# Verify sub_filter configuration
sub_filter_once off;
sub_filter 'development-fallback-nonce' '$csp_nonce';

# Check that placeholder exists in index.html
grep "development-fallback-nonce" /path/to/index.html
```

### 9.3 Angular App Not Loading

**Problem:** White screen or console errors
**Solution:**
```bash
# Check browser console for CSP violations
# Update CSP policy to allow required sources
# Verify nonce is properly injected

# Check network tab for blocked requests
# Add missing domains to CSP directives
```

## 📚 Step 10: Complete Example Commands

### Full Deployment Script (Linux)

```bash
#!/bin/bash

# Variables - UPDATE THESE FOR YOUR APP
APP_NAME="my-angular-app"
DOMAIN="myapp.com"
BUILD_PATH="/home/user/projects/$APP_NAME"
NGINX_ROOT="/var/www/$APP_NAME"

echo "🚀 Deploying $APP_NAME with CSP..."

# Build Angular app
cd $BUILD_PATH
npm install
ng build --configuration production

# Deploy build files
sudo mkdir -p $NGINX_ROOT
sudo cp -r dist/$APP_NAME/browser/* $NGINX_ROOT/
sudo chown -R www-data:www-data $NGINX_ROOT
sudo chmod -R 755 $NGINX_ROOT

# Deploy nginx configuration
sudo cp nginx-csp-config.conf /etc/nginx/sites-available/$APP_NAME
sudo ln -sf /etc/nginx/sites-available/$APP_NAME /etc/nginx/sites-enabled/

# Test and reload nginx
sudo nginx -t
if [ $? -eq 0 ]; then
    sudo systemctl reload nginx
    echo "✅ Deployment successful!"
    echo "🌐 Visit: http://$DOMAIN"
else
    echo "❌ Nginx configuration error"
    exit 1
fi
```

### Full Deployment Script (Windows)

```batch
@echo off
REM Variables - UPDATE THESE FOR YOUR APP
set APP_NAME=my-angular-app
set BUILD_PATH=C:\projects\%APP_NAME%
set NGINX_ROOT=C:\nginx\html\%APP_NAME%
set NGINX_PATH=C:\nginx

echo 🚀 Deploying %APP_NAME% with CSP...

REM Build Angular app
cd /d %BUILD_PATH%
call npm install
call ng build --configuration production

REM Deploy build files
if not exist "%NGINX_ROOT%" mkdir "%NGINX_ROOT%"
xcopy /E /Y "dist\%APP_NAME%\browser\*" "%NGINX_ROOT%\"

REM Deploy nginx configuration
copy nginx-csp-config.conf "%NGINX_PATH%\conf\nginx.conf"

REM Test and start nginx
cd /d %NGINX_PATH%
nginx.exe -t
if %errorlevel% equ 0 (
    nginx.exe -s quit
    nginx.exe
    echo ✅ Deployment successful!
    echo 🌐 Visit: http://localhost
) else (
    echo ❌ Nginx configuration error
    exit /b 1
)
```

## 🎉 Summary

You now have a complete, reusable process for implementing secure CSP with dynamic nonces in any Angular application. This approach:

- ✅ **Eliminates unsafe-inline/unsafe-eval** - Maximum security
- ✅ **Uses dynamic nonces** - Unique per request
- ✅ **Works with any Angular version** - Framework agnostic server-side
- ✅ **Production ready** - Includes monitoring, logging, and best practices
- ✅ **Easily customizable** - Adapt CSP policies per application needs

Simply follow this guide for each new Angular application, updating the domains and paths as needed. The core nginx configuration and Angular setup remain the same across all projects!

## 📞 Support Commands Quick Reference

```bash
# Test CSP headers
curl -I http://your-domain.com

# Check nonce uniqueness  
curl -s http://your-domain.com | grep CSP_NONCE

# Nginx operations
nginx -t                    # Test configuration
nginx -s reload            # Reload without downtime
nginx -s quit              # Stop nginx
systemctl status nginx     # Check nginx status (Linux)

# Angular operations
ng build                   # Build for development
ng build --prod           # Build for production  
ng serve                   # Development server
```

Use this guide as your CSP implementation blueprint! 🛡️